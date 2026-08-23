from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    email: EmailStr
    role: str
    created_at: datetime | None = None


class AuthRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class RegisterRequest(AuthRequest):
    name: str = Field(min_length=1)
    role: str = "user"


class RestaurantCreate(BaseModel):
    name: str = Field(min_length=1)
    address: str = Field(min_length=1)


class RestaurantVerification(BaseModel):
    verified: bool


class ComplaintCreate(BaseModel):
    restaurant_id: str
    category: str
    description: str = Field(min_length=1)


class AdminAction(BaseModel):
    action: str
    notes: str = Field(min_length=1)


class ComplaintResponseCreate(BaseModel):
    response_text: str = Field(min_length=1)
