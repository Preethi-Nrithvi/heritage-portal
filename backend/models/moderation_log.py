"""ModerationLog model matching the moderation_log table in schema.sql."""

from extensions import db

VALID_MODERATION_ACTIONS = ("approved", "rejected", "edited")


class ModerationLog(db.Model):
    """Audit trail entry for admin approvals and rejections."""

    __tablename__ = "moderation_log"

    id = db.Column(db.Integer, primary_key=True)
    item_type = db.Column(db.String(20), nullable=False)
    item_id = db.Column(db.Integer, nullable=False)
    action = db.Column(db.String(20), nullable=False)
    reason = db.Column(db.Text, nullable=True)
    moderator_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        server_default=db.func.now(),
    )

    def to_dict(self):
        """Serialize moderation log entry to dictionary."""
        return {
            "id": self.id,
            "item_type": self.item_type,
            "item_id": self.item_id,
            "action": self.action,
            "reason": self.reason,
            "moderator_id": self.moderator_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
