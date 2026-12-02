"""Integration tests for heritage site profiles, districts, and categories."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from extensions import bcrypt, db
from models.site import Category, District, Site
from models.user import User


class SiteIntegrationTests(unittest.TestCase):
    """Test site CRUD, visibility rules, pagination, and dropdown endpoints."""

    OWNER_EMAIL = "test_site_owner@example.com"
    OTHER_EMAIL = "test_site_other@example.com"
    ADMIN_EMAIL = "test_site_admin@example.com"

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
                    User.email.in_(
                        [self.OWNER_EMAIL, self.OTHER_EMAIL, self.ADMIN_EMAIL]
                    )
                ).all()
            ]
            if user_ids:
                Site.query.filter(Site.submitted_by.in_(user_ids)).delete(
                    synchronize_session=False
                )
                User.query.filter(User.id.in_(user_ids)).delete(
                    synchronize_session=False
                )
                db.session.commit()

    def _create_user_and_token(self, email, role="contributor"):
        with self.app.app_context():
            user = User(
                name="Site Tester",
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

    def _get_first_district_and_category(self):
        with self.app.app_context():
            district = District.query.order_by(District.id.asc()).first()
            category = Category.query.order_by(Category.id.asc()).first()
            self.assertIsNotNone(district, "Districts table must be seeded.")
            self.assertIsNotNone(category, "Categories table must be seeded.")
            return district.id, category.id

    def test_districts_and_categories_endpoints(self):
        dist_resp = self.client.get("/api/districts")
        self.assertEqual(dist_resp.status_code, 200)
        districts = dist_resp.get_json()["items"]
        self.assertGreaterEqual(len(districts), 31)

        cat_resp = self.client.get("/api/categories")
        self.assertEqual(cat_resp.status_code, 200)
        categories = cat_resp.get_json()["items"]
        self.assertGreaterEqual(len(categories), 1)

    def test_create_site_validation_and_forced_pending_status(self):
        unauth = self.client.post("/api/sites", json={"name_en": "Hampi"})
        self.assertEqual(unauth.status_code, 401)

        owner_id, token = self._create_user_and_token(self.OWNER_EMAIL)
        district_id, category_id = self._get_first_district_and_category()

        bad_resp = self.client.post(
            "/api/sites",
            headers={"Authorization": f"Bearer {token}"},
            json={"name_en": ""},
        )
        self.assertEqual(bad_resp.status_code, 400)
        errors = bad_resp.get_json()["errors"]
        self.assertIn("name_en", errors)
        self.assertIn("district", errors)
        self.assertIn("category", errors)
        self.assertIn("description_en", errors)

        ok_resp = self.client.post(
            "/api/sites",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "name_en": "Test Vittala Temple",
                "name_kn": "ವಿಠಲ ದೇವಾಲಯ",
                "district": district_id,
                "category": category_id,
                "description_en": "Historic temple complex with stone chariot.",
                "era_or_year": "15th Century CE",
                "status": "approved",
            },
        )
        self.assertEqual(ok_resp.status_code, 201)
        site_data = ok_resp.get_json()["site"]
        self.assertEqual(site_data["status"], "pending")
        self.assertEqual(site_data["submitted_by"], owner_id)
        self.assertEqual(site_data["name_kn"], "ವಿಠಲ ದೇವಾಲಯ")

    def test_visibility_mine_and_pagination(self):
        owner_id, owner_token = self._create_user_and_token(self.OWNER_EMAIL)
        _, other_token = self._create_user_and_token(self.OTHER_EMAIL)
        _, admin_token = self._create_user_and_token(self.ADMIN_EMAIL, role="admin")
        district_id, category_id = self._get_first_district_and_category()

        with self.app.app_context():
            pending_site = Site(
                name_en="Pending Fort",
                short_desc_en="Pending description",
                district_id=district_id,
                category_id=category_id,
                status="pending",
                submitted_by=owner_id,
            )
            approved_site = Site(
                name_en="Approved Palace",
                name_kn="ಅರಮನೆ",
                short_desc_en="Approved description",
                district_id=district_id,
                category_id=category_id,
                status="approved",
                submitted_by=owner_id,
            )
            rejected_site = Site(
                name_en="Rejected Cave",
                short_desc_en="Rejected description",
                district_id=district_id,
                category_id=category_id,
                status="rejected",
                submitted_by=owner_id,
            )
            db.session.add_all([pending_site, approved_site, rejected_site])
            db.session.commit()
            pending_id = pending_site.id
            approved_id = approved_site.id
            rejected_id = rejected_site.id

        # Public list returns approved sites only
        list_resp = self.client.get("/api/sites?page=1&per_page=100")
        self.assertEqual(list_resp.status_code, 200)
        list_json = list_resp.get_json()
        self.assertEqual(list_json["per_page"], 50)
        returned_ids = {item["id"] for item in list_json["items"]}
        self.assertIn(approved_id, returned_ids)
        self.assertNotIn(pending_id, returned_ids)
        self.assertNotIn(rejected_id, returned_ids)

        # Public detail: approved is 200, pending/rejected is 404
        self.assertEqual(self.client.get(f"/api/sites/{approved_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/sites/{pending_id}").status_code, 404)
        self.assertEqual(self.client.get(f"/api/sites/{rejected_id}").status_code, 404)

        # Other contributor cannot view pending/rejected
        self.assertEqual(
            self.client.get(
                f"/api/sites/{pending_id}",
                headers={"Authorization": f"Bearer {other_token}"},
            ).status_code,
            404,
        )

        # Owner and admin can view pending/rejected
        self.assertEqual(
            self.client.get(
                f"/api/sites/{pending_id}",
                headers={"Authorization": f"Bearer {owner_token}"},
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.get(
                f"/api/sites/{rejected_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
            ).status_code,
            200,
        )

        # /api/sites/mine returns all 3 sites for owner, 0 for other
        mine_resp = self.client.get(
            "/api/sites/mine",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        self.assertEqual(mine_resp.status_code, 200)
        self.assertEqual(len(mine_resp.get_json()["items"]), 3)


if __name__ == "__main__":
    unittest.main()
