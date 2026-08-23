from pathlib import Path
from uuid import uuid4
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from .database import Base, engine, get_db, settings
from .models import Complaint, ComplaintResponse, ComplaintStatusHistory, Restaurant, User
from .schemas import AdminAction, AuthRequest, RegisterRequest, RestaurantCreate, RestaurantVerification
from .security import create_token, current_user, error, hash_password, require_roles, verify_password

app = FastAPI(title="RestoWatch API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
upload_dir = Path(settings.upload_dir)
upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")


@app.exception_handler(HTTPException)
async def http_error(_, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"success": False, "error": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_error(_, exc: RequestValidationError):
    message = exc.errors()[0].get("msg", "Invalid request")
    return JSONResponse(status_code=422, content={"success": False, "error": message})


@app.on_event("startup")
async def startup():
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)


@app.on_event("shutdown")
async def shutdown():
    await engine.dispose()


def public_user(user: User, include_created=False):
    data = {"id": user.id, "name": user.name, "email": user.email, "role": user.role}
    if include_created:
        data["created_at"] = user.created_at
    return data


def envelope(data):
    return {"success": True, "data": data}


@app.get("/api/health")
async def health():
    return {"success": True, "message": "RestoWatch API is running."}


@app.post("/api/auth/register", status_code=201)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if payload.role not in {"user", "restaurant", "admin"}:
        error("Invalid role specified")
    if await db.scalar(select(User).where(User.email == payload.email)):
        error("Email already in use")
    user = User(name=payload.name, email=payload.email, password_hash=hash_password(payload.password), role=payload.role)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return envelope({"token": create_token(user), "user": public_user(user)})


@app.post("/api/auth/login")
async def login(payload: AuthRequest, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        error("Invalid email or password")
    return envelope({"token": create_token(user), "user": public_user(user)})


@app.get("/api/auth/me")
async def me(user: User = Depends(current_user)):
    return envelope(public_user(user, include_created=True))


@app.get("/api/complaints/restaurants")
async def restaurants(_: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    result = await db.scalars(select(Restaurant).options(selectinload(Restaurant.owner)).order_by(Restaurant.name))
    data = []
    for restaurant in result.all():
        item = restaurant_public(restaurant)
        item["owner"] = public_user(restaurant.owner)
        data.append(item)
    return envelope(data)


@app.post("/api/complaints/restaurants", status_code=201)
async def create_restaurant(payload: RestaurantCreate, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    restaurant = Restaurant(name=payload.name, address=payload.address, owner_id=user.id, verified=user.role == "admin")
    db.add(restaurant)
    await db.commit()
    await db.refresh(restaurant)
    return envelope(restaurant_public(restaurant))


@app.patch("/api/complaints/restaurants/{restaurant_id}/verify")
async def verify_restaurant(restaurant_id: str, payload: RestaurantVerification, _: User = Depends(require_roles("admin")), db: AsyncSession = Depends(get_db)):
    restaurant = await db.get(Restaurant, restaurant_id)
    if not restaurant:
        error("Restaurant not found", 404)
    restaurant.verified = payload.verified
    await db.commit()
    await db.refresh(restaurant)
    return envelope(restaurant_public(restaurant))


async def save_files(files: list[UploadFile]) -> list[str]:
    urls = []
    allowed = {"image/jpeg", "image/png", "image/gif", "image/webp"}
    for file in files:
        if file.content_type not in allowed:
            error("Only image files (jpg, jpeg, png, gif, webp) are allowed!")
        contents = await file.read()
        if len(contents) > 5 * 1024 * 1024:
            error("Uploaded files must be 5MB or smaller")
        filename = f"{uuid4()}{Path(file.filename or '').suffix.lower()}"
        (upload_dir / filename).write_bytes(contents)
        urls.append(f"/uploads/{filename}")
    return urls


async def add_history(db, complaint_id, actor_id, from_status, to_status, notes):
    db.add(ComplaintStatusHistory(complaint_id=complaint_id, actor_id=actor_id, from_status=from_status, to_status=to_status, notes=notes))


@app.post("/api/complaints", status_code=201)
async def create_complaint(restaurant_id: str = Form(...), category: str = Form(...), description: str = Form(...), evidence: list[UploadFile] = File(default=[]), user: User = Depends(require_roles("user")), db: AsyncSession = Depends(get_db)):
    if category not in {"hygiene", "food_quality", "false_advertising", "other"}:
        error("Invalid category")
    restaurant = await db.get(Restaurant, restaurant_id)
    if not restaurant:
        error("Restaurant not found", 404)
    complaint = Complaint(user_id=user.id, restaurant_id=restaurant_id, category=category, description=description, evidence_urls=await save_files(evidence[:5]), status="submitted")
    db.add(complaint)
    await db.flush()
    await add_history(db, complaint.id, user.id, None, "submitted", "Complaint submitted by complainant.")
    await db.commit()
    await db.refresh(complaint)
    return envelope({"id": complaint.id, "user_id": complaint.user_id, "restaurant_id": complaint.restaurant_id, "category": complaint.category,
                     "description": complaint.description, "evidence_urls": complaint.evidence_urls, "status": complaint.status,
                     "created_at": complaint.created_at, "updated_at": complaint.updated_at})


async def complaint_query(db, complaint_id):
    return await db.scalar(select(Complaint).where(Complaint.id == complaint_id).options(selectinload(Complaint.restaurant), selectinload(Complaint.user), selectinload(Complaint.responses), selectinload(Complaint.history).selectinload(ComplaintStatusHistory.actor)))


@app.get("/api/complaints")
async def list_complaints(status: str | None = None, category: str | None = None, restaurant_id: str | None = None, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    query = select(Complaint).options(selectinload(Complaint.restaurant), selectinload(Complaint.user)).order_by(Complaint.created_at.desc())
    if status: query = query.where(Complaint.status == status)
    if category: query = query.where(Complaint.category == category)
    if restaurant_id: query = query.where(Complaint.restaurant_id == restaurant_id)
    if user.role == "user": query = query.where(Complaint.user_id == user.id)
    if user.role == "restaurant": query = query.join(Complaint.restaurant).where(Restaurant.owner_id == user.id)
    result = (await db.scalars(query)).all()
    data = []
    for complaint in result:
        item = {"id": complaint.id, "user_id": complaint.user_id, "restaurant_id": complaint.restaurant_id, "category": complaint.category, "description": complaint.description, "evidence_urls": complaint.evidence_urls, "status": complaint.status, "created_at": complaint.created_at, "updated_at": complaint.updated_at, "restaurant": restaurant_public(complaint.restaurant)}
        if user.role in {"user", "admin"}: item["user"] = public_user(complaint.user)
        data.append(item)
    return envelope(data)


def restaurant_public(restaurant):
    return {"id": restaurant.id, "name": restaurant.name, "address": restaurant.address, "owner_id": restaurant.owner_id,
            "verified": restaurant.verified, "current_rating": restaurant.current_rating, "created_at": restaurant.created_at}


def complaint_public(complaint, include_user=True):
    data = {"id": complaint.id, "user_id": complaint.user_id, "restaurant_id": complaint.restaurant_id,
            "category": complaint.category, "description": complaint.description, "evidence_urls": complaint.evidence_urls,
            "status": complaint.status, "created_at": complaint.created_at, "updated_at": complaint.updated_at,
            "restaurant": restaurant_public(complaint.restaurant),
            "responses": [{"id": item.id, "complaint_id": item.complaint_id, "restaurant_id": item.restaurant_id,
                           "response_text": item.response_text, "evidence_urls": item.evidence_urls, "created_at": item.created_at} for item in complaint.responses],
            "history": [{"id": item.id, "complaint_id": item.complaint_id, "actor_id": item.actor_id, "from_status": item.from_status,
                         "to_status": item.to_status, "notes": item.notes, "created_at": item.created_at,
                         "actor": public_user(item.actor)} for item in sorted(complaint.history, key=lambda row: row.created_at)]}
    if include_user:
        data["user"] = public_user(complaint.user)
    return data


@app.get("/api/complaints/{complaint_id}")
async def get_complaint(complaint_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    complaint = await complaint_query(db, complaint_id)
    if not complaint:
        error("Complaint not found", 404)
    if user.role == "user" and complaint.user_id != user.id:
        error("Access denied to this complaint", 403)
    if user.role == "restaurant" and complaint.restaurant.owner_id != user.id:
        error("Access denied to this complaint", 403)
    if user.role == "restaurant" and complaint.status == "submitted":
        complaint.status = "under_review"
        await add_history(db, complaint.id, user.id, "submitted", "under_review", "Under review (First viewed by restaurant owner).")
        await db.commit()
        complaint = await complaint_query(db, complaint_id)
    data = complaint_public(complaint, include_user=user.role != "restaurant")
    if user.role == "restaurant":
        data["user_id"] = "anonymized"
    return envelope(data)


@app.patch("/api/complaints/{complaint_id}/cancel")
async def cancel_complaint(complaint_id: str, user: User = Depends(require_roles("user")), db: AsyncSession = Depends(get_db)):
    complaint = await db.get(Complaint, complaint_id)
    if not complaint:
        error("Complaint not found", 404)
    if complaint.user_id != user.id:
        error("Only the complainant can cancel this complaint", 403)
    if complaint.status != "submitted":
        error('Complaints can only be cancelled while in "submitted" status')
    await add_history(db, complaint.id, user.id, "submitted", "cancelled", "Complaint cancelled by complainant.")
    await add_history(db, complaint.id, user.id, "cancelled", "closed", "Complaint closed automatically upon cancellation.")
    complaint.status = "closed"
    await db.commit()
    return envelope({"id": complaint.id, "user_id": complaint.user_id, "restaurant_id": complaint.restaurant_id, "category": complaint.category,
                     "description": complaint.description, "evidence_urls": complaint.evidence_urls, "status": complaint.status,
                     "created_at": complaint.created_at, "updated_at": complaint.updated_at})


@app.post("/api/complaints/{complaint_id}/response", status_code=201)
async def respond(complaint_id: str, response_text: str = Form(...), evidence: list[UploadFile] = File(default=[]), user: User = Depends(require_roles("restaurant")), db: AsyncSession = Depends(get_db)):
    complaint = await db.scalar(select(Complaint).where(Complaint.id == complaint_id).options(selectinload(Complaint.restaurant)))
    if not complaint:
        error("Complaint not found", 404)
    if complaint.restaurant.owner_id != user.id:
        error("Only the restaurant owner can respond", 403)
    if await db.scalar(select(ComplaintResponse).where(ComplaintResponse.complaint_id == complaint_id)):
        error("You have already submitted a response for this complaint.")
    response = ComplaintResponse(complaint_id=complaint_id, restaurant_id=complaint.restaurant_id, response_text=response_text, evidence_urls=await save_files(evidence[:5]))
    db.add(response)
    if complaint.status == "submitted":
        await add_history(db, complaint.id, user.id, "submitted", "under_review", "Under review (Response submitted by restaurant).")
        complaint.status = "under_review"
    else:
        await add_history(db, complaint.id, user.id, complaint.status, complaint.status, "Restaurant owner submitted a response.")
    await db.commit()
    await db.refresh(response)
    return envelope({"id": response.id, "complaint_id": response.complaint_id, "restaurant_id": response.restaurant_id,
                     "response_text": response.response_text, "evidence_urls": response.evidence_urls, "created_at": response.created_at})


@app.patch("/api/complaints/{complaint_id}/action")
async def admin_action(complaint_id: str, payload: AdminAction, user: User = Depends(require_roles("admin")), db: AsyncSession = Depends(get_db)):
    if payload.action not in {"dismissed", "action_taken", "cancelled"}:
        error("Invalid action")
    complaint = await db.get(Complaint, complaint_id)
    if not complaint:
        error("Complaint not found", 404)
    if complaint.status == "closed":
        error("Cannot take action on a closed complaint")
    old_status = complaint.status
    await add_history(db, complaint.id, user.id, old_status, payload.action, payload.notes)
    await add_history(db, complaint.id, user.id, payload.action, "closed", "Complaint closed automatically following inspector decision.")
    complaint.status = "closed"
    await db.commit()
    return envelope({"id": complaint.id, "user_id": complaint.user_id, "restaurant_id": complaint.restaurant_id, "category": complaint.category,
                     "description": complaint.description, "evidence_urls": complaint.evidence_urls, "status": complaint.status,
                     "created_at": complaint.created_at, "updated_at": complaint.updated_at})


@app.get("/api/complaints/restaurants/{restaurant_id}/history")
async def restaurant_history(restaurant_id: str, _: User = Depends(require_roles("admin")), db: AsyncSession = Depends(get_db)):
    restaurant = await db.scalar(select(Restaurant).where(Restaurant.id == restaurant_id).options(selectinload(Restaurant.complaints).selectinload(Complaint.user), selectinload(Restaurant.complaints).selectinload(Complaint.history)))
    if not restaurant:
        error("Restaurant not found", 404)
    data = restaurant_public(restaurant)
    data["complaints"] = [{"id": item.id, "user_id": item.user_id, "restaurant_id": item.restaurant_id, "category": item.category,
                           "description": item.description, "evidence_urls": item.evidence_urls, "status": item.status,
                           "created_at": item.created_at, "updated_at": item.updated_at, "user": public_user(item.user),
                           "history": [{"id": row.id, "complaint_id": row.complaint_id, "actor_id": row.actor_id,
                                        "from_status": row.from_status, "to_status": row.to_status, "notes": row.notes, "created_at": row.created_at} for row in item.history]} for item in restaurant.complaints]
    return envelope(data)
