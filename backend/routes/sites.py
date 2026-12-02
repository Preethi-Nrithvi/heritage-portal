"""Heritage site, district, and category routes."""

import math

from flask import Blueprint, g, jsonify, request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from extensions import db
from models.site import Category, District, Site
from models.user import User
from utils.auth import login_required

sites_bp = Blueprint("sites", __name__, url_prefix="/api")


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


def _parse_coordinate(raw_value, min_val, max_val, label, errors):
    """Parse and range-check optional latitude or longitude values."""
    if raw_value is None or raw_value == "":
        return None
    try:
        coord = float(raw_value)
    except (TypeError, ValueError):
        errors[label] = f"{label.capitalize()} must be a valid number."
        return None
    if coord < min_val or coord > max_val:
        errors[label] = f"{label.capitalize()} must be between {min_val} and {max_val}."
        return None
    return round(coord, 6)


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
    errors = {}

    name_en = _clean_optional_text(data.get("name_en"))
    name_kn = _clean_optional_text(data.get("name_kn"))
    short_desc_en = _clean_optional_text(
        data.get("short_desc_en") if data.get("short_desc_en") is not None else data.get("description_en")
    )
    short_desc_kn = _clean_optional_text(
        data.get("short_desc_kn") if data.get("short_desc_kn") is not None else data.get("description_kn")
    )
    history_en = _clean_optional_text(data.get("history_en"))
    history_kn = _clean_optional_text(data.get("history_kn"))
    address = _clean_optional_text(data.get("address"))
    era_or_year = _clean_optional_text(data.get("era_or_year"))
    maps_link = _clean_optional_text(data.get("maps_link"))

    raw_district = data.get("district_id") if data.get("district_id") is not None else data.get("district")
    raw_category = data.get("category_id") if data.get("category_id") is not None else data.get("category")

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
            if not db.session.get(District, district_id):
                errors["district"] = "Selected district was not found."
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

    latitude = _parse_coordinate(data.get("latitude"), -90.0, 90.0, "latitude", errors)
    longitude = _parse_coordinate(data.get("longitude"), -180.0, 180.0, "longitude", errors)

    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    site = Site(
        name_en=name_en,
        name_kn=name_kn,
        short_desc_en=short_desc_en,
        short_desc_kn=short_desc_kn,
        history_en=history_en,
        history_kn=history_kn,
        district_id=district_id,
        category_id=category_id,
        latitude=latitude,
        longitude=longitude,
        address=address,
        era_or_year=era_or_year,
        maps_link=maps_link,
        is_famous=bool(data.get("is_famous", False)),
        status="pending",
        submitted_by=g.current_user.id,
    )
    db.session.add(site)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Heritage site submitted for review.",
                "site": site.to_dict(),
            }
        ),
        201,
    )


@sites_bp.get("/sites")
def list_approved_sites():
    """Return paginated approved heritage sites."""
    page = _parse_positive_int(request.args.get("page"), 1)
    per_page = min(_parse_positive_int(request.args.get("per_page"), 9), 50)

    base_query = Site.query.filter(Site.status == "approved").order_by(
        Site.created_at.desc(),
        Site.id.desc(),
    )
    total = base_query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = base_query.offset((page - 1) * per_page).limit(per_page).all()

    return (
        jsonify(
            {
                "items": [site.to_dict() for site in items],
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@sites_bp.get("/sites/mine")
@login_required
def list_my_sites():
    """Return all heritage sites submitted by the authenticated user."""
    sites = (
        Site.query.filter(Site.submitted_by == g.current_user.id)
        .order_by(Site.created_at.desc(), Site.id.desc())
        .all()
    )
    return jsonify({"items": [site.to_dict() for site in sites]}), 200


@sites_bp.get("/sites/<int:site_id>")
def get_site_detail(site_id):
    """Return an approved site, or a pending/rejected site to its owner or admin."""
    site = db.session.get(Site, site_id)
    if not site:
        return jsonify({"error": "Heritage site not found."}), 404

    if site.status != "approved":
        user = _get_optional_active_user()
        is_owner_or_admin = bool(
            user and (user.role == "admin" or site.submitted_by == user.id)
        )
        if not is_owner_or_admin:
            return jsonify({"error": "Heritage site not found."}), 404

    return jsonify({"site": site.to_dict()}), 200
