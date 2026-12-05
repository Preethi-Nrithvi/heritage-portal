import io
import os
import sys
import uuid
from pathlib import Path

import psycopg2
import requests
from dotenv import load_dotenv
from PIL import Image

load_dotenv(Path(__file__).resolve().parent / ".env")

BASE = os.environ.get("API_BASE_URL", "http://127.0.0.1:5000")
DATABASE_URL = os.environ.get("DATABASE_URL")
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD")

if not ADMIN_EMAIL or not ADMIN_PASSWORD:
    print("ERROR: ADMIN_EMAIL and ADMIN_PASSWORD environment variables must be set.")
    sys.exit(1)

if not DATABASE_URL:
    print("ERROR: DATABASE_URL must be set in environment or backend/.env.")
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
temp_photo_paths = []

try:
    pw = f"TempPass_{uuid.uuid4().hex[:8]}!"
    contrib_email = f"contrib_del_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.append(contrib_email)

    requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Delete Test Contributor", "email": contrib_email, "password": pw},
    )
    contrib_token = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": contrib_email, "password": pw},
    ).json()["access_token"]

    admin_login = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    if admin_login.status_code != 200:
        print(f"ERROR: Admin login failed with status {admin_login.status_code}.")
        sys.exit(1)
    admin_token = admin_login.json()["access_token"]

    h_contrib = {"Authorization": f"Bearer {contrib_token}"}
    h_admin = {"Authorization": f"Bearer {admin_token}"}

    dist_id = requests.get(f"{BASE}/api/districts").json()["items"][0]["id"]
    cat_id = requests.get(f"{BASE}/api/categories").json()["items"][0]["id"]

    # Create a temp site, approve it, upload a photo, and link an event
    site_res = requests.post(
        f"{BASE}/api/sites",
        headers=h_contrib,
        json={
            "name_en": f"Temp Delete Site {uuid.uuid4().hex[:6]}",
            "district": dist_id,
            "category": cat_id,
            "description_en": "Temporary site for admin delete verification.",
        },
    )
    site_id = site_res.json()["site"]["id"]
    temp_site_ids.append(site_id)

    requests.post(f"{BASE}/api/admin/sites/{site_id}/approve", headers=h_admin)

    img_buf = io.BytesIO()
    Image.new("RGB", (10, 10), color=(139, 30, 30)).save(img_buf, format="PNG")
    photo_res = requests.post(
        f"{BASE}/api/sites/{site_id}/photos",
        headers=h_contrib,
        files={"photos": ("temp_delete_test.png", img_buf.getvalue(), "image/png")},
    )
    photo_rel_path = photo_res.json()["photo"]["file_path"]
    temp_photo_paths.append(photo_rel_path)
    photo_abs_path = Path(__file__).resolve().parent / "uploads" / photo_rel_path

    event_res = requests.post(
        f"{BASE}/api/admin/events",
        headers=h_admin,
        json={
            "title_en": f"Temp Linked Event {uuid.uuid4().hex[:6]}",
            "district_id": dist_id,
            "start_date": "2026-12-20",
            "site_id": site_id,
        },
    )
    event_id = event_res.json()["event"]["id"]
    temp_event_ids.append(event_id)

    # 1. No token -> 401
    r_no_auth = requests.delete(f"{BASE}/api/admin/sites/{site_id}")
    record(
        "No token on DELETE /api/admin/sites/<id> -> 401",
        r_no_auth.status_code == 401,
        f"status={r_no_auth.status_code}",
    )

    # 2. Contributor token -> 403
    r_contrib = requests.delete(
        f"{BASE}/api/admin/sites/{site_id}", headers=h_contrib
    )
    record(
        "Contributor token on DELETE /api/admin/sites/<id> -> 403",
        r_contrib.status_code == 403,
        f"status={r_contrib.status_code}",
    )

    # 3. Non-existent ID -> 404
    r_missing = requests.delete(
        f"{BASE}/api/admin/sites/999999999", headers=h_admin
    )
    record(
        "Non-existent site ID -> 404",
        r_missing.status_code == 404,
        f"status={r_missing.status_code}",
    )

    # 4. Admin delete -> 200
    r_del = requests.delete(
        f"{BASE}/api/admin/sites/{site_id}", headers=h_admin
    )
    record(
        "Admin DELETE /api/admin/sites/<id> -> 200",
        r_del.status_code == 200,
        f"status={r_del.status_code}, body={safe_json(r_del)}",
    )

    # 5. Site returns 404 for its owner
    r_owner_get = requests.get(
        f"{BASE}/api/sites/{site_id}", headers=h_contrib
    )
    record(
        "Deleted site returns 404 for owner",
        r_owner_get.status_code == 404,
        f"status={r_owner_get.status_code}",
    )

    # 6. Media rows are gone and 8. Linked event survives with site_id NULL
    with psycopg2.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COUNT(*) FROM media
                WHERE parent_type = 'site' AND parent_id = %s
                """,
                (site_id,),
            )
            media_count = cur.fetchone()[0]

            cur.execute(
                "SELECT id, site_id FROM events WHERE id = %s",
                (event_id,),
            )
            event_row = cur.fetchone()

    record(
        "Media rows for deleted site are gone",
        media_count == 0,
        f"media_count={media_count}",
    )

    # 7. Photo file is gone from disk
    file_exists_after = photo_abs_path.exists()
    record(
        "Photo file removed from disk",
        not file_exists_after,
        f"exists={file_exists_after}, path={photo_rel_path}",
    )

    record(
        "Linked event survives with site_id NULL",
        event_row is not None and event_row[0] == event_id and event_row[1] is None,
        f"event_row={event_row}",
    )

finally:
    try:
        for rel_path in temp_photo_paths:
            if rel_path:
                abs_path = Path(__file__).resolve().parent / "uploads" / rel_path
                if abs_path.is_file():
                    abs_path.unlink()

        with psycopg2.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                if temp_event_ids:
                    cur.execute(
                        "DELETE FROM events WHERE id = ANY(%s)",
                        (temp_event_ids,),
                    )
                if temp_site_ids:
                    cur.execute(
                        "DELETE FROM media WHERE parent_type = 'site' AND parent_id = ANY(%s)",
                        (temp_site_ids,),
                    )
                    cur.execute(
                        "DELETE FROM moderation_log WHERE item_type = 'site' AND item_id = ANY(%s)",
                        (temp_site_ids,),
                    )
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
