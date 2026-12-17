"""Self-contained verification script for the Culture module.

Uses Flask's test_client against the configured PostgreSQL database,
prints a PASS/FAIL summary before cleanup, and cleans up only rows
created by this run inside a try/finally block.
"""

import io
import os
import sys
import time
import uuid

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from extensions import bcrypt, db
from models.culture import CultureEntry
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import District
from models.user import User

RUN_TAG = uuid.uuid4().hex[:10]
EMAIL_SUFFIX = f"{RUN_TAG}@example.com"


def _make_png_bytes():
    """Create a tiny valid PNG image in memory for photo upload checks."""
    img = Image.new("RGB", (8, 8), color=(122, 31, 43))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def main():
    app = create_app()
    results = []
    created_culture_ids = []
    created_media_ids = []
    created_log_ids = []
    created_user_ids = []
    uploaded_file_paths = []

    def record(name, passed, detail=""):
        results.append((name, bool(passed), detail))

    try:
        with app.app_context():
            district = District.query.order_by(District.id.asc()).first()
            other_district = (
                District.query.filter(District.id != district.id)
                .order_by(District.id.asc())
                .first()
                if district
                else None
            )
            if not district:
                raise RuntimeError("No districts found in database.")

            owner = User(
                name=f"Culture Owner {RUN_TAG}",
                email=f"owner_{EMAIL_SUFFIX}",
                password_hash=bcrypt.generate_password_hash("TestPass123!").decode(
                    "utf-8"
                ),
                role="contributor",
                is_active=True,
            )
            other_user = User(
                name=f"Culture Other {RUN_TAG}",
                email=f"other_{EMAIL_SUFFIX}",
                password_hash=bcrypt.generate_password_hash("TestPass123!").decode(
                    "utf-8"
                ),
                role="contributor",
                is_active=True,
            )
            admin_user = User(
                name=f"Culture Admin {RUN_TAG}",
                email=f"admin_{EMAIL_SUFFIX}",
                password_hash=bcrypt.generate_password_hash("TestPass123!").decode(
                    "utf-8"
                ),
                role="admin",
                is_active=True,
            )
            db.session.add_all([owner, other_user, admin_user])
            db.session.commit()
            created_user_ids.extend([owner.id, other_user.id, admin_user.id])

            client = app.test_client()

            def login(email):
                resp = client.post(
                    "/api/auth/login",
                    json={"email": email, "password": "TestPass123!"},
                )
                return resp.get_json().get("access_token")

            owner_token = login(owner.email)
            other_token = login(other_user.email)
            admin_token = login(admin_user.email)

            owner_headers = {"Authorization": f"Bearer {owner_token}"}
            other_headers = {"Authorization": f"Bearer {other_token}"}
            admin_headers = {"Authorization": f"Bearer {admin_token}"}

            # 1. No token gets 401 on create
            r_unauth = client.post(
                "/api/culture",
                json={
                    "type": "food",
                    "title_en": f"Unauth {RUN_TAG}",
                    "description_en": "Desc",
                    "district_id": district.id,
                    "source": "Karnataka Tourism",
                },
            )
            record("No token gets 401 on create", r_unauth.status_code == 401)

            # 2. Created entry is pending even if client sends 'approved'
            r_create = client.post(
                "/api/culture",
                headers=owner_headers,
                json={
                    "type": "food",
                    "title_en": f"Bisi Bele Bath {RUN_TAG}",
                    "title_kn": "ಬಿಸಿ ಬೇಳೆ ಬಾತ್",
                    "description_en": "Traditional Karnataka rice dish.",
                    "district_id": district.id,
                    "ingredients": "Rice, toor dal, tamarind, spices",
                    "source": "Karnataka Tourism",
                    "status": "approved",
                    "submitted_by": other_user.id,
                },
            )
            created_entry = (r_create.get_json() or {}).get("entry") or {}
            entry_id = created_entry.get("id")
            if entry_id:
                created_culture_ids.append(entry_id)
            record(
                "Created entry is pending even if client sends approved",
                r_create.status_code == 201
                and created_entry.get("status") == "pending"
                and created_entry.get("submitted_by") == owner.id,
            )

            # Upload photo to pending culture entry
            r_photo = client.post(
                f"/api/culture/{entry_id}/photo",
                headers=owner_headers,
                data={"photo": (io.BytesIO(_make_png_bytes()), "dish.png")},
                content_type="multipart/form-data",
            )
            photo_data = (r_photo.get_json() or {}).get("photo") or {}
            photo_id = photo_data.get("id")
            photo_url = photo_data.get("url")
            if photo_id:
                created_media_ids.append(photo_id)
            if photo_data.get("file_path"):
                uploaded_file_paths.append(photo_data["file_path"])

            # 3. Pending entry is hidden from visitors and other users
            r_list_pub = client.get(f"/api/culture?q={RUN_TAG}")
            pub_ids = [item["id"] for item in (r_list_pub.get_json() or {}).get("items", [])]
            r_detail_vis = client.get(f"/api/culture/{entry_id}")
            r_detail_other = client.get(
                f"/api/culture/{entry_id}", headers=other_headers
            )
            record(
                "Pending entry hidden from visitors and other users",
                entry_id not in pub_ids
                and r_detail_vis.status_code == 404
                and r_detail_other.status_code == 404,
            )

            # 4. Visitor and another user cannot fetch photo of pending culture entry
            r_photo_vis = client.get(photo_url) if photo_url else None
            r_photo_other = (
                client.get(photo_url, headers=other_headers) if photo_url else None
            )
            r_photo_owner = (
                client.get(photo_url, headers=owner_headers) if photo_url else None
            )
            record(
                "Visitor and other user cannot fetch pending photo",
                r_photo.status_code == 201
                and r_photo_vis is not None
                and r_photo_vis.status_code == 404
                and r_photo_other is not None
                and r_photo_other.status_code == 404
                and r_photo_owner is not None
                and r_photo_owner.status_code == 200,
            )

            # 5. Path traversal attempt gets 404
            r_trav1 = client.get("/api/uploads/../../etc/passwd")
            r_trav2 = client.get("/api/uploads/culture/../sites/nonexistent.png")
            record(
                "Path traversal attempt gets 404",
                r_trav1.status_code == 404 and r_trav2.status_code == 404,
            )

            # 6. Invalid ?type or ?district never causes 500
            r_bad_type = client.get("/api/culture?type=invalid_type")
            r_bad_dist = client.get("/api/culture?district=abc")
            record(
                "Invalid ?type or ?district does not cause 500",
                r_bad_type.status_code in (200, 400)
                and r_bad_dist.status_code in (200, 400),
            )

            # 7. Owner edit of pending works
            r_edit_pending = client.put(
                f"/api/culture/{entry_id}",
                headers=owner_headers,
                json={
                    "type": "food",
                    "title_en": f"Bisi Bele Bath Updated {RUN_TAG}",
                    "description_en": "Updated description.",
                    "district_id": district.id,
                    "ingredients": "Rice, dal, ghee",
                    "source": "Karnataka Gazetteer",
                },
            )
            record(
                "Owner edit of pending works",
                r_edit_pending.status_code == 200
                and (r_edit_pending.get_json() or {}).get("entry", {}).get("status")
                == "pending",
            )

            # 8. Reject needs a reason
            r_reject_empty = client.post(
                f"/api/admin/culture/{entry_id}/reject",
                headers=admin_headers,
                json={"reason": "   "},
            )
            record(
                "Reject needs a reason",
                r_reject_empty.status_code == 400,
            )

            # Reject with valid reason, then owner edits rejected -> back to pending
            r_reject_ok = client.post(
                f"/api/admin/culture/{entry_id}/reject",
                headers=admin_headers,
                json={"reason": "Needs clearer source citation"},
            )
            rej_log = (r_reject_ok.get_json() or {}).get("moderation_log") or {}
            if rej_log.get("id"):
                created_log_ids.append(rej_log["id"])

            r_reedit = client.put(
                f"/api/culture/{entry_id}",
                headers=owner_headers,
                json={
                    "type": "food",
                    "title_en": f"Bisi Bele Bath Resubmitted {RUN_TAG}",
                    "description_en": "Resubmitted description.",
                    "district_id": district.id,
                    "ingredients": "Rice, dal, spices",
                    "source": "ASI & Karnataka Tourism",
                },
            )
            reedit_entry = (r_reedit.get_json() or {}).get("entry") or {}
            # Check that rejecting worked and resubmitting reset to pending
            record(
                "Reject with reason and owner resubmit resets to pending",
                r_reject_ok.status_code == 200
                and r_reedit.status_code == 200
                and reedit_entry.get("status") == "pending"
                and reedit_entry.get("reject_reason") is None,
            )

            # 9. Approve makes it public
            r_approve = client.post(
                f"/api/admin/culture/{entry_id}/approve",
                headers=admin_headers,
            )
            app_log = (r_approve.get_json() or {}).get("moderation_log") or {}
            if app_log.get("id"):
                created_log_ids.append(app_log["id"])

            r_detail_pub = client.get(f"/api/culture/{entry_id}")
            r_photo_pub = client.get(photo_url) if photo_url else None
            record(
                "Approve makes entry and photo public",
                r_approve.status_code == 200
                and r_detail_pub.status_code == 200
                and (r_photo_pub is not None and r_photo_pub.status_code == 200),
            )

            # 10. Second approve returns 409
            r_approve2 = client.post(
                f"/api/admin/culture/{entry_id}/approve",
                headers=admin_headers,
            )
            record("Second approve returns 409", r_approve2.status_code == 409)

            # 11. Owner gets 403 editing an approved entry
            r_edit_approved = client.put(
                f"/api/culture/{entry_id}",
                headers=owner_headers,
                json={
                    "type": "food",
                    "title_en": f"Blocked Edit {RUN_TAG}",
                    "description_en": "Should be 403",
                    "district_id": district.id,
                    "source": "Karnataka Tourism",
                },
            )
            record(
                "Owner gets 403 editing an approved entry",
                r_edit_approved.status_code == 403,
            )

            # 12. Filters by type and district work
            r_filter_match = client.get(
                f"/api/culture?type=food&district={district.id}&q={RUN_TAG}"
            )
            r_filter_other_type = client.get(
                f"/api/culture?type=dance&district={district.id}&q={RUN_TAG}"
            )
            match_ids = [
                item["id"]
                for item in (r_filter_match.get_json() or {}).get("items", [])
            ]
            other_type_ids = [
                item["id"]
                for item in (r_filter_other_type.get_json() or {}).get("items", [])
            ]
            district_mismatch_ok = True
            if other_district:
                r_filter_other_dist = client.get(
                    f"/api/culture?type=food&district={other_district.id}&q={RUN_TAG}"
                )
                other_dist_ids = [
                    item["id"]
                    for item in (r_filter_other_dist.get_json() or {}).get(
                        "items", []
                    )
                ]
                district_mismatch_ok = entry_id not in other_dist_ids

            record(
                "Filters by type and district work",
                entry_id in match_ids
                and entry_id not in other_type_ids
                and district_mismatch_ok,
            )

            # 13. Admin delete works (with photo)
            r_del = client.delete(
                f"/api/admin/culture/{entry_id}",
                headers=admin_headers,
            )
            r_after_del = client.get(f"/api/culture/{entry_id}")
            media_still_exists = (
                db.session.get(Media, photo_id) is not None if photo_id else False
            )
            record(
                "Admin delete works with photo",
                r_del.status_code == 200
                and r_after_del.status_code == 404
                and not media_still_exists,
            )
    finally:
        # Print PASS/FAIL summary BEFORE cleanup starts
        print("\n=== Culture Module Verification Summary ===")
        passed_count = 0
        for name, passed, detail in results:
            status = "PASS" if passed else "FAIL"
            if passed:
                passed_count += 1
            suffix = f" ({detail})" if detail else ""
            print(f"[{status}] {name}{suffix}")
        print(f"Total: {passed_count}/{len(results)} passed")

        # Cleanup only rows created by this script
        print("\n=== Cleanup ===")
        with app.app_context():
            deleted_logs = 0
            if created_log_ids:
                deleted_logs = ModerationLog.query.filter(
                    ModerationLog.id.in_(created_log_ids)
                ).delete(synchronize_session=False)

            deleted_media = 0
            if created_media_ids:
                deleted_media = Media.query.filter(
                    Media.id.in_(created_media_ids)
                ).delete(synchronize_session=False)

            deleted_culture = 0
            if created_culture_ids:
                deleted_culture = CultureEntry.query.filter(
                    CultureEntry.id.in_(created_culture_ids)
                ).delete(synchronize_session=False)

            deleted_users = 0
            if created_user_ids:
                deleted_users = User.query.filter(
                    User.id.in_(created_user_ids),
                    User.email.endswith(EMAIL_SUFFIX),
                ).delete(synchronize_session=False)

            db.session.commit()

            upload_root = os.path.realpath(app.config["UPLOAD_FOLDER"])
            removed_files = 0
            failed_files = []
            for rel_path in uploaded_file_paths:
                target = os.path.realpath(os.path.join(upload_root, rel_path))
                if target.startswith(upload_root + os.sep) and os.path.isfile(target):
                    removed = False
                    for attempt in range(5):
                        try:
                            os.remove(target)
                            removed = True
                            break
                        except FileNotFoundError:
                            removed = True
                            break
                        except PermissionError:
                            if attempt < 4:
                                time.sleep(0.2)
                        except OSError:
                            break
                    if removed:
                        removed_files += 1
                    else:
                        failed_files.append(rel_path)

            print(
                f"Deleted rows -> culture_entries: {deleted_culture}, "
                f"media: {deleted_media}, moderation_log: {deleted_logs}, "
                f"users: {deleted_users}, files: {removed_files}"
            )
            if failed_files:
                print(
                    f"Unremoved files ({len(failed_files)}): "
                    f"{', '.join(failed_files)}"
                )
            else:
                print("Unremoved files (0): none")

    if any(not passed for _, passed, _ in results):
        sys.exit(1)


if __name__ == "__main__":
    main()
