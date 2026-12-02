"""Integration tests for authentication and role-based access control."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from extensions import bcrypt, db
from models.user import User


class AuthIntegrationTests(unittest.TestCase):
    """Test register, login, /me, and admin role blocking against PostgreSQL."""

    TEST_CONTRIBUTOR_EMAIL = "test_contributor_auth@example.com"
    TEST_ADMIN_EMAIL = "test_admin_auth@example.com"

    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config["TESTING"] = True
        cls.client = cls.app.test_client()

    def setUp(self):
        self._cleanup_test_users()

    def tearDown(self):
        self._cleanup_test_users()

    def _cleanup_test_users(self):
        with self.app.app_context():
            User.query.filter(
                User.email.in_([self.TEST_CONTRIBUTOR_EMAIL, self.TEST_ADMIN_EMAIL])
            ).delete(synchronize_session=False)
            db.session.commit()

    def test_register_validation_and_duplicate_email(self):
        # Invalid email and short password
        bad_resp = self.client.post(
            "/api/auth/register",
            json={"name": "", "email": "not-an-email", "password": "short"},
        )
        self.assertEqual(bad_resp.status_code, 400)
        errors = bad_resp.get_json()["errors"]
        self.assertIn("name", errors)
        self.assertIn("email", errors)
        self.assertIn("password", errors)

        # Valid registration
        ok_resp = self.client.post(
            "/api/auth/register",
            json={
                "name": "Test Contributor",
                "email": self.TEST_CONTRIBUTOR_EMAIL,
                "password": "password123",
            },
        )
        self.assertEqual(ok_resp.status_code, 201)
        user_data = ok_resp.get_json()["user"]
        self.assertEqual(user_data["role"], "contributor")
        self.assertNotIn("password_hash", user_data)

        # Duplicate email rejected
        dup_resp = self.client.post(
            "/api/auth/register",
            json={
                "name": "Duplicate User",
                "email": self.TEST_CONTRIBUTOR_EMAIL.upper(),
                "password": "password123",
            },
        )
        self.assertEqual(dup_resp.status_code, 409)

    def test_login_me_and_admin_block(self):
        # Register contributor
        self.client.post(
            "/api/auth/register",
            json={
                "name": "Test Contributor",
                "email": self.TEST_CONTRIBUTOR_EMAIL,
                "password": "password123",
            },
        )

        # Wrong password rejected
        bad_login = self.client.post(
            "/api/auth/login",
            json={"email": self.TEST_CONTRIBUTOR_EMAIL, "password": "wrongpass"},
        )
        self.assertEqual(bad_login.status_code, 401)

        # Valid login returns JWT
        login_resp = self.client.post(
            "/api/auth/login",
            json={"email": self.TEST_CONTRIBUTOR_EMAIL, "password": "password123"},
        )
        self.assertEqual(login_resp.status_code, 200)
        token = login_resp.get_json()["access_token"]
        self.assertTrue(token)

        # /api/auth/me succeeds with token
        me_resp = self.client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(me_resp.status_code, 200)
        self.assertEqual(me_resp.get_json()["user"]["role"], "contributor")

        # Contributor is blocked from admin route (403)
        admin_block = self.client.get(
            "/api/auth/admin-check",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(admin_block.status_code, 403)

        # Unauthenticated request is blocked (401)
        unauth_resp = self.client.get("/api/auth/admin-check")
        self.assertEqual(unauth_resp.status_code, 401)

        # Create admin user and verify admin route succeeds (200)
        with self.app.app_context():
            admin_user = User(
                name="Test Admin",
                email=self.TEST_ADMIN_EMAIL,
                password_hash=bcrypt.generate_password_hash("adminpass123").decode(
                    "utf-8"
                ),
                role="admin",
                is_active=True,
            )
            db.session.add(admin_user)
            db.session.commit()

        admin_login = self.client.post(
            "/api/auth/login",
            json={"email": self.TEST_ADMIN_EMAIL, "password": "adminpass123"},
        )
        self.assertEqual(admin_login.status_code, 200)
        admin_token = admin_login.get_json()["access_token"]

        admin_ok = self.client.get(
            "/api/auth/admin-check",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(admin_ok.status_code, 200)


if __name__ == "__main__":
    unittest.main()
