"""Integration tests for admin approval queue and moderation logging."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from extensions import bcrypt, db
from models.moderation_log import ModerationLog
from models.site import Category, District, Site
from models.user import User


class AdminSiteModerationTests(unittest.TestCase):
    """Test admin site queue listing, approval, rejection, and role checks."""

    CONTRIBUTOR_EMAIL = "test_admin_queue_contributor@example.com"
    ADMIN_EMAIL = "test_admin_queue_admin@example.com"

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config["TESTING"] = True
        cls.client = cls.app.test_client()

    def setUp(self):
        self._cleanup()

    def tearDown(self):
        self._cleanup()

    def _cleanup(self):
        with self.app.app_context():
            user_ids = [
                u.id
                for u in User.query.filter(
                    User.email.in_([self.CONTRIBUTOR_EMAIL, self.ADMIN_EMAIL])
                ).all()
            ]
            if user_ids:
                site_ids = [
                    s.id
                    for s in Site.query.filter(Site.submitted_by.in_(user_ids)).all()
                ]
                if site_ids:
                    ModerationLog.query.filter(
                        ModerationLog.item_type == "site",
                        ModerationLog.item_id.in_(site_ids),
                    ).delete(synchronize_session=False)
                    Site.query.filter(Site.id.in_(site_ids)).delete(
                        synchronize_session=False
                    )
                ModerationLog.query.filter(
                    ModerationLog.moderator_id.in_(user_ids)
                ).delete(synchronize_session=False)
                User.query.filter(User.id.in_(user_ids)).delete(
                    synchronize_session=False
                )
                db.session.commit()

    def _create_user_and_token(self, email, name="Tester", role="contributor"):
        with self.app.app_context():
            user = User(
                name=name,
                email=email,
                password_hash=bcrypt.generate_password_hash("password123").decode(
                    "utf-8"
                ),
                role=role,
            )
            db.session.add(user)
            db.session.commit()
            user_id = user.id

        resp = self.client.post(
            "/api/auth/login",
            json={"email": email, "password": "password123"},
        )
        return user_id, resp.get_json()["access_token"]

    def _create_pending_site(self, contributor_token, name_en="Test Stepwell"):
        with self.app.app_context():
            district = District.query.order_by(District.id.asc()).first()
            category = Category.query.order_by(Category.id.asc()).first()
            self.assertIsNotNone(district)
            self.assertIsNotNone(category)
            district_id, category_id = district.id, category.id

        resp = self.client.post(
            "/api/sites",
            headers={"Authorization": f"Bearer {contributor_token}"},
            json={
                "name_en": name_en,
                "short_desc_en": "Historic stepwell submitted for moderation.",
                "district_id": district_id,
                "category_id": category_id,
            },
        )
        self.assertEqual(resp.status_code, 201)
        return resp.get_json()["site"]["id"]

    def test_admin_routes_require_admin_role(self):
        _, contributor_token = self._create_user_and_token(
            self.CONTRIBUTOR_EMAIL, name="Contrib", role="contributor"
        )

        self.assertEqual(self.client.get("/api/admin/sites").status_code, 401)
        resp = self.client.get(
            "/api/admin/sites",
            headers={"Authorization": f"Bearer {contributor_token}"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_approve_site_updates_status_and_logs_moderation(self):
        _, contributor_token = self._create_user_and_token(
            self.CONTRIBUTOR_EMAIL, name="Asha Rao", role="contributor"
        )
        admin_id, admin_token = self._create_user_and_token(
            self.ADMIN_EMAIL, name="Admin User", role="admin"
        )
        site_id = self._create_pending_site(contributor_token, "Lakkundi Stepwell")

        queue_resp = self.client.get(
            "/api/admin/sites",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(queue_resp.status_code, 200)
        queue_data = queue_resp.get_json()
        matching = [item for item in queue_data["items"] if item["id"] == site_id]
        self.assertEqual(len(matching), 1)
        self.assertEqual(matching[0]["submitter_name"], "Asha Rao")
        self.assertIn("photos", matching[0])
        self.assertIn("created_at", matching[0])

        approve_resp = self.client.post(
            f"/api/admin/sites/{site_id}/approve",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(approve_resp.status_code, 200)
        self.assertEqual(approve_resp.get_json()["site"]["status"], "approved")

        # Cannot approve an already approved site
        conflict_resp = self.client.post(
            f"/api/admin/sites/{site_id}/approve",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(conflict_resp.status_code, 409)

        with self.app.app_context():
            log_row = ModerationLog.query.filter_by(
                item_type="site", item_id=site_id
            ).first()
            self.assertIsNotNone(log_row)
            self.assertEqual(log_row.action, "approved")
            self.assertEqual(log_row.moderator_id, admin_id)

    def test_reject_site_requires_reason_and_exposes_to_contributor(self):
        _, contributor_token = self._create_user_and_token(
            self.CONTRIBUTOR_EMAIL, name="Kiran", role="contributor"
        )
        admin_id, admin_token = self._create_user_and_token(
            self.ADMIN_EMAIL, name="Admin User", role="admin"
        )
        site_id = self._create_pending_site(contributor_token, "Draft Monument")

        bad_empty = self.client.post(
            f"/api/admin/sites/{site_id}/reject",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"reason": "   "},
        )
        self.assertEqual(bad_empty.status_code, 400)

        bad_long = self.client.post(
            f"/api/admin/sites/{site_id}/reject",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"reason": "x" * 501},
        )
        self.assertEqual(bad_long.status_code, 400)

        reason = "Please add the exact district location and a historical source."
        reject_resp = self.client.post(
            f"/api/admin/sites/{site_id}/reject",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"reason": reason},
        )
        self.assertEqual(reject_resp.status_code, 200)
        self.assertEqual(reject_resp.get_json()["site"]["status"], "rejected")
        self.assertEqual(reject_resp.get_json()["site"]["reject_reason"], reason)

        # Cannot reject an already rejected site
        conflict_resp = self.client.post(
            f"/api/admin/sites/{site_id}/reject",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"reason": "Another reason"},
        )
        self.assertEqual(conflict_resp.status_code, 409)

        # Contributor sees the rejection reason on My Submissions
        mine_resp = self.client.get(
            "/api/sites/mine",
            headers={"Authorization": f"Bearer {contributor_token}"},
        )
        self.assertEqual(mine_resp.status_code, 200)
        my_sites = [s for s in mine_resp.get_json()["items"] if s["id"] == site_id]
        self.assertEqual(len(my_sites), 1)
        self.assertEqual(my_sites[0]["reject_reason"], reason)

        with self.app.app_context():
            log_row = ModerationLog.query.filter_by(
                item_type="site", item_id=site_id
            ).first()
            self.assertIsNotNone(log_row)
            self.assertEqual(log_row.action, "rejected")
            self.assertEqual(log_row.reason, reason)
            self.assertEqual(log_row.moderator_id, admin_id)


if __name__ == "__main__":
    unittest.main()
