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


def make_test_image_bytes(color=(128, 32, 32)):
    buf = io.BytesIO()
    img = Image.new("RGB", (16, 16), color=color)
    img.save(buf, format="PNG")
    return buf.getvalue()


def upload_photo(site_id, headers, filename="test.png", color=(128, 32, 32)):
    img_bytes = make_test_image_bytes(color=color)
    return requests.post(
        f"{BASE}/api/sites/{site_id}/photos",
        headers=headers,
        files={"photos": (filename, img_bytes, "image/png")},
    )


temp_user_emails = []
temp_site_ids = []
temp_media_ids = []

try:
    pw = f"TempPass_{uuid.uuid4().hex[:8]}!"
    owner_email = f"photo_owner_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.append(owner_email)

    requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Photo Owner", "email": owner_email, "password": pw},
    )

    owner_token = requests.post(
        f"{BASE}/api/auth/login", json={"email": owner_email, "password": pw}
    ).json()["access_token"]

    admin_login = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    if admin_login.status_code != 200:
        print(f"ERROR: Admin login failed with status {admin_login.status_code}.")
        sys.exit(1)
    admin_token = admin_login.json()["access_token"]

    h_owner = {"Authorization": f"Bearer {owner_token}"}
    h_admin = {"Authorization": f"Bearer {admin_token}"}

    dist_id = requests.get(f"{BASE}/api/districts").json()["items"][0]["id"]
    cat_id = requests.get(f"{BASE}/api/categories").json()["items"][0]["id"]

    # Create Site A (to be approved before owner uploads extra photos) and Site B (pending with photo)
    r_site_a = requests.post(
        f"{BASE}/api/sites",
        headers=h_owner,
        json={
            "name_en": f"Temp Photo Site A {uuid.uuid4().hex[:6]}",
            "district": dist_id,
            "category": cat_id,
            "description_en": "Temp approved site for photo re-approval verification.",
        },
    )
    site_a_id = r_site_a.json()["site"]["id"]
    temp_site_ids.append(site_a_id)

    requests.post(f"{BASE}/api/admin/sites/{site_a_id}/approve", headers=h_admin)

    # 1. Owner uploads photo on approved site -> saved as pending
    r_up1 = upload_photo(site_a_id, h_owner, "owner_pending_1.png")
    up1_body = safe_json(r_up1)
    photo1 = up1_body.get("photo", {})
    photo1_id = photo1.get("id")
    photo1_url = photo1.get("url")
    if photo1_id:
        temp_media_ids.append(photo1_id)
    record(
        "Owner upload on approved site saved as pending",
        r_up1.status_code == 201 and photo1.get("status") == "pending",
        f"status_code={r_up1.status_code}, media_status={photo1.get('status')}",
    )

    # 2. Pending photo is 404 to public and 200 to owner
    r_pub_file = requests.get(f"{BASE}{photo1_url}")
    r_own_file = requests.get(f"{BASE}{photo1_url}", headers=h_owner)
    record(
        "Pending photo serve: 404 public, 200 owner",
        r_pub_file.status_code == 404 and r_own_file.status_code == 200,
        f"public={r_pub_file.status_code}, owner={r_own_file.status_code}",
    )

    # 3. Public site detail does not list pending photo
    r_pub_detail = requests.get(f"{BASE}/api/sites/{site_a_id}")
    pub_photos = safe_json(r_pub_detail).get("site", {}).get("photos", [])
    pub_photo_ids = {p.get("id") for p in pub_photos}
    record(
        "Public site detail does not list pending photo",
        r_pub_detail.status_code == 200 and photo1_id not in pub_photo_ids,
        f"pub_photo_ids={pub_photo_ids}",
    )

    # 4. Admin photo list: 401 no token, 403 contributor, 200 admin shows it
    r_adm_no_tok = requests.get(f"{BASE}/api/admin/photos")
    r_adm_contrib = requests.get(f"{BASE}/api/admin/photos", headers=h_owner)
    r_adm_list = requests.get(
        f"{BASE}/api/admin/photos?status=pending&per_page=50", headers=h_admin
    )
    adm_items = safe_json(r_adm_list).get("items", [])
    adm_ids = {item.get("id") for item in adm_items}
    record(
        "Admin photo list auth & visibility",
        r_adm_no_tok.status_code == 401
        and r_adm_contrib.status_code == 403
        and r_adm_list.status_code == 200
        and photo1_id in adm_ids,
        f"no_tok={r_adm_no_tok.status_code}, contrib={r_adm_contrib.status_code}, admin={r_adm_list.status_code}, found={photo1_id in adm_ids}",
    )

    # 5. Approve works (200) and photo becomes public
    r_app1 = requests.post(
        f"{BASE}/api/admin/photos/{photo1_id}/approve", headers=h_admin
    )
    r_pub_file_after = requests.get(f"{BASE}{photo1_url}")
    r_pub_detail_after = requests.get(f"{BASE}/api/sites/{site_a_id}")
    pub_photos_after = safe_json(r_pub_detail_after).get("site", {}).get("photos", [])
    pub_photo_after = next((p for p in pub_photos_after if p.get("id") == photo1_id), None)
    record(
        "Approve photo -> 200 and becomes public (no status/reject_reason in public)",
        r_app1.status_code == 200
        and r_pub_file_after.status_code == 200
        and pub_photo_after is not None
        and "status" not in pub_photo_after
        and "reject_reason" not in pub_photo_after,
        f"approve={r_app1.status_code}, public_file={r_pub_file_after.status_code}, in_detail={pub_photo_after is not None}",
    )

    # 6. Approving twice -> 409
    r_app1_twice = requests.post(
        f"{BASE}/api/admin/photos/{photo1_id}/approve", headers=h_admin
    )
    record(
        "Approving already-approved photo -> 409",
        r_app1_twice.status_code == 409,
        f"status_code={r_app1_twice.status_code}",
    )

    # Upload a second photo to reject
    r_up2 = upload_photo(site_a_id, h_owner, "owner_pending_2.png", color=(32, 128, 32))
    photo2_id = safe_json(r_up2).get("photo", {}).get("id")
    if photo2_id:
        temp_media_ids.append(photo2_id)

    # 7. Reject without reason -> 400
    r_rej_empty = requests.post(
        f"{BASE}/api/admin/photos/{photo2_id}/reject",
        headers=h_admin,
        json={"reason": "   "},
    )
    record(
        "Reject photo without reason -> 400",
        r_rej_empty.status_code == 400,
        f"status_code={r_rej_empty.status_code}",
    )

    # 8. Reject with reason -> 200 and owner sees reason
    reject_reason = "Blurry image; please upload a clearer view."
    r_rej_ok = requests.post(
        f"{BASE}/api/admin/photos/{photo2_id}/reject",
        headers=h_admin,
        json={"reason": reject_reason},
    )
    r_owner_detail = requests.get(f"{BASE}/api/sites/{site_a_id}", headers=h_owner)
    owner_photos = safe_json(r_owner_detail).get("site", {}).get("photos", [])
    owner_photo2 = next((p for p in owner_photos if p.get("id") == photo2_id), None)
    record(
        "Reject photo with reason -> 200 and owner sees reason",
        r_rej_ok.status_code == 200
        and owner_photo2 is not None
        and owner_photo2.get("status") == "rejected"
        and owner_photo2.get("reject_reason") == reject_reason,
        f"reject={r_rej_ok.status_code}, owner_photo2={owner_photo2}",
    )

    # 9. moderation_log rows exist for each decision
    with psycopg2.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT item_id, action, reason
                FROM moderation_log
                WHERE item_type = 'media' AND item_id = ANY(%s)
                """,
                ([photo1_id, photo2_id],),
            )
            log_rows = {row[0]: (row[1], row[2]) for row in cur.fetchall()}

    record(
        "moderation_log rows exist for media decisions",
        log_rows.get(photo1_id) == ("approved", None)
        and log_rows.get(photo2_id) == ("rejected", reject_reason),
        f"log_rows={log_rows}",
    )

    # 10. Photos on a pending site become approved when the site is approved
    r_site_b = requests.post(
        f"{BASE}/api/sites",
        headers=h_owner,
        json={
            "name_en": f"Temp Photo Site B {uuid.uuid4().hex[:6]}",
            "district": dist_id,
            "category": cat_id,
            "description_en": "Temp pending site for cascading photo approval.",
        },
    )
    site_b_id = r_site_b.json()["site"]["id"]
    temp_site_ids.append(site_b_id)

    r_up_b = upload_photo(site_b_id, h_owner, "pending_site_photo.png")
    photo_b_id = safe_json(r_up_b).get("photo", {}).get("id")
    if photo_b_id:
        temp_media_ids.append(photo_b_id)

    r_app_site_b = requests.post(
        f"{BASE}/api/admin/sites/{site_b_id}/approve", headers=h_admin
    )
    site_b_photos = safe_json(r_app_site_b).get("site", {}).get("photos", [])
    photo_b_after = next((p for p in site_b_photos if p.get("id") == photo_b_id), None)
    record(
        "Photos on pending site become approved when site is approved",
        r_up_b.status_code == 201
        and r_app_site_b.status_code == 200
        and photo_b_after is not None
        and photo_b_after.get("status") == "approved",
        f"photo_b_status={photo_b_after.get('status') if photo_b_after else None}",
    )

    # 11. Admin upload is approved automatically
    r_up_adm = upload_photo(site_a_id, h_admin, "admin_auto.png", color=(32, 32, 128))
    adm_photo = safe_json(r_up_adm).get("photo", {})
    if adm_photo.get("id"):
        temp_media_ids.append(adm_photo["id"])
    record(
        "Admin upload is approved automatically",
        r_up_adm.status_code == 201 and adm_photo.get("status") == "approved",
        f"status_code={r_up_adm.status_code}, media_status={adm_photo.get('status')}",
    )

    # 12. 6th active photo is 400 (Site A currently has 2 active: photo1 approved, adm_photo approved; photo2 is rejected)
    for idx in range(3):
        r_extra = upload_photo(site_a_id, h_owner, f"extra_{idx}.png")
        extra_id = safe_json(r_extra).get("photo", {}).get("id")
        if extra_id:
            temp_media_ids.append(extra_id)

    r_sixth = upload_photo(site_a_id, h_owner, "sixth_active.png")
    sixth_id = safe_json(r_sixth).get("photo", {}).get("id")
    if sixth_id:
        temp_media_ids.append(sixth_id)
    record(
        "6th active photo rejected with 400 (rejected photos excluded from limit)",
        r_sixth.status_code == 400,
        f"status_code={r_sixth.status_code}, body={safe_json(r_sixth)}",
    )

finally:
    try:
        with psycopg2.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                if temp_site_ids:
                    cur.execute(
                        """
                        SELECT id, file_path FROM media
                        WHERE parent_type = 'site' AND parent_id = ANY(%s)
                        """,
                        (temp_site_ids,),
                    )
                    for mid, rel_path in cur.fetchall():
                        if mid not in temp_media_ids:
                            temp_media_ids.append(mid)
                        if rel_path:
                            abs_path = Path(__file__).resolve().parent / "uploads" / rel_path
                            if abs_path.is_file():
                                abs_path.unlink()

                    cur.execute(
                        "UPDATE sites SET cover_media_id = NULL WHERE id = ANY(%s)",
                        (temp_site_ids,),
                    )
                    cur.execute(
                        "DELETE FROM media WHERE parent_type = 'site' AND parent_id = ANY(%s)",
                        (temp_site_ids,),
                    )
                    cur.execute(
                        "DELETE FROM moderation_log WHERE item_type = 'site' AND item_id = ANY(%s)",
                        (temp_site_ids,),
                    )
                    if temp_media_ids:
                        cur.execute(
                            "DELETE FROM moderation_log WHERE item_type = 'media' AND item_id = ANY(%s)",
                            (temp_media_ids,),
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
