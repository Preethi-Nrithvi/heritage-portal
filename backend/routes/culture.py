"""Public, contributor, and photo routes for the Culture module."""

import math
import os
import uuid
from collections import defaultdict

from flask import Blueprint, current_app, g, jsonify, request

from extensions import db
from models.culture import (
    EDITABLE_CULTURE_FIELDS,
    VALID_CULTURE_TYPES,
    CultureEntry,
)
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import District
from routes.sites import (
    _clean_optional_text,
    _escape_like,
    _extract_uploaded_files,
    _get_optional_active_user,
    _parse_optional_filter_id,
    _parse_positive_int,
    _remove_upload_file,
    _validate_and_clean_image_bytes,
)
from utils.auth import login_required

culture_bp = Blueprint("culture", __name__, url_prefix="/api")

MAX_PHOTOS_PER_CULTURE = 1


def _is_culture_owner_or_admin(entry, user):
    """Return True when the active user owns the culture entry or is an admin."""
    return bool(user and (user.role == "admin" or entry.submitted_by == user.id))


def _fetch_culture_photos_map(entry_ids, approved_only=True, include_moderation=False):
    """Batch-load culture cover photos keyed by culture_entry.id."""
    if not entry_ids:
        return {}

    query = Media.query.filter(
        Media.parent_type == "culture",
        Media.parent_id.in_(entry_ids),
        Media.media_type == "image",
    )
    if approved_only:
        query = query.filter(Media.status == "approved")

    media_rows = query.order_by(
        Media.is_cover.desc(),
        Media.created_at.asc(),
        Media.id.asc(),
    ).all()

    photos_map = defaultdict(list)
    for item in media_rows:
        photos_map[item.parent_id].append(
            item.to_dict(include_moderation=include_moderation)
        )
    return photos_map


def _serialize_culture_with_photos(entry, photos):
    """Attach cover_photo and photos list to a serialized CultureEntry."""
    data = entry.to_dict()
    data["cover_photo"] = photos[0] if photos else None
    data["photos"] = photos
    return data


def _validate_culture_payload(data):
    """Validate and normalize culture entry fields; ignore status/owner fields."""
    errors = {}

    raw_type = _clean_optional_text(data.get("type"))
    entry_type = raw_type.lower() if raw_type else None
    if not entry_type:
        errors["type"] = "Type is required."
    elif entry_type not in VALID_CULTURE_TYPES:
        errors["type"] = (
            "Invalid type. Allowed values are food, dance, folk_art, and belief."
        )

    title_en = _clean_optional_text(data.get("title_en"))
    title_kn = _clean_optional_text(data.get("title_kn"))
    description_en = _clean_optional_text(data.get("description_en"))
    description_kn = _clean_optional_text(data.get("description_kn"))
    ingredients = _clean_optional_text(data.get("ingredients"))
    source = _clean_optional_text(data.get("source"))

    if not title_en:
        errors["title_en"] = "Title in English is required."
    elif len(title_en) > 200:
        errors["title_en"] = "Title in English must be 200 characters or fewer."

    if title_kn and len(title_kn) > 200:
        errors["title_kn"] = "Kannada title must be 200 characters or fewer."

    if not description_en:
        errors["description_en"] = "Description in English is required."

    if not source:
        errors["source"] = "Source is required."

    raw_district = (
        data.get("district_id")
        if data.get("district_id") is not None
        else data.get("district")
    )
    district_id = None
    if raw_district is None or str(raw_district).strip() == "" or isinstance(raw_district, bool):
        errors["district_id"] = "District is required."
    else:
        try:
            district_id = int(raw_district)
            if district_id < 1 or not db.session.get(District, district_id):
                errors["district_id"] = "Selected district was not found."
        except (TypeError, ValueError):
            errors["district_id"] = "District must be a valid ID."

    if errors:
        return None, errors

    validated = {
        "type": entry_type,
        "title_en": title_en,
        "title_kn": title_kn,
        "description_en": description_en,
        "description_kn": description_kn,
        "district_id": district_id,
        "ingredients": ingredients,
        "source": source,
    }
    return validated, None


@culture_bp.get("/culture")
def list_approved_culture():
    """Return paginated approved culture entries with optional type, district, and q filters."""
    page = _parse_positive_int(request.args.get("page"), 1)
    per_page = min(_parse_positive_int(request.args.get("per_page"), 9), 50)

    raw_type = _clean_optional_text(request.args.get("type"))
    entry_type = raw_type.lower() if raw_type else None
    if entry_type and entry_type not in VALID_CULTURE_TYPES:
        return (
            jsonify(
                {
                    "error": (
                        "Invalid type. Allowed values are food, dance, folk_art, "
                        "and belief."
                    )
                }
            ),
            400,
        )

    district_id, district_error = _parse_optional_filter_id(
        request.args.get("district"), "District"
    )
    if district_error:
        return jsonify({"error": district_error}), 400

    raw_q = request.args.get("q")
    q = str(raw_q).strip()[:100] if raw_q is not None else ""

    base_query = CultureEntry.query.filter(CultureEntry.status == "approved")

    if entry_type:
        base_query = base_query.filter(CultureEntry.type == entry_type)

    if district_id is not None:
        base_query = base_query.filter(CultureEntry.district_id == district_id)

    if q:
        pattern = f"%{_escape_like(q)}%"
        base_query = base_query.filter(
            db.or_(
                CultureEntry.title_en.ilike(pattern, escape="\\"),
                CultureEntry.title_kn.ilike(pattern, escape="\\"),
                CultureEntry.description_en.ilike(pattern, escape="\\"),
                CultureEntry.description_kn.ilike(pattern, escape="\\"),
            )
        )

    base_query = base_query.order_by(
        CultureEntry.created_at.desc(),
        CultureEntry.id.desc(),
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = base_query.offset((page - 1) * per_page).limit(per_page).all()

    photos_map = _fetch_culture_photos_map(
        [entry.id for entry in items], approved_only=True, include_moderation=False
    )

    return (
        jsonify(
            {
                "items": [
                    _serialize_culture_with_photos(entry, photos_map.get(entry.id, []))
                    for entry in items
                ],
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@culture_bp.get("/culture/mine")
@login_required
def list_my_culture():
    """Return all culture entries submitted by the authenticated user."""
    entries = (
        CultureEntry.query.filter(CultureEntry.submitted_by == g.current_user.id)
        .order_by(CultureEntry.created_at.desc(), CultureEntry.id.desc())
        .all()
    )
    photos_map = _fetch_culture_photos_map(
        [entry.id for entry in entries],
        approved_only=False,
        include_moderation=True,
    )
    return (
        jsonify(
            {
                "items": [
                    _serialize_culture_with_photos(entry, photos_map.get(entry.id, []))
                    for entry in entries
                ]
            }
        ),
        200,
    )


@culture_bp.get("/culture/<int:entry_id>")
def get_culture_detail(entry_id):
    """Return an approved culture entry, or pending/rejected to its owner or admin."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    user = _get_optional_active_user()
    is_owner_or_admin = _is_culture_owner_or_admin(entry, user)

    if entry.status != "approved" and not is_owner_or_admin:
        return jsonify({"error": "Culture entry not found."}), 404

    photos_map = _fetch_culture_photos_map(
        [entry.id],
        approved_only=not is_owner_or_admin,
        include_moderation=is_owner_or_admin,
    )
    return (
        jsonify(
            {
                "entry": _serialize_culture_with_photos(
                    entry, photos_map.get(entry.id, [])
                )
            }
        ),
        200,
    )


@culture_bp.post("/culture")
@login_required
def create_culture_entry():
    """Create a new culture entry with status forced to pending."""
    data = request.get_json(silent=True) or {}
    validated, errors = _validate_culture_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    entry = CultureEntry(
        **validated,
        status="pending",
        submitted_by=g.current_user.id,
    )
    db.session.add(entry)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Culture entry submitted for review.",
                "entry": _serialize_culture_with_photos(entry, []),
            }
        ),
        201,
    )


@culture_bp.put("/culture/<int:entry_id>")
@login_required
def update_culture_entry(entry_id):
    """Edit a culture entry: owner only if pending/rejected; admin can edit any."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    if not _is_culture_owner_or_admin(entry, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the entry owner or an admin can "
                        "edit this culture entry."
                    )
                }
            ),
            403,
        )

    is_admin = g.current_user.role == "admin"
    if not is_admin and entry.status == "approved":
        return (
            jsonify(
                {
                    "error": (
                        "Approved culture entries cannot be edited by their owner."
                    )
                }
            ),
            403,
        )

    data = request.get_json(silent=True) or {}
    validated, errors = _validate_culture_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    photos_map = _fetch_culture_photos_map(
        [entry.id], approved_only=False, include_moderation=True
    )

    if is_admin:
        try:
            for field in EDITABLE_CULTURE_FIELDS:
                setattr(entry, field, validated[field])
            log_entry = ModerationLog(
                item_type="culture",
                item_id=entry.id,
                action="edited",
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
                    "message": "Culture entry updated.",
                    "entry": _serialize_culture_with_photos(
                        entry, photos_map.get(entry.id, [])
                    ),
                    "moderation_log": log_entry.to_dict(),
                }
            ),
            200,
        )

    for field in EDITABLE_CULTURE_FIELDS:
        setattr(entry, field, validated[field])
    entry.status = "pending"
    entry.reject_reason = None
    entry.reviewed_by = None
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Culture entry updated and submitted for review.",
                "entry": _serialize_culture_with_photos(
                    entry, photos_map.get(entry.id, [])
                ),
            }
        ),
        200,
    )


@culture_bp.post("/culture/<int:entry_id>/photo")
@login_required
def upload_culture_photo(entry_id):
    """Upload 1 validated cover photo for a culture entry (owner or admin)."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    if not _is_culture_owner_or_admin(entry, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the entry owner or an admin can "
                        "upload a photo."
                    )
                }
            ),
            403,
        )

    if g.current_user.role != "admin" and entry.status == "approved":
        return (
            jsonify(
                {
                    "error": (
                        "Approved culture entries cannot be edited by their owner."
                    )
                }
            ),
            403,
        )

    uploaded_files = _extract_uploaded_files()
    if not uploaded_files:
        return jsonify({"error": "Please select a photo to upload."}), 400

    if len(uploaded_files) > MAX_PHOTOS_PER_CULTURE:
        return (
            jsonify(
                {
                    "error": (
                        f"Maximum {MAX_PHOTOS_PER_CULTURE} cover photo allowed per "
                        "culture entry."
                    )
                }
            ),
            400,
        )

    existing_count = Media.query.filter(
        Media.parent_type == "culture",
        Media.parent_id == entry.id,
        Media.media_type == "image",
        Media.status.in_(("pending", "approved")),
    ).count()

    if existing_count >= MAX_PHOTOS_PER_CULTURE:
        return (
            jsonify(
                {
                    "error": (
                        "This culture entry already has a cover photo. Delete the "
                        "existing photo before uploading a new one."
                    )
                }
            ),
            400,
        )

    max_bytes = current_app.config.get("MAX_IMAGE_SIZE_BYTES", 5 * 1024 * 1024)
    raw_bytes = uploaded_files[0].read()
    cleaned_bytes, ext, error_response = _validate_and_clean_image_bytes(
        raw_bytes, max_bytes
    )
    if error_response is not None:
        return error_response

    title_en = _clean_optional_text(request.form.get("title_en"))
    title_kn = _clean_optional_text(request.form.get("title_kn"))

    culture_upload_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "culture")
    os.makedirs(culture_upload_dir, exist_ok=True)

    new_status = "approved" if g.current_user.role == "admin" else "pending"
    reviewed_by = g.current_user.id if new_status == "approved" else None

    unique_filename = f"{uuid.uuid4().hex}.{ext}"
    rel_path = f"culture/{unique_filename}"
    abs_path = os.path.join(culture_upload_dir, unique_filename)

    written = False
    try:
        with open(abs_path, "wb") as handle:
            handle.write(cleaned_bytes)
        written = True

        media = Media(
            parent_type="culture",
            parent_id=entry.id,
            media_type="image",
            file_path=rel_path,
            url=f"/api/uploads/{rel_path}",
            title_en=title_en,
            title_kn=title_kn,
            is_cover=True,
            status=new_status,
            uploaded_by=g.current_user.id,
            reviewed_by=reviewed_by,
        )
        db.session.add(media)
        db.session.commit()
    except Exception:
        db.session.rollback()
        if written:
            _remove_upload_file(rel_path)
        raise

    return (
        jsonify(
            {
                "message": "Photo uploaded successfully.",
                "photo": media.to_dict(include_moderation=True),
            }
        ),
        201,
    )


@culture_bp.delete("/culture/<int:entry_id>/photo/<int:media_id>")
@login_required
def delete_culture_photo(entry_id, media_id):
    """Delete a culture entry's photo from database and disk (owner or admin)."""
    entry = db.session.get(CultureEntry, entry_id)
    if not entry:
        return jsonify({"error": "Culture entry not found."}), 404

    if not _is_culture_owner_or_admin(entry, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the entry owner or an admin can "
                        "delete photos."
                    )
                }
            ),
            403,
        )

    if g.current_user.role != "admin" and entry.status == "approved":
        return (
            jsonify(
                {
                    "error": (
                        "Approved culture entries cannot be edited by their owner."
                    )
                }
            ),
            403,
        )

    media = Media.query.filter_by(
        id=media_id,
        parent_type="culture",
        parent_id=entry.id,
        media_type="image",
    ).first()
    if not media:
        return jsonify({"error": "Photo not found."}), 404

    rel_path = media.file_path
    db.session.delete(media)
    db.session.commit()
    _remove_upload_file(rel_path)

    return jsonify({"message": "Photo deleted successfully."}), 200
