"""Public and admin routes for events and the festival calendar."""

import calendar
import math
import re
from datetime import date, datetime, timezone

from flask import Blueprint, g, jsonify, request
from sqlalchemy import func

from extensions import db
from models.event import Event
from models.site import District, Site
from routes.sites import (
    _clean_optional_text,
    _parse_optional_filter_id,
    _parse_positive_int,
)
from utils.auth import role_required

events_bp = Blueprint("events", __name__, url_prefix="/api")

MAX_EVENTS_PER_PAGE = 50
MONTH_PATTERN = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")


def _parse_iso_date(raw_value):
    """Parse a strict YYYY-MM-DD date string; return date or None."""
    cleaned = _clean_optional_text(raw_value)
    if not cleaned:
        return None
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", cleaned):
        return None
    try:
        return date.fromisoformat(cleaned)
    except ValueError:
        return None


def _parse_month_range(raw_month):
    """Parse YYYY-MM string into (month_start, month_end) dates, or error tuple."""
    cleaned = _clean_optional_text(raw_month)
    if not cleaned:
        return None, None, None
    match = MONTH_PATTERN.fullmatch(cleaned)
    if not match:
        return None, None, "Month must be in YYYY-MM format (e.g. 2026-10)."
    year = int(match.group(1))
    month_num = int(match.group(2))
    last_day = calendar.monthrange(year, month_num)[1]
    return date(year, month_num, 1), date(year, month_num, last_day), None


def _parse_optional_bool_param(raw_value, label):
    """Parse optional 'true'/'false' query param into (bool|None, error|None)."""
    cleaned = _clean_optional_text(raw_value)
    if cleaned is None:
        return None, None
    lowered = cleaned.lower()
    if lowered == "true":
        return True, None
    if lowered == "false":
        return False, None
    return None, f"Invalid {label} parameter. Allowed values are true and false."


def _validate_event_payload(data):
    """Validate and normalize admin event create/update payload.

    Ignores any client-sent id, status, submitted_by, or reviewed_by.
    Returns (cleaned_fields, errors).
    """
    errors = {}

    title_en = _clean_optional_text(data.get("title_en"))
    title_kn = _clean_optional_text(data.get("title_kn"))
    description_en = _clean_optional_text(data.get("description_en"))
    description_kn = _clean_optional_text(data.get("description_kn"))
    location = _clean_optional_text(data.get("location"))

    if not title_en:
        errors["title_en"] = "Event title in English is required."
    elif len(title_en) > 200:
        errors["title_en"] = "Event title must be 200 characters or fewer."

    if title_kn and len(title_kn) > 200:
        errors["title_kn"] = "Kannada event title must be 200 characters or fewer."

    if location and len(location) > 255:
        errors["location"] = "Location must be 255 characters or fewer."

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

    raw_start_date = data.get("start_date")
    start_date = _parse_iso_date(raw_start_date)
    if _clean_optional_text(raw_start_date) is None:
        errors["start_date"] = "Start date is required."
    elif start_date is None:
        errors["start_date"] = "Start date must be a valid date in YYYY-MM-DD format."

    raw_end_date = data.get("end_date")
    end_date = None
    if _clean_optional_text(raw_end_date) is not None:
        end_date = _parse_iso_date(raw_end_date)
        if end_date is None:
            errors["end_date"] = "End date must be a valid date in YYYY-MM-DD format."
        elif start_date is not None and end_date < start_date:
            errors["end_date"] = "End date cannot be before start date."

    raw_site = data.get("site_id")
    site_id = None
    if raw_site is not None and str(raw_site).strip() != "":
        if isinstance(raw_site, bool):
            errors["site_id"] = "Site must be a valid ID."
        else:
            try:
                site_id = int(raw_site)
                site = db.session.get(Site, site_id) if site_id >= 1 else None
                if not site or site.status != "approved":
                    errors["site_id"] = "Selected site must be an existing approved site."
            except (TypeError, ValueError):
                errors["site_id"] = "Site must be a valid ID."

    raw_is_festival = data.get("is_festival", False)
    if isinstance(raw_is_festival, bool):
        is_festival = raw_is_festival
    elif isinstance(raw_is_festival, str):
        is_festival = raw_is_festival.strip().lower() in ("true", "1", "yes")
    else:
        is_festival = bool(raw_is_festival)

    cleaned = {
        "title_en": title_en,
        "title_kn": title_kn,
        "description_en": description_en,
        "description_kn": description_kn,
        "district_id": district_id,
        "start_date": start_date,
        "end_date": end_date,
        "location": location,
        "site_id": site_id,
        "is_festival": is_festival,
    }
    return cleaned, errors


@events_bp.get("/events")
def list_approved_events():
    """Return paginated approved events with optional month, district, upcoming, and festival filters."""
    month_start, month_end, month_error = _parse_month_range(request.args.get("month"))
    if month_error:
        return jsonify({"error": month_error}), 400

    district_id, district_error = _parse_optional_filter_id(
        request.args.get("district"), "District"
    )
    if district_error:
        return jsonify({"error": district_error}), 400

    upcoming, upcoming_error = _parse_optional_bool_param(
        request.args.get("upcoming"), "upcoming"
    )
    if upcoming_error:
        return jsonify({"error": upcoming_error}), 400

    festival, festival_error = _parse_optional_bool_param(
        request.args.get("festival"), "festival"
    )
    if festival_error:
        return jsonify({"error": festival_error}), 400

    page = _parse_positive_int(request.args.get("page"), 1)
    per_page = min(
        _parse_positive_int(request.args.get("per_page"), 20), MAX_EVENTS_PER_PAGE
    )

    effective_end_date = func.coalesce(Event.end_date, Event.start_date)
    query = Event.query.filter(Event.status == "approved")

    if district_id is not None:
        query = query.filter(Event.district_id == district_id)

    if month_start is not None and month_end is not None:
        query = query.filter(
            Event.start_date <= month_end,
            effective_end_date >= month_start,
        )

    if upcoming is True:
        query = query.filter(effective_end_date >= date.today())
    elif upcoming is False:
        query = query.filter(effective_end_date < date.today())

    if festival is True:
        query = query.filter(Event.is_festival.is_(True))
    elif festival is False:
        query = query.filter(Event.is_festival.is_(False))

    query = query.order_by(Event.start_date.asc(), Event.id.asc())

    total = query.count()
    pages = math.ceil(total / per_page) if total > 0 else 0
    items = query.offset((page - 1) * per_page).limit(per_page).all()

    return (
        jsonify(
            {
                "items": [event.to_dict() for event in items],
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": pages,
            }
        ),
        200,
    )


@events_bp.get("/events/<int:event_id>")
def get_event_detail(event_id):
    """Return a single approved event, or 404 if missing or not approved."""
    event = db.session.get(Event, event_id)
    if not event or event.status != "approved":
        return jsonify({"error": "Event not found."}), 404

    return jsonify({"event": event.to_dict()}), 200


@events_bp.post("/admin/events")
@role_required("admin")
def create_admin_event():
    """Create an approved event or festival as an administrator."""
    data = request.get_json(silent=True) or {}
    cleaned, errors = _validate_event_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    event = Event(
        title_en=cleaned["title_en"],
        title_kn=cleaned["title_kn"],
        description_en=cleaned["description_en"],
        description_kn=cleaned["description_kn"],
        district_id=cleaned["district_id"],
        start_date=cleaned["start_date"],
        end_date=cleaned["end_date"],
        location=cleaned["location"],
        site_id=cleaned["site_id"],
        is_festival=cleaned["is_festival"],
        status="approved",
        submitted_by=g.current_user.id,
        reviewed_by=g.current_user.id,
    )
    db.session.add(event)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Event created successfully.",
                "event": event.to_dict(),
            }
        ),
        201,
    )


@events_bp.put("/admin/events/<int:event_id>")
@role_required("admin")
def update_admin_event(event_id):
    """Update an existing event as an administrator and refresh updated_at."""
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    data = request.get_json(silent=True) or {}
    cleaned, errors = _validate_event_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "errors": errors}), 400

    event.title_en = cleaned["title_en"]
    event.title_kn = cleaned["title_kn"]
    event.description_en = cleaned["description_en"]
    event.description_kn = cleaned["description_kn"]
    event.district_id = cleaned["district_id"]
    event.start_date = cleaned["start_date"]
    event.end_date = cleaned["end_date"]
    event.location = cleaned["location"]
    event.site_id = cleaned["site_id"]
    event.is_festival = cleaned["is_festival"]
    event.updated_at = datetime.now(timezone.utc)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Event updated successfully.",
                "event": event.to_dict(),
            }
        ),
        200,
    )


@events_bp.delete("/admin/events/<int:event_id>")
@role_required("admin")
def delete_admin_event(event_id):
    """Delete an event as an administrator."""
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    db.session.delete(event)
    db.session.commit()

    return jsonify({"message": "Event deleted successfully."}), 200
