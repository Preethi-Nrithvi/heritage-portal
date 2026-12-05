import math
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
    u1_email = f"contrib1_{uuid.uuid4().hex[:8]}@example.com"
    u2_email = f"contrib2_{uuid.uuid4().hex[:8]}@example.com"
    temp_user_emails.extend([u1_email, u2_email])

    for idx, email in enumerate((u1_email, u2_email), start=1):
        reg = requests.post(
            f"{BASE}/api/auth/register",
            json={"name": f"Search Tester {idx}", "email": email, "password": pw},
            timeout=10,
        )
        if reg.status_code not in (200, 201):
            print(f"ERROR: Register failed for {email} with status {reg.status_code}.")
            sys.exit(1)

    t1 = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": u1_email, "password": pw},
        timeout=10,
    ).json()["access_token"]
    t2 = requests.post(
        f"{BASE}/api/auth/login",
        json={"email": u2_email, "password": pw},
        timeout=10,
    ).json()["access_token"]

    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}

    districts = requests.get(f"{BASE}/api/districts", timeout=10).json().get("items", [])
    categories = requests.get(f"{BASE}/api/categories", timeout=10).json().get("items", [])
    if len(districts) < 2 or len(categories) < 2:
        print("ERROR: At least 2 districts and 2 categories must be seeded.")
        sys.exit(1)

    d1, d2 = districts[0]["id"], districts[1]["id"]
    c1, c2 = categories[0]["id"], categories[1]["id"]

    site_specs = [
        (
            h1,
            {
                "name_en": f"Zzqx Test Hampi Temple {tag}",
                "name_kn": f"ಝಡ್‌ಕ್ಯೂಎಕ್ಸ್ ಹಂಪಿ ದೇವಾಲಯ {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Test monument with 100% stone carvings {tag}.",
            },
            "approved",
        ),
        (
            h2,
            {
                "name_en": f"Zzqx Test Badami Fort {tag}",
                "name_kn": f"ಝಡ್‌ಕ್ಯೂಎಕ್ಸ್ ಬದಾಮಿ ಕೋಟೆ {tag}",
                "district": d2,
                "category": c2,
                "description_en": f"Zzqx Test sandstone fort without percent sign {tag}.",
            },
            "approved",
        ),
        (
            h1,
            {
                "name_en": f"Zzqx Test Belur Museum {tag}",
                "district": d1,
                "category": c2,
                "description_en": f"Zzqx Test museum in district one {tag}.",
            },
            "approved",
        ),
        (
            h1,
            {
                "name_en": f"Zzqx Test Pending Hampi {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Test pending site {tag}.",
            },
            "pending",
        ),
        (
            h2,
            {
                "name_en": f"Zzqx Test Rejected Hampi {tag}",
                "district": d1,
                "category": c1,
                "description_en": f"Zzqx Test rejected site {tag}.",
            },
            "rejected",
        ),
    ]

    approved_ids = []
    rejected_ids = []
    for headers, payload, target_status in site_specs:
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

    site_en_id, site_d2_c2_id, site_d1_c2_id, site_pending_id, site_rejected_id = (
        temp_site_ids
    )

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

    # 1. English name search finds it
    r_en = requests.get(
        f"{BASE}/api/sites",
        params={"q": f"Zzqx Test Hampi Temple {tag}", "per_page": 50},
        timeout=10,
    )
    en_ids = {item["id"] for item in safe_json(r_en).get("items", [])}
    record(
        "English name search finds it",
        r_en.status_code == 200 and site_en_id in en_ids,
        f"status={r_en.status_code}, found={site_en_id in en_ids}",
    )

    # 2. Case-insensitive search
    r_ci = requests.get(
        f"{BASE}/api/sites",
        params={"q": f"zzqx test hampi temple {tag}".lower(), "per_page": 50},
        timeout=10,
    )
    ci_ids = {item["id"] for item in safe_json(r_ci).get("items", [])}
    record(
        "Case-insensitive search works",
        r_ci.status_code == 200 and site_en_id in ci_ids,
        f"status={r_ci.status_code}, found={site_en_id in ci_ids}",
    )

    # 3. Kannada search works
    r_kn = requests.get(
        f"{BASE}/api/sites",
        params={"q": f"ಹಂಪಿ ದೇವಾಲಯ {tag}", "per_page": 50},
        timeout=10,
    )
    kn_ids = {item["id"] for item in safe_json(r_kn).get("items", [])}
    record(
        "Kannada search works",
        r_kn.status_code == 200
        and site_en_id in kn_ids
        and site_d2_c2_id not in kn_ids,
        f"status={r_kn.status_code}, found={site_en_id in kn_ids}",
    )

    # 4. Pending and rejected temp sites never appear in search
    r_vis = requests.get(
        f"{BASE}/api/sites",
        params={"q": f"Zzqx Test", "per_page": 50},
        timeout=10,
    )
    vis_ids = {item["id"] for item in safe_json(r_vis).get("items", [])}
    record(
        "Pending and rejected temp sites excluded from search",
        r_vis.status_code == 200
        and site_en_id in vis_ids
        and site_pending_id not in vis_ids
        and site_rejected_id not in vis_ids,
        (
            f"status={r_vis.status_code}, pending_in={site_pending_id in vis_ids}, "
            f"rejected_in={site_rejected_id in vis_ids}"
        ),
    )

    # 5. District filter
    r_dist = requests.get(
        f"{BASE}/api/sites",
        params={"district": d1, "per_page": 50},
        timeout=10,
    )
    dist_items = safe_json(r_dist).get("items", [])
    dist_ids = {item["id"] for item in dist_items}
    all_match_d1 = all(item.get("district_id") == d1 for item in dist_items)
    record(
        "District filter returns matching district only",
        r_dist.status_code == 200
        and all_match_d1
        and site_en_id in dist_ids
        and site_d1_c2_id in dist_ids
        and site_d2_c2_id not in dist_ids,
        f"status={r_dist.status_code}, count={len(dist_items)}, all_d1={all_match_d1}",
    )

    # 6. Category filter
    r_cat = requests.get(
        f"{BASE}/api/sites",
        params={"category": c2, "per_page": 50},
        timeout=10,
    )
    cat_items = safe_json(r_cat).get("items", [])
    cat_ids = {item["id"] for item in cat_items}
    all_match_c2 = all(item.get("category_id") == c2 for item in cat_items)
    record(
        "Category filter returns matching category only",
        r_cat.status_code == 200
        and all_match_c2
        and site_d2_c2_id in cat_ids
        and site_d1_c2_id in cat_ids
        and site_en_id not in cat_ids,
        f"status={r_cat.status_code}, count={len(cat_items)}, all_c2={all_match_c2}",
    )

    # 7. q plus filter combined
    r_combo = requests.get(
        f"{BASE}/api/sites",
        params={"q": f"Zzqx Test", "district": d1, "category": c2, "per_page": 50},
        timeout=10,
    )
    combo_ids = {item["id"] for item in safe_json(r_combo).get("items", [])}
    record(
        "q plus district and category filter combined",
        r_combo.status_code == 200
        and site_d1_c2_id in combo_ids
        and site_en_id not in combo_ids
        and site_d2_c2_id not in combo_ids,
        f"status={r_combo.status_code}, matched_ids={sorted(combo_ids)}",
    )

    # 8. q="%" returns only sites containing a literal percent (not everything)
    r_pct = requests.get(
        f"{BASE}/api/sites",
        params={"q": "%", "per_page": 50},
        timeout=10,
    )
    pct_items = safe_json(r_pct).get("items", [])
    pct_ids = {item["id"] for item in pct_items}
    all_have_pct = all(
        "%" in (item.get("name_en") or "")
        or "%" in (item.get("name_kn") or "")
        or "%" in (item.get("short_desc_en") or "")
        or "%" in (item.get("short_desc_kn") or "")
        for item in pct_items
    )
    record(
        "q='%' matches literal percent only",
        r_pct.status_code == 200
        and all_have_pct
        and site_en_id in pct_ids
        and site_d2_c2_id not in pct_ids
        and site_d1_c2_id not in pct_ids,
        f"status={r_pct.status_code}, returned={len(pct_items)}, all_have_pct={all_have_pct}",
    )

    # 9. q with SQL-like payload returns 200 cleanly
    r_sqli = requests.get(
        f"{BASE}/api/sites",
        params={"q": "' OR 1=1 --", "per_page": 50},
        timeout=10,
    )
    sqli_ids = {item["id"] for item in safe_json(r_sqli).get("items", [])}
    record(
        "q with \"' OR 1=1 --\" returns 200 safely",
        r_sqli.status_code == 200 and site_en_id not in sqli_ids,
        f"status={r_sqli.status_code}, total={safe_json(r_sqli).get('total')}",
    )

    # 10. district=abc returns 400
    r_bad_dist = requests.get(
        f"{BASE}/api/sites",
        params={"district": "abc"},
        timeout=10,
    )
    record(
        "district=abc returns 400",
        r_bad_dist.status_code == 400,
        f"status={r_bad_dist.status_code}, body={safe_json(r_bad_dist)}",
    )

    # 11. total and pages are correct
    r_p1 = requests.get(
        f"{BASE}/api/sites",
        params={"q": tag, "page": 1, "per_page": 2},
        timeout=10,
    )
    p1_json = safe_json(r_p1)
    r_p2 = requests.get(
        f"{BASE}/api/sites",
        params={"q": tag, "page": 2, "per_page": 2},
        timeout=10,
    )
    p2_json = safe_json(r_p2)
    expected_total = 3
    expected_pages = math.ceil(expected_total / 2)
    pagination_ok = (
        r_p1.status_code == 200
        and r_p2.status_code == 200
        and p1_json.get("total") == expected_total
        and p1_json.get("pages") == expected_pages
        and len(p1_json.get("items", [])) == 2
        and len(p2_json.get("items", [])) == 1
    )
    record(
        "total and pages are correct",
        pagination_ok,
        (
            f"status=({r_p1.status_code},{r_p2.status_code}), "
            f"total={p1_json.get('total')}, pages={p1_json.get('pages')}, "
            f"lens=({len(p1_json.get('items', []))},{len(p2_json.get('items', []))})"
        ),
    )

    # 12. q over 100 characters returns 200
    r_long_q = requests.get(
        f"{BASE}/api/sites",
        params={"q": "x" * 150},
        timeout=10,
    )
    record(
        "q over 100 characters returns 200",
        r_long_q.status_code == 200,
        f"status={r_long_q.status_code}",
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
