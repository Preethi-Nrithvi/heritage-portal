"""Authentication and role-based access control decorators."""

from functools import wraps

from flask import g, jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from extensions import db
from models.user import User


def _load_active_user():
    """Verify JWT and return the active User, or an error response tuple."""
    verify_jwt_in_request()
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None, (jsonify({"error": "Invalid authentication token."}), 401)

    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None, (jsonify({"error": "Account not found or inactive."}), 401)

    g.current_user = user
    return user, None


def login_required(fn):
    """Require a valid JWT for an active user."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        _, error_response = _load_active_user()
        if error_response is not None:
            return error_response
        return fn(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles):
    """Require an active authenticated user whose role is in allowed_roles."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user, error_response = _load_active_user()
            if error_response is not None:
                return error_response

            if user.role not in allowed_roles:
                return (
                    jsonify(
                        {
                            "error": "Access denied. You do not have permission for this action."
                        }
                    ),
                    403,
                )

            return fn(*args, **kwargs)

        return wrapper

    return decorator
