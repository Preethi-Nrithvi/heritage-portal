"""Admin moderation routes for reviewing heritage site submissions."""

import math

from flask import Blueprint, g, jsonify, request

from extensions import db
from models.event import Event
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import VALID_SITE_STATUSES, Site
from routes.sites import (
    _clean_optional_text,
    _fetch_site_photos_map,
    _parse_positive_int,
    _remove_upload_file,
    _serialize_site_with_photos,
)
from utils.auth import role_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

MAX_ADMIN_PER_PAGE = 50
MAX_REJECT_REASON_LENGTH = 500


@admin_bp.get("/sites")
@role_required("admin")
def list_admin_sites():
    """Return paginated heritage sites filtered by moderation status."""
    status = (_clean_optional_text(request.args.get("status")) or "pending").lower()
    if status not in VALID_SITE_STATUSES:
        return (
            jsonify(
                {
                    "error": (
                        "Invalid status. Allowed values are pending, approved, "
                        "and rejected."
                    )
                }
            ),
            400,
        )

    page = _parse_positive_int(request.args.get("page"), 1)
    per_page = min(_parse_positive_int(request.args.get("per_page"), 10), MAX_ADMIN_PER_PAGE)

    base_query = Site.query.filter(Site.status == status).order_by(
        Site.created_at.desc(),
        Site.id.desc(),
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = base_query.offset((page - 1) * per_page).limit(per_page).all()

    photos_map = _fetch_site_photos_map(
        [site.id for site in items], exclude_rejected=False
    )

    return (
        jsonify(
            {
                "items": [
                    _serialize_site_with_photos(
                        site, photos_map.get(site.id, []), list_card=False
                    )
                    for site in items
                ],
                "status": status,
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@admin_bp.post("/sites/<int:site_id>/approve")
@role_required("admin")
def approve_site(site_id):
    """Approve a pending heritage site and record the action in moderation_log."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if site.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending sites can be approved. This site is "
                        f"currently {site.status}."
                    )
                }
            ),
            409,
        )

    try:
        site.status = "approved"
        site.reviewed_by = g.current_user.id
        site.reject_reason = None
        log_entry = ModerationLog(
            item_type="site",
            item_id=site.id,
            action="approved",
            reason=None,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    photos_map = _fetch_site_photos_map([site.id], exclude_rejected=False)
    return (
        jsonify(
            {
                "message": "Heritage site approved.",
                "site": _serialize_site_with_photos(
                    site, photos_map.get(site.id, []), list_card=False
                ),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.post("/sites/<int:site_id>/reject")
@role_required("admin")
def reject_site(site_id):
    """Reject a pending heritage site with a required reason and log the action."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if site.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending sites can be rejected. This site is "
                        f"currently {site.status}."
                    )
                }
            ),
            409,
        )

    data = request.get_json(silent=True) or {}
    reason = _clean_optional_text(data.get("reason"))
    if not reason or len(reason) > MAX_REJECT_REASON_LENGTH:
        return (
            jsonify(
                {
                    "error": (
                        f"Rejection reason is required and must be 1 to "
                        f"{MAX_REJECT_REASON_LENGTH} characters."
                    )
                }
            ),
            400,
        )

    try:
        site.status = "rejected"
        site.reviewed_by = g.current_user.id
        site.reject_reason = reason
        log_entry = ModerationLog(
            item_type="site",
            item_id=site.id,
            action="rejected",
            reason=reason,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    photos_map = _fetch_site_photos_map([site.id], exclude_rejected=False)
    return (
        jsonify(
            {
                "message": "Heritage site rejected.",
                "site": _serialize_site_with_photos(
                    site, photos_map.get(site.id, []), list_card=False
                ),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.delete("/sites/<int:site_id>")
@role_required("admin")
def delete_site(site_id):
    """Permanently delete a heritage site, its media rows, and its photo files."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    media_rows = Media.query.filter_by(
        parent_type="site",
        parent_id=site.id,
    ).all()
    file_paths = [m.file_path for m in media_rows if m.file_path]

    try:
        site.cover_media_id = None
        db.session.flush()

        Event.query.filter(Event.site_id == site.id).update(
            {Event.site_id: None}, synchronize_session=False
        )
        Media.query.filter_by(
            parent_type="site",
            parent_id=site.id,
        ).delete(synchronize_session=False)
        db.session.delete(site)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    for rel_path in file_paths:
        _remove_upload_file(rel_path)

    return jsonify({"message": "Heritage site deleted."}), 200
