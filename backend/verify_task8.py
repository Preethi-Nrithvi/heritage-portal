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
    tag = uuid.uuid4().hex[:6]
    pw = f"TempPass_{uuid.uuid4().hex[:8]}!"
    u1_email = f"map_tester1_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.append(u1_email)

    reg = requests.post(
        f"{BASE}/api/auth/register",
        json={"name": "Map Tester", "email": u1_email, "password": pw},
        timeout=10,
    )
    if reg.status_code not in (200, 201):
        print(f"ERROR: Register failed for {u1_email} with status {reg.status_code}.")
        sys.exit(1)

    login_res = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": u1_email, "password": pw},
        timeout=10,
    )
    if login_res.status_code != 200:
        print(f"ERROR: Login failed for {u1_email} with status {login_res.status_code}.")
        sys.exit(1)

    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    districts = requests.get(f"{BASE}/api/districts", timeout=10).json().get("items", [])
    categories = requests.get(f"{BASE}/api/categories", timeout=10).json().get("items", [])
    if len(districts) < 2 or len(categories) < 1:
        print("ERROR: At least 2 districts and 1 category must be seeded.")
        sys.exit(1)

    d1, d2 = districts[0]["id"], districts[1]["id"]
    d1_name = districts[0]["name_en"]
    c1 = categories[0]["id"]

    site_specs = [
        (
            {
                "name_en": f"Zzqx Map Approved D1 {tag}",
                "name_kn": f"ಝಡ್‌ಕ್ಯೂಎಕ್ಸ್ ನಕ್ಷೆ {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Map approved site with coordinates in d1 {tag}.",
                "latitude": 15.335,
                "longitude": 76.46,
            },
            "approved",
        ),
        (
            {
                "name_en": f"Zzqx Map Approved D2 {tag}",
                "district": d2,
                "category": c1,
                "description_en": f"Zzqx Map approved site with coordinates in d2 {tag}.",
                "latitude": 12.3052,
                "longitude": 76.6552,
            },
            "approved",
        ),
        (
            {
                "name_en": f"Zzqx Map NoCoords {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Map approved site without coordinates {tag}.",
            },
            "approved",
        ),
        (
            {
                "name_en": f"Zzqx Map Pending {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Map pending site with coordinates {tag}.",
                "latitude": 14.4644,
                "longitude": 75.9218,
            },
            "pending",
        ),
        (
            {
                "name_en": f"Zzqx Map Rejected {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Map rejected site with coordinates {tag}.",
                "latitude": 13.3409,
                "longitude": 74.7421,
            },
            "rejected",
        ),
    ]

    approved_ids = []
    rejected_ids = []
    for payload, target_status in site_specs:
        res = requests.post(
            f"{BASE}/api/sites",
            headers=headers,
            json=payload,
            timeout=10,
        )
        if res.status_code != 201:
            print(f"ERROR: Create site failed with status {res.status_code}: {res.text}")
            sys.exit(1)
        site_id = res.json()["site"]["id"]
        temp_site_ids.append(site_id)
        if target_status == "approved":
            approved_ids.append(site_id)
        elif target_status == "rejected":
            rejected_ids.append(site_id)

    (
        site_app_d1_id,
        site_app_d2_id,
        site_no_coords_id,
        site_pending_id,
        site_rejected_id,
    ) = temp_site_ids

    with psycopg2.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE sites SET status = 'approved' WHERE id = ANY(%s)",
                (approved_ids,),
            )
            cur.execute(
                "UPDATE sites SET status = 'rejected' WHERE id = ANY(%s)",
                (rejected_ids,),
            )
        conn.commit()

    # 1. /api/sites/map works with no token & returns approved site with coordinates
    r_map = requests.get(f"{BASE}/api/sites/map", timeout=10)
    map_items = safe_json(r_map).get("items", [])
    map_ids = {item["id"] for item in map_items}

    record(
        "/api/sites/map works with no token",
        r_map.status_code == 200 and isinstance(map_items, list),
        f"status={r_map.status_code}, count={len(map_items)}",
    )

    record(
        "Approved site with coordinates appears in /api/sites/map",
        r_map.status_code == 200 and site_app_d1_id in map_ids,
        f"status={r_map.status_code}, found={site_app_d1_id in map_ids}",
    )

    # 2. Pending and rejected sites with coordinates do not appear
    record(
        "Pending and rejected sites with coordinates excluded",
        r_map.status_code == 200
        and site_pending_id not in map_ids
        and site_rejected_id not in map_ids,
        (
            f"status={r_map.status_code}, pending_in={site_pending_id in map_ids}, "
            f"rejected_in={site_rejected_id in map_ids}"
        ),
    )

    # 3. Approved site without coordinates does not appear
    record(
        "Approved site without coordinates excluded",
        r_map.status_code == 200 and site_no_coords_id not in map_ids,
        f"status={r_map.status_code}, no_coords_in={site_no_coords_id in map_ids}",
    )

    # 4. Response has no description or submitter email fields
    forbidden_keys = {
        "short_desc_en",
        "short_desc_kn",
        "description_en",
        "description_kn",
        "history_en",
        "history_kn",
        "email",
        "submitter_email",
        "submitted_by",
    }
    sample_item = next(
        (item for item in map_items if item["id"] == site_app_d1_id),
        {},
    )
    leaked_keys = sorted(forbidden_keys.intersection(sample_item.keys()))
    record(
        "/api/sites/map has no description or submitter email fields",
        bool(sample_item) and not leaked_keys,
        f"status={r_map.status_code}, leaked={leaked_keys}",
    )

    # 5. District filter works on /api/sites/map
    r_dist = requests.get(
        f"{BASE}/api/sites/map",
        params={"district": d1},
        timeout=10,
    )
    dist_items = safe_json(r_dist).get("items", [])
    dist_ids = {item["id"] for item in dist_items}
    all_match_d1 = all(item.get("district_name") == d1_name for item in dist_items)
    record(
        "District filter works on /api/sites/map",
        r_dist.status_code == 200
        and all_match_d1
        and site_app_d1_id in dist_ids
        and site_app_d2_id not in dist_ids,
        f"status={r_dist.status_code}, count={len(dist_items)}, all_d1={all_match_d1}",
    )

    # 6-10. Invalid coordinate validation on POST /api/sites
    base_coord_payload = {
        "name_en": f"Zzqx Map Validation {tag}",
        "district": d1,
        "category": c1,
        "description_en": f"Zzqx Map validation test {tag}.",
    }

    invalid_cases = [
        ("POST with latitude 91 is 400", {"latitude": 91, "longitude": 76.0}),
        ("POST with longitude 181 is 400", {"latitude": 15.0, "longitude": 181}),
        ("POST with latitude only is 400", {"latitude": 15.0}),
        ("POST with 'abc' coordinate is 400", {"latitude": "abc", "longitude": 76.0}),
        ("POST with NaN coordinate is 400", {"latitude": "NaN", "longitude": 76.0}),
    ]

    for label, extra in invalid_cases:
        r_bad = requests.post(
            f"{BASE}/api/sites",
            headers=headers,
            json={**base_coord_payload, **extra},
            timeout=10,
        )
        bad_json = safe_json(r_bad)
        if r_bad.status_code == 201 and bad_json.get("site", {}).get("id"):
            temp_site_ids.append(bad_json["site"]["id"])
        record(
            label,
            r_bad.status_code == 400,
            f"status={r_bad.status_code}, errors={bad_json.get('errors')}",
        )

    # 11. Valid point inside Karnataka is 201 (no warning)
    r_in_ka = requests.post(
        f"{BASE}/api/sites",
        headers=headers,
        json={
            **base_coord_payload,
            "name_en": f"Zzqx Map Inside KA {tag}",
            "latitude": 15.335,
            "longitude": 76.46,
        },
        timeout=10,
    )
    in_ka_json = safe_json(r_in_ka)
    if r_in_ka.status_code == 201 and in_ka_json.get("site", {}).get("id"):
        temp_site_ids.append(in_ka_json["site"]["id"])
    record(
        "Valid point inside Karnataka is 201",
        r_in_ka.status_code == 201 and "warning" not in in_ka_json,
        f"status={r_in_ka.status_code}, has_warning={'warning' in in_ka_json}",
    )

    # 12. Valid point outside Karnataka is 201 with warning field
    r_out_ka = requests.post(
        f"{BASE}/api/sites",
        headers=headers,
        json={
            **base_coord_payload,
            "name_en": f"Zzqx Map Outside KA {tag}",
            "latitude": 28.6139,
            "longitude": 77.209,
        },
        timeout=10,
    )
    out_ka_json = safe_json(r_out_ka)
    if r_out_ka.status_code == 201 and out_ka_json.get("site", {}).get("id"):
        temp_site_ids.append(out_ka_json["site"]["id"])
    record(
        "Point outside Karnataka is 201 with warning field",
        r_out_ka.status_code == 201 and bool(out_ka_json.get("warning")),
        f"status={r_out_ka.status_code}, warning={out_ka_json.get('warning')}",
    )

finally:
    try:
        with psycopg2.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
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
