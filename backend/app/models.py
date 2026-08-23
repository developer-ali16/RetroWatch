from datetime import datetime
from uuid import uuid4
from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def uuid_column() -> Mapped[str]:
    return mapped_column(String, primary_key=True, default=lambda: str(uuid4()))


class User(Base):
    __tablename__ = "User"
    id: Mapped[str] = uuid_column()
    name: Mapped[str] = mapped_column(String)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    restaurants: Mapped[list["Restaurant"]] = relationship(back_populates="owner")
    complaints: Mapped[list["Complaint"]] = relationship(back_populates="user")
    status_histories: Mapped[list["ComplaintStatusHistory"]] = relationship(back_populates="actor")


class Restaurant(Base):
    __tablename__ = "Restaurant"
    id: Mapped[str] = uuid_column()
    name: Mapped[str] = mapped_column(String)
    address: Mapped[str] = mapped_column(String)
    owner_id: Mapped[str] = mapped_column(ForeignKey('"User".id'))
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    current_rating: Mapped[str | None] = mapped_column(String, default="N/A")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    owner: Mapped[User] = relationship(back_populates="restaurants")
    complaints: Mapped[list["Complaint"]] = relationship(back_populates="restaurant")
    responses: Mapped[list["ComplaintResponse"]] = relationship(back_populates="restaurant")


class Complaint(Base):
    __tablename__ = "Complaint"
    id: Mapped[str] = uuid_column()
    user_id: Mapped[str] = mapped_column(ForeignKey('"User".id'))
    restaurant_id: Mapped[str] = mapped_column(ForeignKey('"Restaurant".id'))
    category: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(Text)
    evidence_urls: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    status: Mapped[str] = mapped_column(String, default="submitted")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    user: Mapped[User] = relationship(back_populates="complaints")
    restaurant: Mapped[Restaurant] = relationship(back_populates="complaints")
    responses: Mapped[list["ComplaintResponse"]] = relationship(back_populates="complaint")
    history: Mapped[list["ComplaintStatusHistory"]] = relationship(back_populates="complaint")


class ComplaintResponse(Base):
    __tablename__ = "ComplaintResponse"
    id: Mapped[str] = uuid_column()
    complaint_id: Mapped[str] = mapped_column(ForeignKey('"Complaint".id'))
    restaurant_id: Mapped[str] = mapped_column(ForeignKey('"Restaurant".id'))
    response_text: Mapped[str] = mapped_column(Text)
    evidence_urls: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    complaint: Mapped[Complaint] = relationship(back_populates="responses")
    restaurant: Mapped[Restaurant] = relationship(back_populates="responses")


class ComplaintStatusHistory(Base):
    __tablename__ = "ComplaintStatusHistory"
    id: Mapped[str] = uuid_column()
    complaint_id: Mapped[str] = mapped_column(ForeignKey('"Complaint".id'))
    actor_id: Mapped[str] = mapped_column(ForeignKey('"User".id'))
    from_status: Mapped[str | None] = mapped_column(String, nullable=True)
    to_status: Mapped[str] = mapped_column(String)
    notes: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    complaint: Mapped[Complaint] = relationship(back_populates="history")
    actor: Mapped[User] = relationship(back_populates="status_histories")
