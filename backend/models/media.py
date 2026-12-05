"""Media model matching the media table in schema.sql."""

from extensions import db


class Media(db.Model):
    """Uploaded photo or media item linked to a site or other parent entity."""

    __tablename__ = "media"

    id = db.Column(db.Integer, primary_key=True)
    parent_type = db.Column(db.String(20), nullable=False, default="site")
    parent_id = db.Column(db.Integer, nullable=False)
    media_type = db.Column(db.String(20), nullable=False, default="image")
    file_path = db.Column(db.Text, nullable=True)
    url = db.Column(db.Text, nullable=True)
    title_en = db.Column(db.String(200), nullable=True)
    title_kn = db.Column(db.String(200), nullable=True)
    year = db.Column(db.String(20), nullable=True)
    source = db.Column(db.String(255), nullable=True)
    contributor_name = db.Column(db.String(150), nullable=True)
    licence = db.Column(db.String(100), nullable=True)
    consent_given = db.Column(db.Boolean, nullable=False, default=False)
    is_cover = db.Column(db.Boolean, nullable=False, default=False)
    status = db.Column(db.String(20), nullable=False, default="pending")
    uploaded_by = db.Column(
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

    def to_dict(self, include_moderation=False):
        """Serialize media record for API responses."""
        data = {
            "id": self.id,
            "parent_type": self.parent_type,
            "parent_id": self.parent_id,
            "media_type": self.media_type,
            "file_path": self.file_path,
            "url": self.url or (f"/api/uploads/{self.file_path}" if self.file_path else None),
            "title_en": self.title_en,
            "title_kn": self.title_kn,
            "is_cover": self.is_cover,
            "uploaded_by": self.uploaded_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_moderation:
            data["status"] = self.status
            data["reject_reason"] = self.reject_reason
            data["reviewed_by"] = self.reviewed_by
        return data
