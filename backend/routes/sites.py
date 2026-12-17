"""Heritage site, district, category, and photo routes."""

import io
import math
import os
import time
import uuid
from collections import defaultdict

from flask import Blueprint, current_app, g, jsonify, request, send_from_directory
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from PIL import Image, UnidentifiedImageError

from extensions import db
from models.media import Media
from models.moderation_log import ModerationLog
from models.site import Category, District, Site
from models.site_revision import EDITABLE_SITE_FIELDS, SiteRevision
from models.user import User
from utils.auth import login_required

sites_bp = Blueprint("sites", __name__, url_prefix="/api")

MAX_PHOTOS_PER_SITE = 5
MAX_IMAGE_PIXELS = 25_000_000
ALLOWED_IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
PILLOW_FORMAT_TO_EXT = {
    "JPEG": "jpg",
    "PNG": "png",
    "WEBP": "webp",
}
STATEWIDE_DISTRICT_NAME = "Karnataka (Statewide)"

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


def _clean_optional_text(value):
    """Strip string values and convert empty strings to None."""
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def _parse_positive_int(raw_value, default):
    """Parse a positive integer query param, falling back to default."""
    if raw_value is None or raw_value == "":
        return default
    try:
        parsed = int(raw_value)
        return parsed if parsed >= 1 else default
    except (TypeError, ValueError):
        return default


def _parse_optional_filter_id(raw_value, label):
    """Parse an optional positive integer filter ID; return (id, error_message)."""
    if raw_value is None:
        return None, None
    cleaned = str(raw_value).strip()
    if not cleaned:
        return None, None
    try:
        parsed = int(cleaned)
    except (TypeError, ValueError):
        return None, f"{label} must be a valid positive integer."
    if parsed < 1:
        return None, f"{label} must be a valid positive integer."
    return parsed, None


def _escape_like(value):
    """Escape LIKE/ILIKE wildcard characters so they match as literal text."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _parse_coordinate(raw_value, min_val, max_val, label, errors):
    """Parse and range-check optional latitude or longitude values."""
    if raw_value is None:
        return None
    if isinstance(raw_value, bool):
        errors[label] = f"{label.capitalize()} must be a valid number."
        return None
    if isinstance(raw_value, str) and not raw_value.strip():
        return None
    try:
        coord = float(raw_value)
    except (TypeError, ValueError):
        errors[label] = f"{label.capitalize()} must be a valid number."
        return None
    if math.isnan(coord) or math.isinf(coord):
        errors[label] = f"{label.capitalize()} must be a finite number."
        return None
    if coord < min_val or coord > max_val:
        errors[label] = f"{label.capitalize()} must be between {min_val} and {max_val}."
        return None
    return round(coord, 6)


def _has_coordinate_input(raw_value):
    """Return True when a coordinate input value is non-empty."""
    if raw_value is None:
        return False
    if isinstance(raw_value, str):
        return bool(raw_value.strip())
    return True


def _is_within_karnataka(latitude, longitude):
    """Return True when coordinates fall within Karnataka's approximate bounds."""
    return 11.5 <= latitude <= 18.5 and 74.0 <= longitude <= 78.6


def _apply_approved_site_filters(base_query):
    """Apply optional q, district, and category query filters to an approved Site query."""
    district_id, district_error = _parse_optional_filter_id(
        request.args.get("district"), "District"
    )
    if district_error:
        return None, (jsonify({"error": district_error}), 400)

    category_id, category_error = _parse_optional_filter_id(
        request.args.get("category"), "Category"
    )
    if category_error:
        return None, (jsonify({"error": category_error}), 400)

    raw_q = request.args.get("q")
    q = str(raw_q).strip()[:100] if raw_q is not None else ""

    if district_id is not None:
        base_query = base_query.filter(Site.district_id == district_id)

    if category_id is not None:
        base_query = base_query.filter(Site.category_id == category_id)

    if q:
        pattern = f"%{_escape_like(q)}%"
        base_query = base_query.filter(
            db.or_(
                Site.name_en.ilike(pattern, escape="\\"),
                Site.name_kn.ilike(pattern, escape="\\"),
                Site.short_desc_en.ilike(pattern, escape="\\"),
                Site.short_desc_kn.ilike(pattern, escape="\\"),
            )
        )

    return base_query, None


def _get_optional_active_user():
    """Return active User if a valid JWT is present, else None."""
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        if identity is None:
            return None
        user_id = int(identity)
    except Exception:
        return None

    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None
    return user


def _is_site_owner_or_admin(site, user):
    """Return True when the active user owns the site or is an admin."""
    return bool(user and (user.role == "admin" or site.submitted_by == user.id))


def _fetch_site_photos_map(site_ids, approved_only=True, include_moderation=False):
    """Batch-load site photos keyed by site_id, ordered with cover photo first."""
    if not site_ids:
        return {}

    query = Media.query.filter(
        Media.parent_type == "site",
        Media.parent_id.in_(site_ids),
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


def _serialize_site_with_photos(site, photos, list_card=False, latest_revision=None):
    """Attach cover_photo, photos list, and optional owner-only revision info."""
    data = site.to_dict()
    data["cover_photo"] = photos[0] if photos else None
    data["photos"] = photos[:1] if list_card else photos
    if latest_revision is not None:
        data["latest_revision"] = latest_revision
    return data


def _fetch_latest_revisions_map(site_ids):
    """Return latest pending or rejected SiteRevision dict keyed by site_id."""
    if not site_ids:
        return {}

    rows = (
        SiteRevision.query.filter(SiteRevision.site_id.in_(site_ids))
        .order_by(SiteRevision.created_at.desc(), SiteRevision.id.desc())
        .all()
    )
    revisions_map = {}
    for rev in rows:
        if rev.site_id in revisions_map:
            continue
        if rev.status in ("pending", "rejected"):
            revisions_map[rev.site_id] = rev.to_dict()
        else:
            revisions_map[rev.site_id] = None
    return {k: v for k, v in revisions_map.items() if v is not None}


def _validate_site_payload(data):
    """Validate and normalize site fields; ignore client-sent status/owner fields."""
    errors = {}

    name_en = _clean_optional_text(data.get("name_en"))
    name_kn = _clean_optional_text(data.get("name_kn"))
    short_desc_en = _clean_optional_text(
        data.get("short_desc_en")
        if data.get("short_desc_en") is not None
        else data.get("description_en")
    )
    short_desc_kn = _clean_optional_text(
        data.get("short_desc_kn")
        if data.get("short_desc_kn") is not None
        else data.get("description_kn")
    )
    history_en = _clean_optional_text(data.get("history_en"))
    history_kn = _clean_optional_text(data.get("history_kn"))
    address = _clean_optional_text(data.get("address"))
    era_or_year = _clean_optional_text(data.get("era_or_year"))
    maps_link = _clean_optional_text(data.get("maps_link"))

    raw_district = (
        data.get("district_id")
        if data.get("district_id") is not None
        else data.get("district")
    )
    raw_category = (
        data.get("category_id")
        if data.get("category_id") is not None
        else data.get("category")
    )

    if not name_en:
        errors["name_en"] = "Site name in English is required."
    elif len(name_en) > 200:
        errors["name_en"] = "Site name must be 200 characters or fewer."

    if name_kn and len(name_kn) > 200:
        errors["name_kn"] = "Kannada site name must be 200 characters or fewer."

    if not short_desc_en:
        errors["description_en"] = "Description in English is required."

    if era_or_year and len(era_or_year) > 100:
        errors["era_or_year"] = "Era or year must be 100 characters or fewer."

    district_id = None
    if raw_district is None or raw_district == "":
        errors["district"] = "District is required."
    else:
        try:
            district_id = int(raw_district)
            district = db.session.get(District, district_id)
            if not district:
                errors["district"] = "Selected district was not found."
            elif district.name_en == STATEWIDE_DISTRICT_NAME:
                errors["district"] = (
                    f"{STATEWIDE_DISTRICT_NAME} cannot be selected for a heritage site. "
                    "Please choose a specific district."
                )
        except (TypeError, ValueError):
            errors["district"] = "District must be a valid ID."

    category_id = None
    if raw_category is None or raw_category == "":
        errors["category"] = "Category is required."
    else:
        try:
            category_id = int(raw_category)
            if not db.session.get(Category, category_id):
                errors["category"] = "Selected category was not found."
        except (TypeError, ValueError):
            errors["category"] = "Category must be a valid ID."

    raw_lat = data.get("latitude")
    raw_lng = data.get("longitude")
    has_lat = _has_coordinate_input(raw_lat)
    has_lng = _has_coordinate_input(raw_lng)

    if has_lat != has_lng:
        msg = "Both latitude and longitude must be provided together."
        if not has_lat:
            errors["latitude"] = msg
        if not has_lng:
            errors["longitude"] = msg

    latitude = _parse_coordinate(raw_lat, -90.0, 90.0, "latitude", errors)
    longitude = _parse_coordinate(raw_lng, -180.0, 180.0, "longitude", errors)

    if errors:
        return None, errors

    validated = {
        "name_en": name_en,
        "name_kn": name_kn,
        "short_desc_en": short_desc_en,
        "short_desc_kn": short_desc_kn,
        "history_en": history_en,
        "history_kn": history_kn,
        "district_id": district_id,
        "category_id": category_id,
        "latitude": latitude,
        "longitude": longitude,
        "address": address,
        "era_or_year": era_or_year,
        "maps_link": maps_link,
        "is_famous": bool(data.get("is_famous", False)),
    }
    return validated, None


def _extract_uploaded_files():
    """Collect uploaded file objects from standard form field names."""
    files = []
    for field_name in ("photos", "photo", "file"):
        for storage in request.files.getlist(field_name):
            if storage and storage.filename:
                files.append(storage)
    return files


def _validate_and_clean_image_bytes(raw_bytes, max_bytes):
    """Verify size, pixel limit, and real image content; re-save to strip EXIF."""
    if len(raw_bytes) > max_bytes:
        return None, None, (
            jsonify({"error": "File is too large. Maximum allowed size is 5 MB."}),
            413,
        )
    if len(raw_bytes) == 0:
        return None, None, (jsonify({"error": "Uploaded file is empty."}), 400)

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            width, height = img.size
            if width <= 0 or height <= 0 or (width * height) > MAX_IMAGE_PIXELS:
                return None, None, (
                    jsonify(
                        {
                            "error": (
                                "Image dimensions exceed the maximum allowed "
                                "pixel limit."
                            )
                        }
                    ),
                    400,
                )
            img.verify()
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        ValueError,
    ):
        return None, None, (
            jsonify(
                {
                    "error": (
                        "Invalid image file. Only JPG, JPEG, PNG, and WEBP images "
                        "are allowed."
                    )
                }
            ),
            400,
        )

    ext = PILLOW_FORMAT_TO_EXT.get(img_format)
    if not ext:
        return None, None, (
            jsonify(
                {
                    "error": (
                        "Unsupported image format. Only JPG, JPEG, PNG, and WEBP "
                        "images are allowed."
                    )
                }
            ),
            400,
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as clean_img:
            if img_format == "JPEG" and clean_img.mode not in ("RGB", "L"):
                clean_img = clean_img.convert("RGB")
            out_buffer = io.BytesIO()
            clean_img.save(out_buffer, format=img_format)
            cleaned_bytes = out_buffer.getvalue()
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        ValueError,
    ):
        return None, None, (
            jsonify({"error": "Could not process uploaded image file."}),
            400,
        )

    return cleaned_bytes, ext, None


def _remove_upload_file(rel_path):
    """Safely delete an uploaded file inside UPLOAD_FOLDER if it exists."""
    if not rel_path:
        return False
    upload_root = os.path.realpath(current_app.config["UPLOAD_FOLDER"])
    target_path = os.path.realpath(os.path.join(upload_root, rel_path))
    if not (target_path.startswith(upload_root + os.sep) and os.path.isfile(target_path)):
        return False

    max_attempts = 5
    for attempt in range(max_attempts):
        try:
            os.remove(target_path)
            return True
        except FileNotFoundError:
            return True
        except PermissionError as exc:
            if attempt < max_attempts - 1:
                time.sleep(0.2)
            else:
                current_app.logger.warning(
                    "Could not remove locked upload file %s: %s",
                    target_path,
                    exc,
                )
                return False
        except OSError as exc:
            current_app.logger.warning(
                "Could not remove upload file %s: %s",
                target_path,
                exc,
            )
            return False
    return False


@sites_bp.get("/districts")
def list_districts():
    """Return all Karnataka districts ordered alphabetically."""
    districts = District.query.order_by(District.name_en.asc()).all()
    return jsonify({"items": [d.to_dict() for d in districts]}), 200


@sites_bp.get("/categories")
def list_categories():
    """Return categories, optionally filtered by module."""
    module = _clean_optional_text(request.args.get("module"))
    query = Category.query
    if module:
        query = query.filter(Category.module == module)
    categories = query.order_by(Category.name_en.asc()).all()
    return jsonify({"items": [c.to_dict() for c in categories]}), 200


@sites_bp.post("/sites")
@login_required
def create_site():
    """Create a new heritage site submission with status forced to pending."""
    data = request.get_json(silent=True) or {}
    validated, errors = _validate_site_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    site = Site(
        **validated,
        status="pending",
        submitted_by=g.current_user.id,
    )
    db.session.add(site)
    db.session.commit()

    response_body = {
        "message": "Heritage site submitted for review.",
        "site": site.to_dict(),
    }
    latitude = validated["latitude"]
    longitude = validated["longitude"]
    if latitude is not None and longitude is not None and not _is_within_karnataka(latitude, longitude):
        response_body["warning"] = (
            "The selected coordinates appear to be outside Karnataka "
            "(expected latitude 11.5 to 18.5, longitude 74.0 to 78.6)."
        )

    return jsonify(response_body), 201


@sites_bp.get("/sites")
def list_approved_sites():
    """Return paginated approved heritage sites with optional search and filters."""
    page = _parse_positive_int(request.args.get("page"), 1)
    per_page = min(_parse_positive_int(request.args.get("per_page"), 9), 50)

    base_query, filter_error = _apply_approved_site_filters(
        Site.query.filter(Site.status == "approved")
    )
    if filter_error:
        return filter_error

    base_query = base_query.order_by(
        Site.created_at.desc(),
        Site.id.desc(),
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = base_query.offset((page - 1) * per_page).limit(per_page).all()

    photos_map = _fetch_site_photos_map(
        [site.id for site in items], approved_only=True, include_moderation=False
    )

    return (
        jsonify(
            {
                "items": [
                    _serialize_site_with_photos(
                        site, photos_map.get(site.id, []), list_card=True
                    )
                    for site in items
                ],
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@sites_bp.get("/sites/map")
def list_map_sites():
    """Return approved sites with coordinates for map display (capped at 500)."""
    base_query = Site.query.filter(
        Site.status == "approved",
        Site.latitude.isnot(None),
        Site.longitude.isnot(None),
    )
    filtered_query, filter_error = _apply_approved_site_filters(base_query)
    if filter_error:
        return filter_error

    items = (
        filtered_query.order_by(Site.created_at.desc(), Site.id.desc())
        .limit(500)
        .all()
    )
    photos_map = _fetch_site_photos_map(
        [site.id for site in items], approved_only=True, include_moderation=False
    )

    map_items = []
    for site in items:
        photos = photos_map.get(site.id, [])
        cover_url = photos[0]["url"] if photos else None
        map_items.append(
            {
                "id": site.id,
                "name_en": site.name_en,
                "name_kn": site.name_kn,
                "latitude": float(site.latitude),
                "longitude": float(site.longitude),
                "district_name": site.district.name_en if site.district else None,
                "district_name_kn": site.district.name_kn if site.district else None,
                "category_name": site.category.name_en if site.category else None,
                "category_name_kn": site.category.name_kn if site.category else None,
                "cover_photo_url": cover_url,
            }
        )

    return jsonify({"items": map_items}), 200


@sites_bp.get("/sites/mine")
@login_required
def list_my_sites():
    """Return all heritage sites submitted by the authenticated user."""
    sites = (
        Site.query.filter(Site.submitted_by == g.current_user.id)
        .order_by(Site.created_at.desc(), Site.id.desc())
        .all()
    )
    site_ids = [site.id for site in sites]
    photos_map = _fetch_site_photos_map(
        site_ids, approved_only=False, include_moderation=True
    )
    revisions_map = _fetch_latest_revisions_map(site_ids)
    return (
        jsonify(
            {
                "items": [
                    _serialize_site_with_photos(
                        site,
                        photos_map.get(site.id, []),
                        list_card=False,
                        latest_revision=revisions_map.get(site.id),
                    )
                    for site in sites
                ]
            }
        ),
        200,
    )


@sites_bp.get("/sites/<int:site_id>")
def get_site_detail(site_id):
    """Return an approved site, or a pending/rejected site to its owner or admin."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    user = _get_optional_active_user()
    is_owner_or_admin = _is_site_owner_or_admin(site, user)

    if site.status != "approved" and not is_owner_or_admin:
        return jsonify({"error": "Heritage site not found."}), 404

    photos_map = _fetch_site_photos_map(
        [site.id],
        approved_only=not is_owner_or_admin,
        include_moderation=is_owner_or_admin,
    )
    latest_revision = (
        _fetch_latest_revisions_map([site.id]).get(site.id)
        if is_owner_or_admin
        else None
    )
    return (
        jsonify(
            {
                "site": _serialize_site_with_photos(
                    site,
                    photos_map.get(site.id, []),
                    list_card=False,
                    latest_revision=latest_revision,
                )
            }
        ),
        200,
    )


@sites_bp.put("/sites/<int:site_id>")
@login_required
def update_site(site_id):
    """Edit a heritage site: direct for admin or pending/rejected owner, revision for approved."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if not _is_site_owner_or_admin(site, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the site owner or an admin can "
                        "edit this site."
                    )
                }
            ),
            403,
        )

    data = request.get_json(silent=True) or {}
    validated, errors = _validate_site_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    latitude = validated["latitude"]
    longitude = validated["longitude"]
    warning = None
    if latitude is not None and longitude is not None and not _is_within_karnataka(latitude, longitude):
        warning = (
            "The selected coordinates appear to be outside Karnataka "
            "(expected latitude 11.5 to 18.5, longitude 74.0 to 78.6)."
        )

    is_admin = g.current_user.role == "admin"
    photos_map = _fetch_site_photos_map(
        [site.id], approved_only=False, include_moderation=True
    )

    if is_admin:
        try:
            for field in EDITABLE_SITE_FIELDS:
                setattr(site, field, validated[field])
            log_entry = ModerationLog(
                item_type="site",
                item_id=site.id,
                action="edited",
                reason=None,
                moderator_id=g.current_user.id,
            )
            db.session.add(log_entry)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise

        latest_revision = _fetch_latest_revisions_map([site.id]).get(site.id)
        response_body = {
            "message": "Heritage site updated.",
            "pending_revision": False,
            "site": _serialize_site_with_photos(
                site,
                photos_map.get(site.id, []),
                list_card=False,
                latest_revision=latest_revision,
            ),
            "moderation_log": log_entry.to_dict(),
        }
        if warning:
            response_body["warning"] = warning
        return jsonify(response_body), 200

    if site.status in ("pending", "rejected"):
        for field in EDITABLE_SITE_FIELDS:
            setattr(site, field, validated[field])
        site.status = "pending"
        site.reject_reason = None
        site.reviewed_by = None
        db.session.commit()

        response_body = {
            "message": "Heritage site updated and submitted for review.",
            "pending_revision": False,
            "site": _serialize_site_with_photos(
                site, photos_map.get(site.id, []), list_card=False
            ),
        }
        if warning:
            response_body["warning"] = warning
        return jsonify(response_body), 200

    # Approved site edited by owner: save as a single pending revision; leave live site untouched.
    revision = SiteRevision.query.filter_by(site_id=site.id, status="pending").first()
    if revision:
        for field in EDITABLE_SITE_FIELDS:
            setattr(revision, field, validated[field])
        revision.submitted_by = g.current_user.id
        revision.reject_reason = None
        revision.reviewed_by = None
    else:
        revision = SiteRevision(
            site_id=site.id,
            submitted_by=g.current_user.id,
            status="pending",
            **validated,
        )
        db.session.add(revision)

    db.session.commit()
    rev_dict = revision.to_dict()
    response_body = {
        "message": "Your changes have been submitted for review and will appear once approved.",
        "pending_revision": True,
        "site": _serialize_site_with_photos(
            site,
            photos_map.get(site.id, []),
            list_card=False,
            latest_revision=rev_dict,
        ),
        "revision": rev_dict,
    }
    if warning:
        response_body["warning"] = warning
    return jsonify(response_body), 200


@sites_bp.post("/sites/<int:site_id>/photos")
@login_required
def upload_site_photos(site_id):
    """Upload 1 to 5 validated photos for a site (owner or admin only)."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if not _is_site_owner_or_admin(site, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the site owner or an admin can "
                        "upload photos."
                    )
                }
            ),
            403,
        )

    uploaded_files = _extract_uploaded_files()
    if not uploaded_files:
        return jsonify({"error": "Please select at least one photo to upload."}), 400

    existing_count = Media.query.filter(
        Media.parent_type == "site",
        Media.parent_id == site.id,
        Media.media_type == "image",
        Media.status.in_(("pending", "approved")),
    ).count()

    if existing_count >= MAX_PHOTOS_PER_SITE:
        return (
            jsonify(
                {"error": f"Maximum {MAX_PHOTOS_PER_SITE} photos allowed per site."}
            ),
            400,
        )

    if existing_count + len(uploaded_files) > MAX_PHOTOS_PER_SITE:
        remaining = MAX_PHOTOS_PER_SITE - existing_count
        return (
            jsonify(
                {
                    "error": (
                        f"You can upload at most {remaining} more photo(s) for "
                        f"this site (maximum {MAX_PHOTOS_PER_SITE} per site)."
                    )
                }
            ),
            400,
        )

    max_bytes = current_app.config.get("MAX_IMAGE_SIZE_BYTES", 5 * 1024 * 1024)
    validated_items = []
    for storage in uploaded_files:
        raw_bytes = storage.read()
        cleaned_bytes, ext, error_response = _validate_and_clean_image_bytes(
            raw_bytes, max_bytes
        )
        if error_response is not None:
            return error_response
        validated_items.append((cleaned_bytes, ext))

    title_en = _clean_optional_text(request.form.get("title_en"))
    title_kn = _clean_optional_text(request.form.get("title_kn"))
    requested_cover = str(request.form.get("is_cover", "")).lower() == "true"

    sites_upload_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "sites")
    os.makedirs(sites_upload_dir, exist_ok=True)

    new_status = "approved" if g.current_user.role == "admin" else "pending"
    reviewed_by = g.current_user.id if new_status == "approved" else None

    written_paths = []
    saved_media = []
    try:
        for index, (raw_bytes, ext) in enumerate(validated_items):
            unique_filename = f"{uuid.uuid4().hex}.{ext}"
            rel_path = f"sites/{unique_filename}"
            abs_path = os.path.join(sites_upload_dir, unique_filename)

            with open(abs_path, "wb") as handle:
                handle.write(raw_bytes)
            written_paths.append(rel_path)

            is_cover = (existing_count == 0 and index == 0) or (
                requested_cover and index == 0
            )
            media = Media(
                parent_type="site",
                parent_id=site.id,
                media_type="image",
                file_path=rel_path,
                url=f"/api/uploads/{rel_path}",
                title_en=title_en,
                title_kn=title_kn,
                is_cover=is_cover,
                status=new_status,
                uploaded_by=g.current_user.id,
                reviewed_by=reviewed_by,
            )
            db.session.add(media)
            db.session.flush()

            if is_cover:
                site.cover_media_id = media.id

            saved_media.append(media)

        db.session.commit()
    except Exception:
        db.session.rollback()
        for rel_path in written_paths:
            _remove_upload_file(rel_path)
        raise

    return (
        jsonify(
            {
                "message": (
                    "Photo uploaded successfully."
                    if len(saved_media) == 1
                    else f"{len(saved_media)} photos uploaded successfully."
                ),
                "photo": saved_media[0].to_dict(include_moderation=True),
                "photos": [item.to_dict(include_moderation=True) for item in saved_media],
            }
        ),
        201,
    )


@sites_bp.delete("/sites/<int:site_id>/photos/<int:media_id>")
@login_required
def delete_site_photo(site_id, media_id):
    """Delete a site photo from database and disk (owner or admin only)."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if not _is_site_owner_or_admin(site, g.current_user):
        return (
            jsonify(
                {
                    "error": (
                        "Access denied. Only the site owner or an admin can "
                        "delete photos."
                    )
                }
            ),
            403,
        )

    media = Media.query.filter_by(
        id=media_id,
        parent_type="site",
        parent_id=site.id,
        media_type="image",
    ).first()
    if not media:
        return jsonify({"error": "Photo not found."}), 404

    rel_path = media.file_path

    if site.cover_media_id == media.id:
        replacement = (
            Media.query.filter(
                Media.parent_type == "site",
                Media.parent_id == site.id,
                Media.media_type == "image",
                Media.id != media.id,
                Media.status != "rejected",
            )
            .order_by(Media.created_at.asc(), Media.id.asc())
            .first()
        )
        if replacement:
            replacement.is_cover = True
            site.cover_media_id = replacement.id
        else:
            site.cover_media_id = None

    db.session.delete(media)
    db.session.commit()
    _remove_upload_file(rel_path)

    return jsonify({"message": "Photo deleted successfully."}), 200


@sites_bp.get("/uploads/<path:filename>")
def serve_uploaded_file(filename):
    """Safely serve uploaded image files; restrict non-approved items to owner/admin."""
    normalized = filename.replace("\\", "/").lstrip("/")
    if not normalized or ".." in normalized.split("/"):
        return jsonify({"error": "File not found."}), 404

    ext = normalized.rsplit(".", 1)[-1].lower() if "." in normalized else ""
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        return jsonify({"error": "File not found."}), 404

    media = Media.query.filter_by(
        file_path=normalized,
        media_type="image",
    ).first()
    if not media:
        return jsonify({"error": "File not found."}), 404

    if media.parent_type == "site":
        site = db.session.get(Site, media.parent_id)
        if not site:
            return jsonify({"error": "File not found."}), 404

        is_non_approved = site.status != "approved" or media.status != "approved"
        if is_non_approved:
            user = _get_optional_active_user()
            if not _is_site_owner_or_admin(site, user):
                return jsonify({"error": "File not found."}), 404
    elif media.parent_type == "culture":
        from models.culture import CultureEntry

        entry = db.session.get(CultureEntry, media.parent_id)
        if not entry:
            return jsonify({"error": "File not found."}), 404

        is_non_approved = entry.status != "approved" or media.status != "approved"
        if is_non_approved:
            user = _get_optional_active_user()
            is_culture_owner_or_admin = bool(
                user and (user.role == "admin" or entry.submitted_by == user.id)
            )
            if not is_culture_owner_or_admin:
                return jsonify({"error": "File not found."}), 404
    else:
        return jsonify({"error": "File not found."}), 404

    upload_root = os.path.realpath(current_app.config["UPLOAD_FOLDER"])
    target_path = os.path.realpath(os.path.join(upload_root, normalized))
    if not target_path.startswith(upload_root + os.sep) or not os.path.isfile(target_path):
        return jsonify({"error": "File not found."}), 404

    response = send_from_directory(current_app.config["UPLOAD_FOLDER"], normalized)
    response.headers["X-Content-Type-Options"] = "nosniff"
    if is_non_approved:
        response.headers["Cache-Control"] = "private, no-store"
    return response
