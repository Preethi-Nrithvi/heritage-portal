import os
import sys
import uuid
from pathlib import Path

import psycopg2
import requests
from dotenv import load_dotenv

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

try:
    pw = f"TempPass_{uuid.uuid4().hex[:8]}!"
    u1_email = f"contrib1_{uuid.uuid4().hex[:8]}@example.com"
    u2_email = f"contrib2_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.extend([u1_email, u2_email])

    requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Contributor One", "email": u1_email, "password": pw},
    )
    requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Contributor Two", "email": u2_email, "password": pw},
    )

    t1 = requests.post(
        f"{BASE}/api/auth/login", json={"email": u1_email, "password": pw}
    ).json()["access_token"]
    t2 = requests.post(
        f"{BASE}/api/auth/login", json={"email": u2_email, "password": pw}
    ).json()["access_token"]

    admin_login = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    if admin_login.status_code != 200:
        print(f"ERROR: Admin login failed with status {admin_login.status_code}.")
        sys.exit(1)
    admin_token = admin_login.json()["access_token"]

    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}
    h_admin = {"Authorization": f"Bearer {admin_token}"}

    dist_id = requests.get(f"{BASE}/api/districts").json()["items"][0]["id"]
    cat_id = requests.get(f"{BASE}/api/categories").json()["items"][0]["id"]

    for idx, headers in enumerate((h1, h1, h2), start=1):
        res = requests.post(
            f"{BASE}/api/sites",
            headers=headers,
            json={
                "name_en": f"Temp Queue Site {idx} {uuid.uuid4().hex[:6]}",
                "district": dist_id,
                "category": cat_id,
                "description_en": f"Temporary site {idx} for Task 6 verification.",
            },
        )
        temp_site_ids.append(res.json()["site"]["id"])

    site1_id, site2_id, site3_id = temp_site_ids

    # 1. No token -> 401 on GET list, approve, reject
    r_no_list = requests.get(f"{BASE}/api/admin/sites")
    record(
        "No token on GET /api/admin/sites -> 401",
        r_no_list.status_code == 401,
        f"status={r_no_list.status_code}",
    )

    r_no_app = requests.post(f"{BASE}/api/admin/sites/{site1_id}/approve")
    record(
        "No token on POST approve -> 401",
        r_no_app.status_code == 401,
        f"status={r_no_app.status_code}",
    )

    r_no_rej = requests.post(
        f"{BASE}/api/admin/sites/{site2_id}/reject", json={"reason": "Test"}
    )
    record(
        "No token on POST reject -> 401",
        r_no_rej.status_code == 401,
        f"status={r_no_rej.status_code}",
    )

    # 2. Contributor token -> 403 on GET list, approve, reject
    r_c_list = requests.get(f"{BASE}/api/admin/sites", headers=h1)
    record(
        "Contributor on GET /api/admin/sites -> 403",
        r_c_list.status_code == 403,
        f"status={r_c_list.status_code}",
    )

    r_c_app = requests.post(
        f"{BASE}/api/admin/sites/{site1_id}/approve", headers=h1
    )
    record(
        "Contributor on POST approve -> 403",
        r_c_app.status_code == 403,
        f"status={r_c_app.status_code}",
    )

    r_c_rej = requests.post(
        f"{BASE}/api/admin/sites/{site2_id}/reject",
        headers=h1,
        json={"reason": "Test"},
    )
    record(
        "Contributor on POST reject -> 403",
        r_c_rej.status_code == 403,
        f"status={r_c_rej.status_code}",
    )

    # 3. Invalid status filter -> 400
    r_bad_status = requests.get(
        f"{BASE}/api/admin/sites?status=invalid_status", headers=h_admin
    )
    record(
        "Invalid status filter -> 400",
        r_bad_status.status_code == 400,
        f"status={r_bad_status.status_code}, body={safe_json(r_bad_status)}",
    )

    # 4. Approve works -> 200
    r_approve = requests.post(
        f"{BASE}/api/admin/sites/{site1_id}/approve", headers=h_admin
    )
    app_body = safe_json(r_approve)
    record(
        "Approve pending site -> 200",
        r_approve.status_code == 200
        and app_body.get("site", {}).get("status") == "approved",
        f"status={r_approve.status_code}, site_status={app_body.get('site', {}).get('status')}",
    )

    # 5. Reject with no reason -> 400
    r_rej_empty = requests.post(
        f"{BASE}/api/admin/sites/{site2_id}/reject",
        headers=h_admin,
        json={"reason": "   "},
    )
    record(
        "Reject with no reason -> 400",
        r_rej_empty.status_code == 400,
        f"status={r_rej_empty.status_code}",
    )

    # 6. Reject with 501-char reason -> 400
    r_rej_long = requests.post(
        f"{BASE}/api/admin/sites/{site2_id}/reject",
        headers=h_admin,
        json={"reason": "x" * 501},
    )
    record(
        "Reject with 501-char reason -> 400",
        r_rej_long.status_code == 400,
        f"status={r_rej_long.status_code}",
    )

    # 7. Reject with valid reason -> 200
    valid_reason = "Missing historical source and district details."
    r_rej_ok = requests.post(
        f"{BASE}/api/admin/sites/{site2_id}/reject",
        headers=h_admin,
        json={"reason": valid_reason},
    )
    rej_body = safe_json(r_rej_ok)
    record(
        "Reject with valid reason -> 200",
        r_rej_ok.status_code == 200
        and rej_body.get("site", {}).get("status") == "rejected"
        and rej_body.get("site", {}).get("reject_reason") == valid_reason,
        f"status={r_rej_ok.status_code}, site_status={rej_body.get('site', {}).get('status')}",
    )

    # 8. Approve already-approved site -> 409
    r_conflict = requests.post(
        f"{BASE}/api/admin/sites/{site1_id}/approve", headers=h_admin
    )
    record(
        "Approve already-approved site -> 409",
        r_conflict.status_code == 409,
        f"status={r_conflict.status_code}",
    )

    # 9. moderation_log row exists for each decision (via psycopg2)
    with psycopg2.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT item_id, action, reason
                FROM moderation_log
                WHERE item_type = 'site' AND item_id = ANY(%s)
                """,
                ([site1_id, site2_id],),
            )
            rows = {row[0]: (row[1], row[2]) for row in cur.fetchall()}

    log_ok = (
        rows.get(site1_id) == ("approved", None)
        and rows.get(site2_id) == ("rejected", valid_reason)
    )
    record(
        "moderation_log rows exist for decisions",
        log_ok,
        f"rows={rows}",
    )

    # 10. Contributor sees reject_reason in GET /api/sites/mine
    r_mine = requests.get(f"{BASE}/api/sites/mine", headers=h1)
    mine_items = safe_json(r_mine).get("items", [])
    mine_site2 = next((s for s in mine_items if s["id"] == site2_id), None)
    record(
        "Contributor sees reject_reason in /api/sites/mine",
        r_mine.status_code == 200
        and mine_site2 is not None
        and mine_site2.get("reject_reason") == valid_reason,
        f"status={r_mine.status_code}, reject_reason={mine_site2.get('reject_reason') if mine_site2 else None}",
    )

    # 11. Approved site appears in public GET /api/sites
    r_pub = requests.get(f"{BASE}/api/sites?per_page=50")
    pub_items = safe_json(r_pub).get("items", [])
    pub_ids = {s["id"] for s in pub_items}
    record(
        "Approved site appears in public GET /api/sites",
        r_pub.status_code == 200
        and site1_id in pub_ids
        and site2_id not in pub_ids
        and site3_id not in pub_ids,
        f"status={r_pub.status_code}, site1_in_public={site1_id in pub_ids}",
    )

finally:
    # Cleanup temp files, media, moderation_log, sites, and users
    try:
        with psycopg2.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                if temp_site_ids:
                    cur.execute(
                        """
                        SELECT file_path FROM media
                        WHERE parent_type = 'site' AND parent_id = ANY(%s)
                        """,
                        (temp_site_ids,),
                    )
                    for (rel_path,) in cur.fetchall():
                        if rel_path:
                            abs_path = Path(__file__).resolve().parent / "uploads" / rel_path
                            if abs_path.is_file():
                                abs_path.unlink()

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
