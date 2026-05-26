"""
HackTrack Backend — SQLAlchemy Declarative Base
All models must import and inherit from this Base.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared declarative base for all SQLAlchemy models."""
    pass
