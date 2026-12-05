"""Event model matching the events table in schema.sql."""

from extensions import db

VALID_EVENT_STATUSES = ("pending", "approved", "rejected")


class Event(db.Model):
    """Cultural event or festival matching the events table in schema.sql."""

    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    title_en = db.Column(db.String(200), nullable=False)
    title_kn = db.Column(db.String(200), nullable=True)
    description_en = db.Column(db.Text, nullable=True)
    description_kn = db.Column(db.Text, nullable=True)
    district_id = db.Column(
        db.Integer,
        db.ForeignKey("districts.id", ondelete="RESTRICT"),
        nullable=False,
    )
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=True)
    location = db.Column(db.String(255), nullable=True)
    site_id = db.Column(
        db.Integer,
        db.ForeignKey("sites.id", ondelete="SET NULL"),
        nullable=True,
    )
    is_festival = db.Column(db.Boolean, nullable=False, default=False)
    status = db.Column(db.String(20), nullable=False, default="pending")
    submitted_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reject_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        server_default=db.func.now(),
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        server_default=db.func.now(),
        onupdate=db.func.now(),
    )

    district = db.relationship("District", lazy="joined")
    site = db.relationship("Site", lazy="joined")

    def to_dict(self):
        """Serialize event with nested district and optional approved site summary."""
        site_summary = None
        if self.site and self.site.status == "approved":
            site_summary = {
                "id": self.site.id,
                "name_en": self.site.name_en,
                "name_kn": self.site.name_kn,
            }

        return {
            "id": self.id,
            "title_en": self.title_en,
            "title_kn": self.title_kn,
            "description_en": self.description_en,
            "description_kn": self.description_kn,
            "district_id": self.district_id,
            "district": self.district.to_dict() if self.district else None,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date": self.end_date.isoformat() if self.end_date else None,
            "location": self.location,
            "site_id": self.site_id,
            "site": site_summary,
            "is_festival": self.is_festival,
            "status": self.status,
            "submitted_by": self.submitted_by,
            "reviewed_by": self.reviewed_by,
            "reject_reason": self.reject_reason,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
