"""Health check blueprint."""

from flask import Blueprint, jsonify

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/health")
def health_check():
    """Return API health status without requiring a database connection."""
    return jsonify(
        {
            "status": "ok",
            "service": "Karnataka Heritage Portal API",
        }
    ), 200
