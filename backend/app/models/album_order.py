from sqlalchemy import JSON, Column, DateTime, String, func

from app.database import Base


class AlbumOrder(Base):
    """The order a section's albums are listed in, as dragged by the admin.
    A section without a row uses the site's default, most recent first."""

    __tablename__ = "album_orders"
    category = Column(String(50), primary_key=True)
    albums = Column(JSON, nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
