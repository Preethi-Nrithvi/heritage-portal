import os
import sys
import time
import uuid
from datetime import date, timedelta
from pathlib import Path

import psycopg2
import requests
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

BASE = os.environ.get("API_BASE_URL", "http://127.0.0.1:5000")
DATABASE_URL = os.environ.get("DATABASE_URL")
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD")

if not DATABASE_URL:
    print("ERROR: DATABASE_URL must be set in environment or backend/.env.")
    sys.exit(1)

if not ADMIN_EMAIL or not ADMIN_PASSWORD:
    print("ERROR: ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment or backend/.env.")
    sys.exit(1)

results = []


def record(name, ok, detail):
    results.append((name, "PASS" if ok else "FAIL", detail))


def safe_json(r):
    try:
        return r.json()
    except Exception:
        return {}


temp_user_emails = []
temp_site_ids = []
temp_event_ids = []

try:
    tag = uuid.uuid4().hex[:6]

    # Log in as admin using environment variables
    admin_login = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=10,
    )
    if admin_login.status_code != 200:
        print(
            f"ERROR: Admin login failed for {ADMIN_EMAIL} with status {admin_login.status_code}."
        )
        sys.exit(1)

    admin_data = admin_login.json()
    admin_token = admin_data["access_token"]
    admin_id = admin_data.get("user", {}).get("id")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Register and log in a temporary contributor
    contrib_pw = f"TempPass_{uuid.uuid4().hex[:8]}!"
    contrib_email = f"event_contrib_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.append(contrib_email)

    reg = requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Event Tester", "email": contrib_email, "password": contrib_pw},
        timeout=10,
    )
    if reg.status_code not in (200, 201):
        print(
            f"ERROR: Register failed for {contrib_email} with status {reg.status_code}."
        )
        sys.exit(1)

    contrib_login = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": contrib_email, "password": contrib_pw},
        timeout=10,
    )
    if contrib_login.status_code != 200:
        print(
            f"ERROR: Contributor login failed with status {contrib_login.status_code}."
        )
        sys.exit(1)

    contrib_token = contrib_login.json()["access_token"]
    contrib_headers = {"Authorization": f"Bearer {contrib_token}"}

    # Fetch seeded districts and categories
    districts = requests.get(f"{BASE}/api/districts", timeout=10).json().get("items", [])
    categories = requests.get(f"{BASE}/api/categories", timeout=10).json().get("items", [])
    if len(districts) < 1 or len(categories) < 1:
        print("ERROR: At least 1 district and 1 category must be seeded.")
        sys.exit(1)

    d1 = districts[0]["id"]
    c1 = categories[0]["id"]

    # Create a temporary pending site (for testing non-approved site_id rejection)
    r_pending_site = requests.post(
        f"{BASE}/api/sites",
        headers=contrib_headers,
        json={
            "name_en": f"Zzqx Event Pending Site {tag}",
            "district": d1,
            "category": c1,
            "description_en": f"Temporary pending site for event verification {tag}.",
        },
        timeout=10,
    )
    if r_pending_site.status_code != 201:
        print(
            f"ERROR: Create pending site failed with status {r_pending_site.status_code}."
        )
        sys.exit(1)
    pending_site_id = r_pending_site.json()["site"]["id"]
    temp_site_ids.append(pending_site_id)

    today = date.today()
    upcoming_start = (today + timedelta(days=10)).isoformat()
    upcoming_end = (today + timedelta(days=12)).isoformat()
    upcoming_month = (today + timedelta(days=10)).strftime("%Y-%m")
    past_start = (today - timedelta(days=40)).isoformat()
    past_end = (today - timedelta(days=39)).isoformat()
    other_month_start = (today + timedelta(days=75)).isoformat()

    # 1. Admin creates an event (201) -> saved as approved with submitted_by & reviewed_by set
    #    Also send id=999999 and status='pending' to verify they are ignored.
    create_payload = {
        "id": 999999,
        "status": "pending",
        "submitted_by": 999999,
        "reviewed_by": 999999,
        "title_en": f"Zzqx Event Upcoming Festival {tag}",
        "title_kn": f"ಝಡ್‌ಕ್ಯೂಎಕ್ಸ್ ಉತ್ಸವ {tag}",
        "description_en": f"Zzqx Event description {tag}",
        "district_id": d1,
        "start_date": upcoming_start,
        "end_date": upcoming_end,
        "location": f"Zzqx Grounds {tag}",
        "is_festival": True,
    }
    r_create = requests.post(
        f"{BASE}/api/admin/events",
        headers=admin_headers,
        json=create_payload,
        timeout=10,
    )
    create_json = safe_json(r_create)
    created_event = create_json.get("event", {})
    event_id = created_event.get("id")
    if event_id:
        temp_event_ids.append(event_id)

    record(
        "Admin creates event (201, approved, submitted_by & reviewed_by set)",
        r_create.status_code == 201
        and created_event.get("status") == "approved"
        and created_event.get("submitted_by") == admin_id
        and created_event.get("reviewed_by") == admin_id,
        (
            f"status={r_create.status_code}, event_status={created_event.get('status')}, "
            f"submitted_by={created_event.get('submitted_by')}, "
            f"reviewed_by={created_event.get('reviewed_by')}, admin_id={admin_id}"
        ),
    )

    record(
        "Client-sent status 'pending' and id ignored on create",
        r_create.status_code == 201
        and event_id is not None
        and event_id != 999999
        and created_event.get("status") == "approved",
        f"status={r_create.status_code}, id={event_id}, event_status={created_event.get('status')}",
    )

    # 2. No token on POST, PUT, DELETE admin event routes is 401
    r_noauth_post = requests.post(
        f"{BASE}/api/admin/events",
        json={"title_en": f"Zzqx Event NoAuth {tag}", "district_id": d1, "start_date": upcoming_start},
        timeout=10,
    )
    if r_noauth_post.status_code == 201 and safe_json(r_noauth_post).get("event", {}).get("id"):
        temp_event_ids.append(safe_json(r_noauth_post)["event"]["id"])

    target_id = event_id or 1
    r_noauth_put = requests.put(
        f"{BASE}/api/admin/events/{target_id}",
        json={"title_en": f"Zzqx Event NoAuth Put {tag}", "district_id": d1, "start_date": upcoming_start},
        timeout=10,
    )
    r_noauth_del = requests.delete(
        f"{BASE}/api/admin/events/{target_id}",
        timeout=10,
    )
    record(
        "No token on POST/PUT/DELETE admin event routes is 401",
        r_noauth_post.status_code == 401
        and r_noauth_put.status_code == 401
        and r_noauth_del.status_code == 401,
        (
            f"post={r_noauth_post.status_code}, put={r_noauth_put.status_code}, "
            f"delete={r_noauth_del.status_code}"
        ),
    )

    # 3. Contributor token is 403 on all three (POST, PUT, DELETE)
    r_contrib_post = requests.post(
        f"{BASE}/api/admin/events",
        headers=contrib_headers,
        json={"title_en": f"Zzqx Event Contrib {tag}", "district_id": d1, "start_date": upcoming_start},
        timeout=10,
    )
    if r_contrib_post.status_code == 201 and safe_json(r_contrib_post).get("event", {}).get("id"):
        temp_event_ids.append(safe_json(r_contrib_post)["event"]["id"])

    r_contrib_put = requests.put(
        f"{BASE}/api/admin/events/{target_id}",
        headers=contrib_headers,
        json={"title_en": f"Zzqx Event Contrib Put {tag}", "district_id": d1, "start_date": upcoming_start},
        timeout=10,
    )
    r_contrib_del = requests.delete(
        f"{BASE}/api/admin/events/{target_id}",
        headers=contrib_headers,
        timeout=10,
    )
    record(
        "Contributor token on POST/PUT/DELETE admin event routes is 403",
        r_contrib_post.status_code == 403
        and r_contrib_put.status_code == 403
        and r_contrib_del.status_code == 403,
        (
            f"post={r_contrib_post.status_code}, put={r_contrib_put.status_code}, "
            f"delete={r_contrib_del.status_code}"
        ),
    )

    # 4. Validation error cases (all should be 400)
    validation_cases = [
        (
            "End date before start date is 400",
            {
                "title_en": f"Zzqx Event Bad Dates {tag}",
                "district_id": d1,
                "start_date": upcoming_end,
                "end_date": upcoming_start,
            },
        ),
        (
            "Missing title_en is 400",
            {
                "district_id": d1,
                "start_date": upcoming_start,
            },
        ),
        (
            "Missing district_id is 400",
            {
                "title_en": f"Zzqx Event No District {tag}",
                "start_date": upcoming_start,
            },
        ),
        (
            "Invalid district_id is 400",
            {
                "title_en": f"Zzqx Event Bad District {tag}",
                "district_id": 999999999,
                "start_date": upcoming_start,
            },
        ),
        (
            "Non-approved site_id is 400",
            {
                "title_en": f"Zzqx Event Pending Site {tag}",
                "district_id": d1,
                "start_date": upcoming_start,
                "site_id": pending_site_id,
            },
        ),
        (
            "Non-existent site_id is 400",
            {
                "title_en": f"Zzqx Event Missing Site {tag}",
                "district_id": d1,
                "start_date": upcoming_start,
                "site_id": 999999999,
            },
        ),
    ]

    for label, payload in validation_cases:
        r_bad = requests.post(
            f"{BASE}/api/admin/events",
            headers=admin_headers,
            json=payload,
            timeout=10,
        )
        bad_json = safe_json(r_bad)
        if r_bad.status_code == 201 and bad_json.get("event", {}).get("id"):
            temp_event_ids.append(bad_json["event"]["id"])
        record(
            label,
            r_bad.status_code == 400,
            f"status={r_bad.status_code}, errors={bad_json.get('errors')}",
        )

    # Create a past non-festival event and another upcoming non-festival event in a later month
    r_past = requests.post(
        f"{BASE}/api/admin/events",
        headers=admin_headers,
        json={
            "title_en": f"Zzqx Event Past NonFestival {tag}",
            "district_id": d1,
            "start_date": past_start,
            "end_date": past_end,
            "is_festival": False,
        },
        timeout=10,
    )
    past_id = safe_json(r_past).get("event", {}).get("id")
    if past_id:
        temp_event_ids.append(past_id)

    r_other_month = requests.post(
        f"{BASE}/api/admin/events",
        headers=admin_headers,
        json={
            "title_en": f"Zzqx Event Later NonFestival {tag}",
            "district_id": d1,
            "start_date": other_month_start,
            "is_festival": False,
        },
        timeout=10,
    )
    other_month_id = safe_json(r_other_month).get("event", {}).get("id")
    if other_month_id:
        temp_event_ids.append(other_month_id)

    # 5. Public list shows event with no token
    r_pub = requests.get(f"{BASE}/api/events", params={"per_page": 50}, timeout=10)
    pub_ids = {item["id"] for item in safe_json(r_pub).get("items", [])}
    record(
        "Public GET /api/events shows created event with no token",
        r_pub.status_code == 200 and event_id in pub_ids,
        f"status={r_pub.status_code}, found={event_id in pub_ids}",
    )

    # 6. Month filter works
    r_month = requests.get(
        f"{BASE}/api/events",
        params={"month": upcoming_month, "per_page": 50},
        timeout=10,
    )
    month_ids = {item["id"] for item in safe_json(r_month).get("items", [])}
    record(
        "Month filter works",
        r_month.status_code == 200
        and event_id in month_ids
        and other_month_id not in month_ids,
        f"status={r_month.status_code}, upcoming_in={event_id in month_ids}, other_in={other_month_id in month_ids}",
    )

    # 7. upcoming=true excludes past event
    r_upcoming = requests.get(
        f"{BASE}/api/events",
        params={"upcoming": "true", "per_page": 50},
        timeout=10,
    )
    upcoming_ids = {item["id"] for item in safe_json(r_upcoming).get("items", [])}
    record(
        "upcoming=true excludes past event",
        r_upcoming.status_code == 200
        and event_id in upcoming_ids
        and past_id not in upcoming_ids,
        f"status={r_upcoming.status_code}, upcoming_in={event_id in upcoming_ids}, past_in={past_id in upcoming_ids}",
    )

    # 8. festival=true works
    r_fest = requests.get(
        f"{BASE}/api/events",
        params={"festival": "true", "per_page": 50},
        timeout=10,
    )
    fest_items = safe_json(r_fest).get("items", [])
    fest_ids = {item["id"] for item in fest_items}
    all_fest = all(item.get("is_festival") is True for item in fest_items)
    record(
        "festival=true works",
        r_fest.status_code == 200
        and all_fest
        and event_id in fest_ids
        and other_month_id not in fest_ids,
        f"status={r_fest.status_code}, all_fest={all_fest}, fest_in={event_id in fest_ids}, nonfest_in={other_month_id in fest_ids}",
    )

    # 9. month=abc is 400
    r_bad_month = requests.get(
        f"{BASE}/api/events",
        params={"month": "abc"},
        timeout=10,
    )
    record(
        "month=abc returns 400",
        r_bad_month.status_code == 400,
        f"status={r_bad_month.status_code}, error={safe_json(r_bad_month).get('error')}",
    )

    # 10. district=abc is 400
    r_bad_dist = requests.get(
        f"{BASE}/api/events",
        params={"district": "abc"},
        timeout=10,
    )
    record(
        "district=abc returns 400",
        r_bad_dist.status_code == 400,
        f"status={r_bad_dist.status_code}, error={safe_json(r_bad_dist).get('error')}",
    )

    # 11. per_page=999 is capped at 50
    r_cap = requests.get(
        f"{BASE}/api/events",
        params={"per_page": 999},
        timeout=10,
    )
    cap_json = safe_json(r_cap)
    record(
        "per_page=999 is capped at 50",
        r_cap.status_code == 200
        and cap_json.get("per_page") == 50
        and len(cap_json.get("items", [])) <= 50,
        f"status={r_cap.status_code}, per_page={cap_json.get('per_page')}, items={len(cap_json.get('items', []))}",
    )

    # 12. Edit works and updated_at changes
    old_updated_at = created_event.get("updated_at")
    time.sleep(0.05)
    r_edit = requests.put(
        f"{BASE}/api/admin/events/{event_id}",
        headers=admin_headers,
        json={
            "id": 999999,
            "status": "pending",
            "title_en": f"Zzqx Event Updated {tag}",
            "district_id": d1,
            "start_date": upcoming_start,
            "end_date": upcoming_end,
            "is_festival": True,
        },
        timeout=10,
    )
    edit_event = safe_json(r_edit).get("event", {})
    new_updated_at = edit_event.get("updated_at")
    record(
        "Edit works and updated_at changes",
        r_edit.status_code == 200
        and edit_event.get("title_en") == f"Zzqx Event Updated {tag}"
        and edit_event.get("status") == "approved"
        and old_updated_at != new_updated_at,
        f"status={r_edit.status_code}, old_updated_at={old_updated_at}, new_updated_at={new_updated_at}",
    )

    # 13. Delete works and then GET /api/events/<id> returns 404
    r_del = requests.delete(
        f"{BASE}/api/admin/events/{event_id}",
        headers=admin_headers,
        timeout=10,
    )
    r_after_del = requests.get(
        f"{BASE}/api/events/{event_id}",
        timeout=10,
    )
    record(
        "Delete works and GET /api/events/<id> returns 404",
        r_del.status_code == 200 and r_after_del.status_code == 404,
        f"delete_status={r_del.status_code}, get_after_delete_status={r_after_del.status_code}",
    )

finally:
    try:
        with psycopg2.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                if temp_event_ids:
                    cur.execute(
                        "DELETE FROM events WHERE id = ANY(%s)",
                        (temp_event_ids,),
                    )
                if temp_site_ids:
                    cur.execute(
                        "DELETE FROM sites WHERE id = ANY(%s)",
                        (temp_site_ids,),
                    )
                if temp_user_emails:
                    cur.execute(
                        "DELETE FROM users WHERE email = ANY(%s)",
                        (temp_user_emails,),
                    )
            conn.commit()
    except Exception as cleanup_err:
        print(f"WARNING: Cleanup encountered an error: {cleanup_err}")

print("\n| Test | Result | Details |")
print("|---|---|---|")
for name, status, detail in results:
    print(f"| {name} | {status} | {detail} |")
