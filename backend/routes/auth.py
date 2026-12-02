"""Authentication routes: register, login, current user, and admin check."""

import re

from flask import Blueprint, g, jsonify, request
from flask_jwt_extended import create_access_token

from extensions import bcrypt, db
from models.user import User
from utils.auth import login_required, role_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def is_valid_email(email: str) -> bool:
    """Return True when email matches a standard email format."""
    return bool(email and len(email) <= 255 and EMAIL_PATTERN.match(email))


@auth_bp.post("/register")
def register():
    """Register a new contributor account."""
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    errors = {}
    if not name:
        errors["name"] = "Name is required."
    elif len(name) > 150:
        errors["name"] = "Name must be 150 characters or fewer."

    if not is_valid_email(email):
        errors["email"] = "Please enter a valid email address."

    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters long."

    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    existing_user = User.query.filter(
        db.func.lower(User.email) == email
    ).first()
    if existing_user:
        return (
            jsonify(
                {
                    "error": "An account with this email already exists.",
                    "errors": {"email": "This email is already registered."},
                }
            ),
            409,
        )

    password_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    user = User(
        name=name,
        email=email,
        password_hash=password_hash,
        role="contributor",
    )
    db.session.add(user)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Registration successful. Please log in.",
                "user": user.to_dict(),
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    """Authenticate user credentials and return a JWT access token."""
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter(db.func.lower(User.email) == email).first()
    if not user or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    if not user.is_active:
        return jsonify({"error": "This account has been deactivated."}), 403

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role},
    )
    return jsonify({"access_token": access_token, "user": user.to_dict()}), 200


@auth_bp.get("/me")
@login_required
def me():
    """Return the currently authenticated user's profile."""
    return jsonify({"user": g.current_user.to_dict()}), 200


@auth_bp.get("/admin-check")
@role_required("admin")
def admin_check():
    """Verify admin-only route access."""
    return jsonify({"message": "Admin access granted.", "user": g.current_user.to_dict()}), 200
