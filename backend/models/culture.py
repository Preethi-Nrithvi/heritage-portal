"""CultureEntry model matching the culture_entries table in migration 006."""

from extensions import db

VALID_CULTURE_TYPES = ("food", "dance", "folk_art", "belief")
VALID_CULTURE_STATUSES = ("pending", "approved", "rejected")
EDITABLE_CULTURE_FIELDS = (
    "type",
    "title_en",
    "title_kn",
    "description_en",
    "description_kn",
    "district_id",
    "ingredients",
    "source",
)


class CultureEntry(db.Model):
    """Cultural entry (food, dance, folk_art, or belief) for Karnataka Heritage Portal."""

    __tablename__ = "culture_entries"

    id = db.Column(db.Integer, primary_key=True)
    type = db.Column(db.String(20), nullable=False)
    title_en = db.Column(db.String(200), nullable=False)
    title_kn = db.Column(db.String(200), nullable=True)
    description_en = db.Column(db.Text, nullable=False)
    description_kn = db.Column(db.Text, nullable=True)
    district_id = db.Column(
        db.Integer,
        db.ForeignKey("districts.id", ondelete="RESTRICT"),
        nullable=False,
    )
    ingredients = db.Column(db.Text, nullable=True)
    source = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="pending")
    reject_reason = db.Column(db.Text, nullable=True)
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
    submitter = db.relationship("User", foreign_keys=[submitted_by], lazy="joined")

    def to_dict(self):
        """Serialize culture entry with nested district details."""
        return {
            "id": self.id,
            "type": self.type,
            "title_en": self.title_en,
            "title_kn": self.title_kn,
            "description_en": self.description_en,
            "description_kn": self.description_kn,
            "district_id": self.district_id,
            "district": self.district.to_dict() if self.district else None,
            "ingredients": self.ingredients,
            "source": self.source,
            "status": self.status,
            "reject_reason": self.reject_reason,
            "submitted_by": self.submitted_by,
            "submitter_name": self.submitter.name if self.submitter else None,
            "reviewed_by": self.reviewed_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
