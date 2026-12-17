"""Admin moderation routes for reviewing heritage site submissions."""

import math

from flask import Blueprint, g, jsonify, request

from extensions import db
from models.culture import VALID_CULTURE_STATUSES, CultureEntry
from models.event import Event
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import VALID_SITE_STATUSES, Site
from models.site_revision import EDITABLE_SITE_FIELDS, VALID_REVISION_STATUSES, SiteRevision
from models.user import User
from routes.culture import (
    _fetch_culture_photos_map,
    _serialize_culture_with_photos,
)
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
        [site.id for site in items], approved_only=False, include_moderation=True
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
        Media.query.filter(
            Media.parent_type == "site",
            Media.parent_id == site.id,
            Media.status == "pending",
        ).update(
            {
                Media.status: "approved",
                Media.reviewed_by: g.current_user.id,
            },
            synchronize_session=False,
        )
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

    photos_map = _fetch_site_photos_map(
        [site.id], approved_only=False, include_moderation=True
    )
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

    photos_map = _fetch_site_photos_map(
        [site.id], approved_only=False, include_moderation=True
    )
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
        SiteRevision.query.filter_by(site_id=site.id).delete(
            synchronize_session=False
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


@admin_bp.get("/photos")
@role_required("admin")
def list_admin_photos():
    """Return paginated site photos filtered by moderation status."""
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
    per_page = min(
        _parse_positive_int(request.args.get("per_page"), 10),
        MAX_ADMIN_PER_PAGE,
    )

    base_query = (
        db.session.query(Media, Site, User)
        .join(Site, Site.id == Media.parent_id)
        .outerjoin(User, User.id == Media.uploaded_by)
        .filter(
            Media.parent_type == "site",
            Media.media_type == "image",
            Media.status == status,
        )
        .order_by(Media.created_at.desc(), Media.id.desc())
    )

    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    rows = base_query.offset((page - 1) * per_page).limit(per_page).all()

    items = []
    for media, site, uploader in rows:
        item = media.to_dict(include_moderation=True)
        item["site_id"] = site.id
        item["site_name"] = site.name_en
        item["site_name_kn"] = site.name_kn
        item["site_status"] = site.status
        item["submitter_name"] = uploader.name if uploader else None
        items.append(item)

    return (
        jsonify(
            {
                "items": items,
                "status": status,
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@admin_bp.post("/photos/<int:media_id>/approve")
@role_required("admin")
def approve_photo(media_id):
    """Approve a pending site photo and record the action in moderation_log."""
    media = Media.query.filter_by(
        id=media_id,
        parent_type="site",
        media_type="image",
    ).first()
    if not media:
        return jsonify({"error": "Photo not found."}), 404

    if media.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending photos can be approved. This photo is "
                        f"currently {media.status}."
                    )
                }
            ),
            409,
        )

    try:
        media.status = "approved"
        media.reviewed_by = g.current_user.id
        media.reject_reason = None
        log_entry = ModerationLog(
            item_type="media",
            item_id=media.id,
            action="approved",
            reason=None,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return (
        jsonify(
            {
                "message": "Photo approved.",
                "photo": media.to_dict(include_moderation=True),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.post("/photos/<int:media_id>/reject")
@role_required("admin")
def reject_photo(media_id):
    """Reject a pending site photo with a required reason and log the action."""
    media = Media.query.filter_by(
        id=media_id,
        parent_type="site",
        media_type="image",
    ).first()
    if not media:
        return jsonify({"error": "Photo not found."}), 404

    if media.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending photos can be rejected. This photo is "
                        f"currently {media.status}."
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
        media.status = "rejected"
        media.reviewed_by = g.current_user.id
        media.reject_reason = reason
        log_entry = ModerationLog(
            item_type="media",
            item_id=media.id,
            action="rejected",
            reason=reason,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return (
        jsonify(
            {
                "message": "Photo rejected.",
                "photo": media.to_dict(include_moderation=True),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.get("/revisions")
@role_required("admin")
def list_admin_revisions():
    """Return paginated site edit revisions filtered by moderation status."""
    status = (_clean_optional_text(request.args.get("status")) or "pending").lower()
    if status not in VALID_REVISION_STATUSES:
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
    per_page = min(
        _parse_positive_int(request.args.get("per_page"), 10),
        MAX_ADMIN_PER_PAGE,
    )

    base_query = (
        SiteRevision.query.filter(SiteRevision.status == status)
        .order_by(SiteRevision.updated_at.desc(), SiteRevision.id.desc())
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    revisions = base_query.offset((page - 1) * per_page).limit(per_page).all()

    items = []
    for rev in revisions:
        item = rev.to_dict()
        item["current_site"] = rev.site.to_dict() if rev.site else None
        items.append(item)

    return (
        jsonify(
            {
                "items": items,
                "status": status,
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@admin_bp.post("/revisions/<int:revision_id>/approve")
@role_required("admin")
def approve_revision(revision_id):
    """Approve a pending site revision, apply changes to the live site, and log it."""
    revision = db.session.get(SiteRevision, revision_id)
    if not revision:
        return jsonify({"error": "Edit revision not found."}), 404

    if revision.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending revisions can be approved. This revision "
                        f"is currently {revision.status}."
                    )
                }
            ),
            409,
        )

    site = db.session.get(Site, revision.site_id)
    if not site:
        return jsonify({"error": "Target heritage site not found."}), 404

    try:
        for field in EDITABLE_SITE_FIELDS:
            setattr(site, field, getattr(revision, field))
        revision.status = "approved"
        revision.reviewed_by = g.current_user.id
        revision.reject_reason = None

        log_entry = ModerationLog(
            item_type="site_revision",
            item_id=revision.id,
            action="approved",
            reason=None,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    photos_map = _fetch_site_photos_map(
        [site.id], approved_only=False, include_moderation=True
    )
    return (
        jsonify(
            {
                "message": "Site edit approved and applied.",
                "revision": revision.to_dict(),
                "site": _serialize_site_with_photos(
                    site, photos_map.get(site.id, []), list_card=False
                ),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.post("/revisions/<int:revision_id>/reject")
@role_required("admin")
def reject_revision(revision_id):
    """Reject a pending site revision with a required reason and log the action."""
    revision = db.session.get(SiteRevision, revision_id)
    if not revision:
        return jsonify({"error": "Edit revision not found."}), 404

    if revision.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending revisions can be rejected. This revision "
                        f"is currently {revision.status}."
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
        revision.status = "rejected"
        revision.reviewed_by = g.current_user.id
        revision.reject_reason = reason

        log_entry = ModerationLog(
            item_type="site_revision",
            item_id=revision.id,
            action="rejected",
            reason=reason,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return (
        jsonify(
            {
                "message": "Site edit rejected.",
                "revision": revision.to_dict(),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.get("/culture")
@role_required("admin")
def list_admin_culture():
    """Return paginated culture entries filtered by moderation status."""
    status = (_clean_optional_text(request.args.get("status")) or "pending").lower()
    if status not in VALID_CULTURE_STATUSES:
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
    per_page = min(
        _parse_positive_int(request.args.get("per_page"), 10),
        MAX_ADMIN_PER_PAGE,
    )

    base_query = CultureEntry.query.filter(CultureEntry.status == status).order_by(
        CultureEntry.created_at.desc(),
        CultureEntry.id.desc(),
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = base_query.offset((page - 1) * per_page).limit(per_page).all()

    photos_map = _fetch_culture_photos_map(
        [entry.id for entry in items], approved_only=False, include_moderation=True
    )

    return (
        jsonify(
            {
                "items": [
                    _serialize_culture_with_photos(entry, photos_map.get(entry.id, []))
                    for entry in items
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


@admin_bp.post("/culture/<int:entry_id>/approve")
@role_required("admin")
def approve_culture(entry_id):
    """Approve a pending culture entry and record the action in moderation_log."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    if entry.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending culture entries can be approved. This entry "
                        f"is currently {entry.status}."
                    )
                }
            ),
            409,
        )

    try:
        entry.status = "approved"
        entry.reviewed_by = g.current_user.id
        entry.reject_reason = None
        Media.query.filter(
            Media.parent_type == "culture",
            Media.parent_id == entry.id,
            Media.status == "pending",
        ).update(
            {
                Media.status: "approved",
                Media.reviewed_by: g.current_user.id,
            },
            synchronize_session=False,
        )
        log_entry = ModerationLog(
            item_type="culture",
            item_id=entry.id,
            action="approved",
            reason=None,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    photos_map = _fetch_culture_photos_map(
        [entry.id], approved_only=False, include_moderation=True
    )
    return (
        jsonify(
            {
                "message": "Culture entry approved.",
                "entry": _serialize_culture_with_photos(
                    entry, photos_map.get(entry.id, [])
                ),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.post("/culture/<int:entry_id>/reject")
@role_required("admin")
def reject_culture(entry_id):
    """Reject a pending culture entry with a required reason and log the action."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    if entry.status != "pending":
        return (
            jsonify(
                {
                    "error": (
                        f"Only pending culture entries can be rejected. This entry "
                        f"is currently {entry.status}."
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
        entry.status = "rejected"
        entry.reviewed_by = g.current_user.id
        entry.reject_reason = reason
        log_entry = ModerationLog(
            item_type="culture",
            item_id=entry.id,
            action="rejected",
            reason=reason,
            moderator_id=g.current_user.id,
        )
        db.session.add(log_entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    photos_map = _fetch_culture_photos_map(
        [entry.id], approved_only=False, include_moderation=True
    )
    return (
        jsonify(
            {
                "message": "Culture entry rejected.",
                "entry": _serialize_culture_with_photos(
                    entry, photos_map.get(entry.id, [])
                ),
                "moderation_log": log_entry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.delete("/culture/<int:entry_id>")
@role_required("admin")
def delete_culture(entry_id):
    """Permanently delete a culture entry, its media rows, and its photo files."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    media_rows = Media.query.filter_by(
        parent_type="culture",
        parent_id=entry.id,
    ).all()
    file_paths = [m.file_path for m in media_rows if m.file_path]

    try:
        Media.query.filter_by(
            parent_type="culture",
            parent_id=entry.id,
        ).delete(synchronize_session=False)
        db.session.delete(entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    for rel_path in file_paths:
        _remove_upload_file(rel_path)

    return jsonify({"message": "Culture entry deleted."}), 200
