import io, os, uuid, requests
from PIL import Image

BASE = "http://127.0.0.1:5000"
results = []

def record(name, ok, detail):
    results.append((name, "PASS" if ok else "FAIL", detail))

def safe_json(r):
    try:
        return r.json()
    except Exception:
        return {}

pw = "TestPass123!"
u1_email = f"owner_{uuid.uuid4().hex[:8]}@example.com"
u2_email = f"other_{uuid.uuid4().hex[:8]}@example.com"
requests.post(f"{BASE}/api/auth/register", json={"name": "Owner", "email": u1_email, "password": pw})
requests.post(f"{BASE}/api/auth/register", json={"name": "Other", "email": u2_email, "password": pw})
t1 = requests.post(f"{BASE}/api/auth/login", json={"email": u1_email, "password": pw}).json()["access_token"]
t2 = requests.post(f"{BASE}/api/auth/login", json={"email": u2_email, "password": pw}).json()["access_token"]
h1 = {"Authorization": f"Bearer {t1}"}
h2 = {"Authorization": f"Bearer {t2}"}

dist_id = requests.get(f"{BASE}/api/districts").json()["items"][0]["id"]
cat_id = requests.get(f"{BASE}/api/categories").json()["items"][0]["id"]
site_res = requests.post(f"{BASE}/api/sites", headers=h1, json={
    "name_en": f"Temp Test Site {uuid.uuid4().hex[:6]}",
    "district": dist_id,
    "category": cat_id,
    "description_en": "Temporary site for Task 5 verification."
})
site_id = site_res.json()["site"]["id"]

def make_img(fmt):
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), (122, 31, 43)).save(buf, format=fmt)
    return buf.getvalue()

def upload(headers, name, data, ctype="application/octet-stream"):
    return requests.post(f"{BASE}/api/sites/{site_id}/photos",
                         headers=headers, files={"photos": (name, data, ctype)})

# 1-3: valid uploads, stored name must be random
uploaded = []
for fmt, fname in [("JPEG", "my_original_photo.jpg"), ("PNG", "sample.png"), ("WEBP", "sample.webp")]:
    r = upload(h1, fname, make_img(fmt))
    body = safe_json(r)
    path = body.get("photo", {}).get("file_path", "")
    ok = r.status_code == 201 and fname not in path
    if r.status_code == 201:
        uploaded.append(body["photo"])
    record(f"Upload valid {fmt}", ok, f"status={r.status_code}, path={path}")

# 4: fake image
r = upload(h1, "fake.jpg", b"not an image", "image/jpeg")
record("Fake .txt as .jpg rejected", r.status_code == 400, f"status={r.status_code}, body={r.text[:120]}")

# 5: 6 MB file
r = upload(h1, "big.jpg", b"0" * (6 * 1024 * 1024), "image/jpeg")
record("6 MB file returns 413", r.status_code == 413, f"status={r.status_code}, body={r.text[:120]}")

# 5b: 5.5 MB file
r = upload(h1, "big2.jpg", b"0" * int(5.5 * 1024 * 1024), "image/jpeg")
record("5.5 MB file rejected (400/413)", r.status_code in (400, 413), f"status={r.status_code}, body={r.text[:120]}")

# 6: no token
r = requests.post(f"{BASE}/api/sites/{site_id}/photos",
                  files={"photos": ("a.jpg", make_img("JPEG"), "image/jpeg")})
record("No token returns 401", r.status_code == 401, f"status={r.status_code}")

# 7: other user
r = upload(h2, "a.jpg", make_img("JPEG"), "image/jpeg")
record("Other user returns 403", r.status_code == 403, f"status={r.status_code}")

# 8: fill to 5, then the 6th must fail
for i in range(2):
    res = upload(h1, f"p{i}.jpg", make_img("JPEG"), "image/jpeg")
    if res.status_code == 201:
        uploaded.append(safe_json(res)["photo"])
r6 = upload(h1, "p6.jpg", make_img("JPEG"), "image/jpeg")
record("Total 5 photos stored", len(uploaded) == 5, f"stored={len(uploaded)}")
record("6th photo returns 400", r6.status_code == 400, f"status={r6.status_code}, body={r6.text[:120]}")

# 9: pending photo visibility
photo_url = uploaded[0]["url"]
pub_r = requests.get(f"{BASE}{photo_url}")
own_r = requests.get(f"{BASE}{photo_url}", headers=h1)
record("Pending photo 404 public / 200 owner",
       pub_r.status_code == 404 and own_r.status_code == 200,
       f"public={pub_r.status_code}, owner={own_r.status_code}")

# 10: delete removes row AND file
del_id = uploaded[0]["id"]
del_path = os.path.join("uploads", uploaded[0]["file_path"])
existed_before = os.path.exists(del_path)
dr = requests.delete(f"{BASE}/api/sites/{site_id}/photos/{del_id}", headers=h1)
gone_after = not os.path.exists(del_path)
record("Delete removes row and file",
       dr.status_code == 200 and existed_before and gone_after,
       f"status={dr.status_code}, existed_before={existed_before}, gone_after={gone_after}")

# cleanup
for p in uploaded[1:]:
    requests.delete(f"{BASE}/api/sites/{site_id}/photos/{p['id']}", headers=h1)

print("\n| Test | Result | Details |")
print("|---|---|---|")
for name, status, detail in results:
    print(f"| {name} | {status} | {detail} |")