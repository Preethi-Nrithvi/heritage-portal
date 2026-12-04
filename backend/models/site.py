"""Site, District, and Category models matching schema.sql."""

from extensions import db

VALID_SITE_STATUSES = ("pending", "approved", "rejected")


class District(db.Model):
    """Karnataka district with bilingual English and Kannada names."""

    __tablename__ = "districts"

    id = db.Column(db.Integer, primary_key=True)
    name_en = db.Column(db.String(100), nullable=False, unique=True)
    name_kn = db.Column(db.String(100), nullable=False)

    def to_dict(self):
        """Serialize district to dictionary."""
        return {
            "id": self.id,
            "name_en": self.name_en,
            "name_kn": self.name_kn,
        }


class Category(db.Model):
    """Heritage or module category with bilingual English and Kannada names."""

    __tablename__ = "categories"
    __table_args__ = (
        db.UniqueConstraint("name_en", "module", name="uq_categories_name_en_module"),
    )

    id = db.Column(db.Integer, primary_key=True)
    name_en = db.Column(db.String(100), nullable=False)
    name_kn = db.Column(db.String(100), nullable=False)
    module = db.Column(db.String(30), nullable=False, default="heritage")

    def to_dict(self):
        """Serialize category to dictionary."""
        return {
            "id": self.id,
            "name_en": self.name_en,
            "name_kn": self.name_kn,
            "module": self.module,
        }


class Site(db.Model):
    """Heritage site profile matching the sites table in schema.sql."""

    __tablename__ = "sites"

    id = db.Column(db.Integer, primary_key=True)
    name_en = db.Column(db.String(200), nullable=False)
    name_kn = db.Column(db.String(200), nullable=True)
    short_desc_en = db.Column(db.Text, nullable=False)
    short_desc_kn = db.Column(db.Text, nullable=True)
    history_en = db.Column(db.Text, nullable=True)
    history_kn = db.Column(db.Text, nullable=True)
    category_id = db.Column(
        db.Integer,
        db.ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    district_id = db.Column(
        db.Integer,
        db.ForeignKey("districts.id", ondelete="RESTRICT"),
        nullable=False,
    )
    latitude = db.Column(db.Numeric(9, 6), nullable=True)
    longitude = db.Column(db.Numeric(9, 6), nullable=True)
    address = db.Column(db.Text, nullable=True)
    era_or_year = db.Column(db.String(100), nullable=True)
    maps_link = db.Column(db.Text, nullable=True)
    is_famous = db.Column(db.Boolean, nullable=False, default=False)
    cover_media_id = db.Column(db.Integer, nullable=True)
    view_count = db.Column(db.Integer, nullable=False, default=0)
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

    category = db.relationship("Category", lazy="joined")
    district = db.relationship("District", lazy="joined")
    submitter = db.relationship("User", foreign_keys=[submitted_by], lazy="joined")

    def to_dict(self):
        """Serialize site profile with nested district and category details."""
        return {
            "id": self.id,
            "name_en": self.name_en,
            "name_kn": self.name_kn,
            "short_desc_en": self.short_desc_en,
            "short_desc_kn": self.short_desc_kn,
            "description_en": self.short_desc_en,
            "description_kn": self.short_desc_kn,
            "history_en": self.history_en,
            "history_kn": self.history_kn,
            "category_id": self.category_id,
            "district_id": self.district_id,
            "category": self.category.to_dict() if self.category else None,
            "district": self.district.to_dict() if self.district else None,
            "latitude": float(self.latitude) if self.latitude is not None else None,
            "longitude": float(self.longitude) if self.longitude is not None else None,
            "address": self.address,
            "era_or_year": self.era_or_year,
            "maps_link": self.maps_link,
            "is_famous": self.is_famous,
            "cover_media_id": self.cover_media_id,
            "view_count": self.view_count,
            "status": self.status,
            "submitted_by": self.submitted_by,
            "submitter_name": self.submitter.name if self.submitter else None,
            "reviewed_by": self.reviewed_by,
            "reject_reason": self.reject_reason,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
