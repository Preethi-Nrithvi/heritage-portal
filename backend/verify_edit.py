"""Verification script for edit-a-site-with-reapproval workflow.

Run from backend/:
    python verify_edit.py
"""

import sys
import uuid
from pathlib import Path

from flask_jwt_extended import create_access_token
from sqlalchemy import or_

from app import create_app
from extensions import bcrypt, db
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import Category, District, Site
from models.site_revision import SiteRevision
from models.user import User


def main():
    app = create_app()
    results = []

    def record(name, passed, detail=""):
        status = "PASS" if passed else "FAIL"
        suffix = f" ({detail})" if detail else ""
        print(f"[{status}] {name}{suffix}")
        results.append((name, passed))

    created_site_ids = []
    created_user_ids = []
    created_revision_ids = []
    created_log_ids = []

    with app.app_context():
        client = app.test_client()

        district = (
            District.query.filter(District.name_en != "Karnataka (Statewide)")
            .order_by(District.id.asc())
            .first()
        )
        category = (
            Category.query.filter_by(module="heritage")
            .order_by(Category.id.asc())
            .first()
        )
        if not district or not category:
            print("[FAIL] Setup: Missing seeded district or heritage category.")
            sys.exit(1)

        tag = uuid.uuid4().hex[:8]
        pw_hash = bcrypt.generate_password_hash("VerifyPass123!").decode("utf-8")

        owner = User(
            name=f"Owner {tag}",
            email=f"owner_{tag}@example.com",
            password_hash=pw_hash,
            role="contributor",
        )
        stranger = User(
            name=f"Stranger {tag}",
            email=f"stranger_{tag}@example.com",
            password_hash=pw_hash,
            role="contributor",
        )
        admin = User(
            name=f"Admin {tag}",
            email=f"admin_{tag}@example.com",
            password_hash=pw_hash,
            role="admin",
        )
        db.session.add_all([owner, stranger, admin])
        db.session.commit()
        created_user_ids.extend([owner.id, stranger.id, admin.id])

        owner_headers = {
            "Authorization": f"Bearer {create_access_token(identity=str(owner.id))}"
        }
        stranger_headers = {
            "Authorization": f"Bearer {create_access_token(identity=str(stranger.id))}"
        }
        admin_headers = {
            "Authorization": f"Bearer {create_access_token(identity=str(admin.id))}"
        }

        try:
            # 1. Create a pending site as owner
            res = client.post(
                "/api/sites",
                json={
                    "name_en": f"Verify Site {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Initial pending description.",
                },
                headers=owner_headers,
            )
            site_id = res.get_json()["site"]["id"]
            created_site_ids.append(site_id)

            # Check 1: Stranger gets 403
            res_stranger = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": "Hacked Name",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Should fail.",
                },
                headers=stranger_headers,
            )
            record(
                "Stranger gets 403 on edit",
                res_stranger.status_code == 403,
                f"status={res_stranger.status_code}",
            )

            # Check 2: Owner edit of pending site updates directly + ignores status/owner
            res_pending_edit = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Verify Site Updated {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Updated pending description.",
                    "status": "approved",
                    "submitted_by": stranger.id,
                    "owner": stranger.id,
                },
                headers=owner_headers,
            )
            body_pending = res_pending_edit.get_json() or {}
            site_after_pending = body_pending.get("site", {})
            record(
                "Owner edit of pending site updates directly",
                res_pending_edit.status_code == 200
                and site_after_pending.get("name_en") == f"Verify Site Updated {tag}"
                and site_after_pending.get("status") == "pending",
                f"status={res_pending_edit.status_code}",
            )
            record(
                "Client-sent status and owner fields ignored",
                site_after_pending.get("status") == "pending"
                and site_after_pending.get("submitted_by") == owner.id,
                f"site.status={site_after_pending.get('status')}, submitted_by={site_after_pending.get('submitted_by')}",
            )

            # Check 3: Rejected site edited by owner becomes pending and clears reject_reason
            res_site_reject = client.post(
                f"/api/admin/sites/{site_id}/reject",
                json={"reason": "Needs clearer description."},
                headers=admin_headers,
            )
            site_reject_log_id = (
                (res_site_reject.get_json() or {}).get("moderation_log", {}).get("id")
            )
            if site_reject_log_id:
                created_log_ids.append(site_reject_log_id)
            res_resubmit = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Verify Site Resubmitted {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Clarified description.",
                },
                headers=owner_headers,
            )
            body_resubmit = res_resubmit.get_json() or {}
            site_resubmitted = body_resubmit.get("site", {})
            record(
                "Owner edit of rejected site resets to pending and clears reason",
                res_resubmit.status_code == 200
                and site_resubmitted.get("status") == "pending"
                and site_resubmitted.get("reject_reason") is None,
            )

            # Approve site so it is live
            res_site_approve = client.post(
                f"/api/admin/sites/{site_id}/approve",
                headers=admin_headers,
            )
            site_approve_log_id = (
                (res_site_approve.get_json() or {}).get("moderation_log", {}).get("id")
            )
            if site_approve_log_id:
                created_log_ids.append(site_approve_log_id)

            # Check 4: Owner edit of approved site leaves live site unchanged until approval
            res_rev1 = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Proposed Name 1 {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Proposed description 1.",
                    "status": "approved",
                    "submitted_by": stranger.id,
                },
                headers=owner_headers,
            )
            rev1_id = (res_rev1.get_json() or {}).get("revision", {}).get("id")
            if rev1_id:
                created_revision_ids.append(rev1_id)

            # Second edit replaces the pending revision
            res_rev2 = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Proposed Name 2 {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Proposed description 2.",
                },
                headers=owner_headers,
            )
            rev2_id = (res_rev2.get_json() or {}).get("revision", {}).get("id")
            if rev2_id and rev2_id not in created_revision_ids:
                created_revision_ids.append(rev2_id)

            pending_rev_count = SiteRevision.query.filter_by(
                site_id=site_id, status="pending"
            ).count()

            res_public = client.get(f"/api/sites/{site_id}")
            public_site = (res_public.get_json() or {}).get("site", {})
            res_other_user = client.get(
                f"/api/sites/{site_id}", headers=stranger_headers
            )
            other_site = (res_other_user.get_json() or {}).get("site", {})

            record(
                "Owner edit of approved site leaves live site unchanged",
                res_rev2.status_code == 200
                and pending_rev_count == 1
                and public_site.get("name_en") == f"Verify Site Resubmitted {tag}",
                f"pending_revs={pending_rev_count}, live_name={public_site.get('name_en')}",
            )
            record(
                "Visitor and another contributor cannot see pending revision",
                "latest_revision" not in public_site
                and "latest_revision" not in other_site,
            )

            # Check 5: Admin reject requires a reason and keeps old version
            res_reject_empty = client.post(
                f"/api/admin/revisions/{rev2_id}/reject",
                json={"reason": "   "},
                headers=admin_headers,
            )
            res_reject_ok = client.post(
                f"/api/admin/revisions/{rev2_id}/reject",
                json={"reason": "Please verify historical date."},
                headers=admin_headers,
            )
            if (res_reject_ok.get_json() or {}).get("moderation_log", {}).get("id"):
                created_log_ids.append(
                    res_reject_ok.get_json()["moderation_log"]["id"]
                )
            live_after_reject = (
                client.get(f"/api/sites/{site_id}").get_json() or {}
            ).get("site", {})
            record(
                "Reject requires a reason and keeps old live version",
                res_reject_empty.status_code == 400
                and res_reject_ok.status_code == 200
                and live_after_reject.get("name_en") == f"Verify Site Resubmitted {tag}",
            )

            # Submit a new revision and approve it
            res_rev3 = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Approved Final Name {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Approved final description.",
                },
                headers=owner_headers,
            )
            rev3_id = (res_rev3.get_json() or {}).get("revision", {}).get("id")
            if rev3_id and rev3_id not in created_revision_ids:
                created_revision_ids.append(rev3_id)

            res_approve = client.post(
                f"/api/admin/revisions/{rev3_id}/approve",
                headers=admin_headers,
            )
            if (res_approve.get_json() or {}).get("moderation_log", {}).get("id"):
                created_log_ids.append(
                    res_approve.get_json()["moderation_log"]["id"]
                )
            live_after_approve = (
                client.get(f"/api/sites/{site_id}").get_json() or {}
            ).get("site", {})
            record(
                "Admin approve applies revision to live site",
                res_approve.status_code == 200
                and live_after_approve.get("name_en") == f"Approved Final Name {tag}",
            )

            # Check 6: Second approve returns 409
            res_second_approve = client.post(
                f"/api/admin/revisions/{rev3_id}/approve",
                headers=admin_headers,
            )
            record(
                "Second approve returns 409",
                res_second_approve.status_code == 409,
                f"status={res_second_approve.status_code}",
            )

            # Check 7: Admin delete of a site that has a pending revision succeeds
            res_rev4 = client.put(
                f"/api/sites/{site_id}",
                json={
                    "name_en": f"Pending Before Delete {tag}",
                    "district_id": district.id,
                    "category_id": category.id,
                    "description_en": "Pending before delete.",
                },
                headers=owner_headers,
            )
            rev4_id = (res_rev4.get_json() or {}).get("revision", {}).get("id")
            if rev4_id and rev4_id not in created_revision_ids:
                created_revision_ids.append(rev4_id)

            res_delete = client.delete(
                f"/api/admin/sites/{site_id}",
                headers=admin_headers,
            )
            record(
                "Admin delete of site with pending revision succeeds",
                res_delete.status_code == 200,
                f"status={res_delete.status_code}",
            )

        finally:
            passed_count = sum(1 for _, ok in results if ok)
            total_count = len(results)
            print(f"\nSummary: {passed_count}/{total_count} checks passed.")

            try:
                db.session.rollback()

                log_filters = []
                if created_log_ids:
                    log_filters.append(ModerationLog.id.in_(created_log_ids))
                if created_user_ids:
                    log_filters.append(ModerationLog.moderator_id.in_(created_user_ids))
                if created_site_ids:
                    log_filters.append(
                        (ModerationLog.item_type == "site")
                        & ModerationLog.item_id.in_(created_site_ids)
                    )
                if created_revision_ids:
                    log_filters.append(
                        (ModerationLog.item_type == "site_revision")
                        & ModerationLog.item_id.in_(created_revision_ids)
                    )
                deleted_logs = (
                    ModerationLog.query.filter(or_(*log_filters)).delete(
                        synchronize_session=False
                    )
                    if log_filters
                    else 0
                )
                print(f"Cleanup: deleted {deleted_logs} moderation_log row(s)")

                rev_filters = []
                if created_revision_ids:
                    rev_filters.append(SiteRevision.id.in_(created_revision_ids))
                if created_site_ids:
                    rev_filters.append(SiteRevision.site_id.in_(created_site_ids))
                deleted_revisions = (
                    SiteRevision.query.filter(or_(*rev_filters)).delete(
                        synchronize_session=False
                    )
                    if rev_filters
                    else 0
                )
                print(f"Cleanup: deleted {deleted_revisions} site_revisions row(s)")

                media_filters = []
                if created_site_ids:
                    media_filters.append(
                        (Media.parent_type == "site")
                        & Media.parent_id.in_(created_site_ids)
                    )
                if created_user_ids:
                    media_filters.append(Media.uploaded_by.in_(created_user_ids))
                if media_filters:
                    upload_root = Path(app.config["UPLOAD_FOLDER"]).resolve()
                    media_rows = Media.query.filter(or_(*media_filters)).all()
                    for media in media_rows:
                        if not media.file_path:
                            continue
                        candidate = (upload_root / media.file_path).resolve()
                        if (
                            candidate.is_relative_to(upload_root)
                            and candidate != upload_root
                            and candidate.is_file()
                        ):
                            candidate.unlink()
                    deleted_media = Media.query.filter(or_(*media_filters)).delete(
                        synchronize_session=False
                    )
                else:
                    deleted_media = 0
                print(f"Cleanup: deleted {deleted_media} media row(s)")

                deleted_sites = (
                    Site.query.filter(Site.id.in_(created_site_ids)).delete(
                        synchronize_session=False
                    )
                    if created_site_ids
                    else 0
                )
                print(f"Cleanup: deleted {deleted_sites} sites row(s)")

                deleted_users = (
                    User.query.filter(
                        User.id.in_(created_user_ids),
                        User.email.endswith(f"{tag}@example.com"),
                    ).delete(synchronize_session=False)
                    if created_user_ids
                    else 0
                )
                print(f"Cleanup: deleted {deleted_users} users row(s)")

                db.session.commit()
            except Exception as cleanup_err:
                db.session.rollback()
                print(f"Cleanup error: {cleanup_err}")

    if passed_count != total_count:
        sys.exit(1)


if __name__ == "__main__":
    main()
