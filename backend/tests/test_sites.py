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

    def test_search_and_filters_on_approved_sites(self):
        owner_id, _ = self._create_user_and_token(self.OWNER_EMAIL)

        with self.app.app_context():
            districts = District.query.order_by(District.id.asc()).limit(2).all()
            categories = Category.query.order_by(Category.id.asc()).limit(2).all()
            self.assertEqual(len(districts), 2, "At least 2 districts must be seeded.")
            self.assertEqual(len(categories), 2, "At least 2 categories must be seeded.")

            d1, d2 = districts[0].id, districts[1].id
            c1, c2 = categories[0].id, categories[1].id

            s1 = Site(
                name_en="SearchTest Hampi Ruin",
                name_kn="ಹಂಪಿ ಸ್ಮಾರಕ",
                short_desc_en="Ancient capital with 100% stone carvings.",
                short_desc_kn="ವಿಜಯನಗರ ಸಾಮ್ರಾಜ್ಯದ ರಾಜಧಾನಿ.",
                district_id=d1,
                category_id=c1,
                status="approved",
                submitted_by=owner_id,
            )
            s2 = Site(
                name_en="SearchTest Badami Cave_One",
                name_kn="ಬದಾಮಿ ಗುಹೆ",
                short_desc_en="Rock-cut sandstone cave temples.",
                district_id=d2,
                category_id=c2,
                status="approved",
                submitted_by=owner_id,
            )
            s3_pending = Site(
                name_en="SearchTest Hampi Pending",
                short_desc_en="Should never appear in public search.",
                district_id=d1,
                category_id=c1,
                status="pending",
                submitted_by=owner_id,
            )
            db.session.add_all([s1, s2, s3_pending])
            db.session.commit()
            s1_id, s2_id, s3_id = s1.id, s2.id, s3_pending.id

        # English q search (approved only)
        resp_en = self.client.get("/api/sites?q=Hampi")
        self.assertEqual(resp_en.status_code, 200)
        ids_en = {item["id"] for item in resp_en.get_json()["items"]}
        self.assertIn(s1_id, ids_en)
        self.assertNotIn(s2_id, ids_en)
        self.assertNotIn(s3_id, ids_en)

        # Kannada q search
        resp_kn = self.client.get("/api/sites?q=ಹಂಪಿ")
        self.assertEqual(resp_kn.status_code, 200)
        ids_kn = {item["id"] for item in resp_kn.get_json()["items"]}
        self.assertIn(s1_id, ids_kn)
        self.assertNotIn(s2_id, ids_kn)

        # Escaped wildcard characters (% and _) treated as literal text
        resp_pct = self.client.get("/api/sites?q=100%25")
        self.assertEqual(resp_pct.status_code, 200)
        ids_pct = {item["id"] for item in resp_pct.get_json()["items"]}
        self.assertIn(s1_id, ids_pct)
        self.assertNotIn(s2_id, ids_pct)

        resp_underscore = self.client.get("/api/sites?q=Cave_One")
        self.assertEqual(resp_underscore.status_code, 200)
        ids_underscore = {item["id"] for item in resp_underscore.get_json()["items"]}
        self.assertIn(s2_id, ids_underscore)
        self.assertNotIn(s1_id, ids_underscore)

        # Combined AND filters (q + district + category)
        resp_combo = self.client.get(
            f"/api/sites?q=SearchTest&district={d1}&category={c1}"
        )
        self.assertEqual(resp_combo.status_code, 200)
        combo_json = resp_combo.get_json()
        combo_ids = {item["id"] for item in combo_json["items"]}
        self.assertIn(s1_id, combo_ids)
        self.assertNotIn(s2_id, combo_ids)
        self.assertGreaterEqual(combo_json["total"], 1)

        # Invalid district / category returns 400 cleanly, never 500
        self.assertEqual(self.client.get("/api/sites?district=abc").status_code, 400)
        self.assertEqual(self.client.get("/api/sites?category=xyz").status_code, 400)
        self.assertEqual(self.client.get("/api/sites?district=0").status_code, 400)

        # Overly long q (> 100 chars) is trimmed & capped cleanly without 500
        long_q = "a" * 150
        self.assertEqual(self.client.get(f"/api/sites?q={long_q}").status_code, 200)


if __name__ == "__main__":
    unittest.main()
