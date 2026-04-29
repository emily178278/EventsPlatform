from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Query
from fastapi.responses import StreamingResponse, HTMLResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, model_validator
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import hashlib
import io
import csv
import base64
import asyncio
import resend
import re
import unicodedata
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Initialize Resend
resend.api_key = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
WOOCOMMERCE_API_SECRET = os.environ.get('WOOCOMMERCE_API_SECRET', '')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class LocationModel(BaseModel):
    title: str = ""
    subtitle: str = ""

class RegistryItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    url: str = ""
    description: str = ""

class CustomQuestion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question: str
    required: bool = False

class EventCreate(BaseModel):
    name: str
    date: str
    time: str
    location: LocationModel
    password: Optional[str] = None
    creator_email: str = ""
    language: str = "en"
    registry: List[RegistryItem] = []
    invitation_image: str = ""  # Base64 or URL
    couple_names: str = ""
    congratulations_message: str = "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión."
    decline_message: str = "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!"
    background_music: str = ""  # Base64 audio file
    custom_questions: List[CustomQuestion] = []

class EventUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[str] = None
    time: Optional[str] = None
    location: Optional[LocationModel] = None
    password: Optional[str] = None
    registry: Optional[List[RegistryItem]] = None
    invitation_image: Optional[str] = None
    couple_names: Optional[str] = None
    congratulations_message: Optional[str] = None
    decline_message: Optional[str] = None
    background_music: Optional[str] = None
    custom_questions: Optional[List[CustomQuestion]] = None
    language: Optional[str] = None

class Event(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    slug: str = ""
    name: str
    date: str
    time: str
    location: LocationModel
    password_hash: str = ""
    has_password: bool = False
    creator_email: str = ""
    registry: List[RegistryItem] = []
    invitation_image: str = ""
    couple_names: str = ""
    congratulations_message: str = "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión."
    decline_message: str = "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!"
    background_music: str = ""
    custom_questions: List[CustomQuestion] = []
    language: str = "en"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    @model_validator(mode='after')
    def compute_has_password(self):
        if self.password_hash:
            self.has_password = True
        return self

class GuestCreate(BaseModel):
    name: str
    email: str = ""
    phone: str = ""
    notes: str = ""
    max_guests: int = 1

class GuestUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    max_guests: Optional[int] = None

class Guest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_id: str
    name: str
    email: str = ""
    phone: str = ""
    notes: str = ""
    max_guests: int = 1
    unique_link: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    rsvp_status: str = "unsent"  # unsent, pending, confirmed, declined
    confirmed_guests: int = 0
    congratulations_response: str = ""
    question_answers: dict = {}
    responded_at: Optional[str] = None

class RSVPRequest(BaseModel):
    attending: bool
    num_guests: int = 1
    message: str = ""
    question_answers: dict = {}

class PasswordVerify(BaseModel):
    password: str

class CSVImportData(BaseModel):
    csv_content: str

# ==================== ACCESS TOKEN MODELS ====================

class AccessToken(BaseModel):
    model_config = ConfigDict(extra="ignore")
    token: str = Field(default_factory=lambda: secrets.token_urlsafe(16))
    order_id: str = ""
    customer_email: str = ""
    customer_name: str = ""
    status: str = "active"  # active, used, expired
    event_id: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    expires_at: str = Field(default_factory=lambda: (datetime.now(timezone.utc) + timedelta(days=30)).isoformat())

class TokenGenerateRequest(BaseModel):
    order_id: str = ""
    customer_email: str = ""
    customer_name: str = ""
    api_secret: str

# ==================== HELPER FUNCTIONS ====================

EMAIL_TRANSLATIONS = {
    "en": {
        "you_are_invited_to": "You are invited to",
        "dear": "Dear",
        "rsvp_prompt": "You are cordially invited to celebrate with us. Please confirm your attendance by clicking the button below.",
        "view_invitation": "View Invitation & RSVP",
        "event_ready": "Your event is ready!",
        "event_created": "Your event <strong>{name}</strong> has been successfully created.",
        "dashboard_info": "This is your event dashboard link &mdash; save it so you can come back anytime to manage your event, track RSVPs, and make updates:",
        "go_to_dashboard": "Go to Event Dashboard",
        "help_contact": "If you need any help, don't hesitate to contact us at",
        "email_subject_invite": "You're Invited: {name}",
        "email_subject_ready": "Your event is ready: {name}",
        "with_love": "With love",
    },
    "es": {
        "you_are_invited_to": "Estás invitado/a a",
        "dear": "Querido/a",
        "rsvp_prompt": "Estás cordialmente invitado/a a celebrar con nosotros. Por favor confirma tu asistencia haciendo click en el botón de abajo.",
        "view_invitation": "Ver Invitación y Confirmar",
        "event_ready": "¡Tu evento está listo!",
        "event_created": "Tu evento <strong>{name}</strong> ha sido creado exitosamente.",
        "dashboard_info": "Este es el link de tu panel de evento &mdash; guárdalo para que puedas volver en cualquier momento a gestionar tu evento, ver las confirmaciones y hacer cambios:",
        "go_to_dashboard": "Ir al Panel del Evento",
        "help_contact": "Si necesitas ayuda, no dudes en contactarnos en",
        "email_subject_invite": "Estás Invitado/a: {name}",
        "email_subject_ready": "Tu evento está listo: {name}",
        "with_love": "Con cariño",
    }
}

def get_t(lang: str) -> dict:
    return EMAIL_TRANSLATIONS.get(lang, EMAIL_TRANSLATIONS["en"])

def generate_slug(text: str) -> str:
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode('ascii')
    text = text.lower().strip()
    text = re.sub(r'[^a-z0-9\s-]', '', text)
    text = re.sub(r'[\s]+', '-', text)
    text = re.sub(r'-+', '-', text)
    text = text.strip('-')
    return text or 'event'

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed

# ==================== EVENT ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "API de Eventos Sin Papel"}

# ==================== ACCESS TOKENS ====================

@api_router.post("/tokens/generate")
async def generate_access_token(data: TokenGenerateRequest):
    if data.api_secret != WOOCOMMERCE_API_SECRET:
        raise HTTPException(status_code=403, detail="Invalid API secret")
    
    token = AccessToken(
        order_id=data.order_id,
        customer_email=data.customer_email,
        customer_name=data.customer_name
    )
    doc = token.model_dump()
    await db.access_tokens.insert_one(doc)
    
    return {
        "success": True,
        "token": token.token,
        "create_url": f"/create/{token.token}",
        "expires_at": token.expires_at
    }

@api_router.get("/tokens/{token}/validate")
async def validate_token(token: str):
    token_doc = await db.access_tokens.find_one({"token": token}, {"_id": 0})
    if not token_doc:
        return {"valid": False, "reason": "Token not found"}
    
    if token_doc["status"] == "used":
        return {"valid": False, "reason": "This link has already been used to create an event", "event_id": token_doc.get("event_id", "")}
    
    if datetime.fromisoformat(token_doc["expires_at"]) < datetime.now(timezone.utc):
        await db.access_tokens.update_one({"token": token}, {"$set": {"status": "expired"}})
        return {"valid": False, "reason": "This link has expired"}
    
    return {
        "valid": True,
        "customer_email": token_doc.get("customer_email", ""),
        "customer_name": token_doc.get("customer_name", ""),
        "order_id": token_doc.get("order_id", "")
    }

@api_router.post("/tokens/{token}/consume")
async def consume_token(token: str, event_id: str = ""):
    token_doc = await db.access_tokens.find_one({"token": token}, {"_id": 0})
    if not token_doc:
        raise HTTPException(status_code=404, detail="Token not found")
    
    if token_doc["status"] == "used":
        raise HTTPException(status_code=400, detail="Token already used")
    
    await db.access_tokens.update_one(
        {"token": token},
        {"$set": {"status": "used", "event_id": event_id}}
    )
    return {"success": True}

# ==================== EVENT ROUTES ====================

@api_router.post("/events", response_model=Event)
async def create_event(event_data: EventCreate):
    pwd_hash = ""
    has_pwd = False
    if event_data.password:
        pwd_hash = hash_password(event_data.password)
        has_pwd = True

    slug_source = event_data.couple_names or event_data.name
    base_slug = generate_slug(slug_source)
    slug = base_slug
    counter = 2
    while await db.events.find_one({"slug": slug}):
        slug = f"{base_slug}-{counter}"
        counter += 1

    event = Event(
        name=event_data.name,
        slug=slug,
        date=event_data.date,
        time=event_data.time,
        location=event_data.location,
        password_hash=pwd_hash,
        has_password=has_pwd,
        creator_email=event_data.creator_email,
        language=event_data.language,
        registry=event_data.registry,
        invitation_image=event_data.invitation_image,
        couple_names=event_data.couple_names,
        congratulations_message=event_data.congratulations_message,
        decline_message=event_data.decline_message,
        background_music=event_data.background_music,
        custom_questions=event_data.custom_questions
    )
    doc = event.model_dump()
    await db.events.insert_one(doc)
    return event

@api_router.get("/events", response_model=List[Event])
async def get_events():
    events = await db.events.find({}, {"_id": 0}).to_list(1000)
    # Auto-migrate: generate slugs for events that don't have one
    for event_data in events:
        if not event_data.get("slug"):
            slug_source = event_data.get("couple_names") or event_data.get("name", "event")
            base_slug = generate_slug(slug_source)
            slug = base_slug
            counter = 2
            while await db.events.find_one({"slug": slug}):
                slug = f"{base_slug}-{counter}"
                counter += 1
            await db.events.update_one({"id": event_data["id"]}, {"$set": {"slug": slug}})
            event_data["slug"] = slug
    return events

@api_router.get("/events/by-slug/{slug}", response_model=Event)
async def get_event_by_slug(slug: str):
    event = await db.events.find_one({"slug": slug}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    return event

@api_router.get("/events/{event_id}", response_model=Event)
async def get_event(event_id: str):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    return event

@api_router.put("/events/{event_id}", response_model=Event)
async def update_event(event_id: str, event_data: EventUpdate):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    
    update_dict = {}
    for key, value in event_data.model_dump(exclude_unset=True).items():
        if value is not None:
            if key == "password":
                if value:
                    update_dict["password_hash"] = hash_password(value)
                    update_dict["has_password"] = True
            elif key == "location":
                update_dict["location"] = value
            else:
                update_dict[key] = value
    
    if "couple_names" in update_dict or "name" in update_dict:
        new_couple = update_dict.get("couple_names", event.get("couple_names", ""))
        new_name = update_dict.get("name", event.get("name", ""))
        slug_source = new_couple or new_name
        base_slug = generate_slug(slug_source)
        slug = base_slug
        counter = 2
        while True:
            existing = await db.events.find_one({"slug": slug})
            if not existing or existing.get("id") == event_id:
                break
            slug = f"{base_slug}-{counter}"
            counter += 1
        update_dict["slug"] = slug

    if update_dict:
        await db.events.update_one({"id": event_id}, {"$set": update_dict})
    
    updated_event = await db.events.find_one({"id": event_id}, {"_id": 0})
    return updated_event

@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str):
    result = await db.events.delete_one({"id": event_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    # Also delete all guests for this event
    await db.guests.delete_many({"event_id": event_id})
    return {"message": "Evento eliminado exitosamente"}

@api_router.post("/events/{event_id}/verify-password")
async def verify_event_password(event_id: str, data: PasswordVerify):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    
    if not event.get("has_password", bool(event.get("password_hash"))):
        return {"valid": True}
    
    if verify_password(data.password, event.get("password_hash", "")):
        return {"valid": True}
    return {"valid": False}

# ==================== GUEST ROUTES ====================

@api_router.post("/events/{event_id}/guests", response_model=Guest)
async def create_guest(event_id: str, guest_data: GuestCreate):
    event = await db.events.find_one({"id": event_id})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    
    guest = Guest(
        event_id=event_id,
        name=guest_data.name,
        email=guest_data.email,
        phone=guest_data.phone,
        notes=guest_data.notes,
        max_guests=guest_data.max_guests
    )
    doc = guest.model_dump()
    await db.guests.insert_one(doc)
    return guest

@api_router.get("/events/{event_id}/guests", response_model=List[Guest])
async def get_guests(event_id: str, status: Optional[str] = Query(None)):
    query = {"event_id": event_id}
    if status and status != "all":
        query["rsvp_status"] = status
    guests = await db.guests.find(query, {"_id": 0}).to_list(1000)
    return guests

@api_router.get("/events/{event_id}/guests/{guest_id}", response_model=Guest)
async def get_guest(event_id: str, guest_id: str):
    guest = await db.guests.find_one({"id": guest_id, "event_id": event_id}, {"_id": 0})
    if not guest:
        raise HTTPException(status_code=404, detail="Invitado no encontrado")
    return guest

@api_router.put("/events/{event_id}/guests/{guest_id}", response_model=Guest)
async def update_guest(event_id: str, guest_id: str, guest_data: GuestUpdate):
    guest = await db.guests.find_one({"id": guest_id, "event_id": event_id})
    if not guest:
        raise HTTPException(status_code=404, detail="Invitado no encontrado")
    
    update_dict = guest_data.model_dump(exclude_unset=True)
    if update_dict:
        await db.guests.update_one({"id": guest_id}, {"$set": update_dict})
    
    updated_guest = await db.guests.find_one({"id": guest_id}, {"_id": 0})
    return updated_guest

@api_router.delete("/events/{event_id}/guests/{guest_id}")
async def delete_guest(event_id: str, guest_id: str):
    result = await db.guests.delete_one({"id": guest_id, "event_id": event_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Invitado no encontrado")
    return {"message": "Invitado eliminado exitosamente"}

@api_router.post("/events/{event_id}/guests/{guest_id}/mark-sent")
async def mark_guest_sent(event_id: str, guest_id: str):
    guest = await db.guests.find_one({"id": guest_id, "event_id": event_id}, {"_id": 0})
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")
    if guest.get("rsvp_status") == "unsent":
        await db.guests.update_one(
            {"id": guest_id, "event_id": event_id},
            {"$set": {"rsvp_status": "pending"}}
        )
    return {"success": True}

# ==================== PUBLIC INVITATION ROUTES ====================

@api_router.get("/i/{unique_link}", response_class=HTMLResponse)
async def invitation_og_redirect(unique_link: str):
    guest = await db.guests.find_one({"unique_link": unique_link}, {"_id": 0})
    event = None
    if guest:
        event = await db.events.find_one({"id": guest["event_id"]}, {"_id": 0, "password_hash": 0})
    
    title = event.get("name", "You're Invited") if event else "You're Invited"
    couple = event.get("couple_names", "") if event else ""
    event_id = event.get("id", "") if event else ""
    
    # Use event image endpoint if image exists, otherwise logo
    has_image = bool(event.get("invitation_image")) if event else False
    og_image = f"https://events-dashboard.snapdigital.com.au/api/events/{event_id}/image" if has_image else "https://events-dashboard.snapdigital.com.au/logo-snapevents.png"
    
    og_description = f"{couple} - You're invited! Open to view your invitation and RSVP." if couple else "You're invited! Open to view your invitation and RSVP."
    
    frontend_url = f"/invitation/{unique_link}"
    
    html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{og_description}" />
    <meta property="og:image" content="{og_image}" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="{title}" />
    <meta name="twitter:description" content="{og_description}" />
    <meta name="twitter:image" content="{og_image}" />
    <meta http-equiv="refresh" content="0;url={frontend_url}" />
    <title>{title}</title>
</head>
<body style="margin:0;padding:0;">
    <script>window.location.href = "{frontend_url}";</script>
</body>
</html>"""
    return HTMLResponse(content=html)

@api_router.get("/events/{event_id}/image")
async def get_event_image(event_id: str):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event or not event.get("invitation_image"):
        raise HTTPException(status_code=404, detail="Image not found")
    
    image_data = event["invitation_image"]
    if image_data.startswith("data:"):
        header, encoded = image_data.split(",", 1)
        mime_type = header.split(":")[1].split(";")[0]
        image_bytes = base64.b64decode(encoded)
        return StreamingResponse(io.BytesIO(image_bytes), media_type=mime_type)
    
    raise HTTPException(status_code=404, detail="Image not found")

@api_router.get("/invitation/{unique_link}")
async def get_invitation(unique_link: str):
    guest = await db.guests.find_one({"unique_link": unique_link}, {"_id": 0})
    if not guest:
        raise HTTPException(status_code=404, detail="Invitación no encontrada")
    
    event = await db.events.find_one({"id": guest["event_id"]}, {"_id": 0, "password_hash": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    
    return {
        "guest": guest,
        "event": event
    }

@api_router.post("/invitation/{unique_link}/rsvp")
async def submit_rsvp(unique_link: str, rsvp_data: RSVPRequest):
    guest = await db.guests.find_one({"unique_link": unique_link})
    if not guest:
        raise HTTPException(status_code=404, detail="Invitación no encontrada")
    
    # Validate num_guests doesn't exceed max_guests
    if rsvp_data.attending and rsvp_data.num_guests > guest["max_guests"]:
        raise HTTPException(
            status_code=400, 
            detail=f"El número de invitados no puede exceder {guest['max_guests']}"
        )
    
    update_data = {
        "rsvp_status": "confirmed" if rsvp_data.attending else "declined",
        "confirmed_guests": rsvp_data.num_guests if rsvp_data.attending else 0,
        "congratulations_response": rsvp_data.message,
        "question_answers": rsvp_data.question_answers,
        "responded_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.guests.update_one({"unique_link": unique_link}, {"$set": update_data})
    
    # Get event messages
    event = await db.events.find_one({"id": guest["event_id"]}, {"_id": 0})
    
    return {
        "success": True,
        "message": event.get("congratulations_message", "¡Gracias!") if rsvp_data.attending else event.get("decline_message", "Gracias por informarnos.")
    }

# ==================== CSV IMPORT/EXPORT ====================

@api_router.get("/events/{event_id}/export-csv")
async def export_guests_csv(event_id: str):
    guests = await db.guests.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Name", "Email", "Phone", "Notes", "Max Guests", "Status", "Confirmed", "Link"])
    
    for guest in guests:
        writer.writerow([
            guest.get("name", ""),
            guest.get("email", ""),
            guest.get("phone", ""),
            guest.get("notes", ""),
            guest.get("max_guests", 1),
            guest.get("rsvp_status", "pending"),
            guest.get("confirmed_guests", 0),
            guest.get("unique_link", "")
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=guests_{event_id}.csv"}
    )

@api_router.post("/events/{event_id}/import-csv")
async def import_guests_csv(event_id: str, data: CSVImportData):
    event = await db.events.find_one({"id": event_id})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    try:
        reader = csv.DictReader(io.StringIO(data.csv_content))
        imported_count = 0
        
        for row in reader:
            guest = Guest(
                event_id=event_id,
                name=row.get("Name", row.get("name", row.get("Nombre", ""))),
                email=row.get("Email", row.get("email", "")),
                phone=row.get("Phone", row.get("phone", row.get("Telefono", ""))),
                notes=row.get("Notes", row.get("notes", row.get("Notas", ""))),
                max_guests=int(row.get("Max Guests", row.get("max_guests", row.get("Max Invitados", 1))))
            )
            doc = guest.model_dump()
            await db.guests.insert_one(doc)
            imported_count += 1
        
        return {"message": f"Successfully imported {imported_count} guests"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error importing CSV: {str(e)}")

# ==================== EMAIL ====================

class SendEmailRequest(BaseModel):
    guest_id: str
    invitation_url: str

class SendBulkEmailRequest(BaseModel):
    invitation_base_url: str

@api_router.post("/events/{event_id}/send-invitation")
async def send_invitation_email(event_id: str, data: SendEmailRequest):
    event = await db.events.find_one({"id": event_id}, {"_id": 0, "password_hash": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    guest = await db.guests.find_one({"id": data.guest_id, "event_id": event_id}, {"_id": 0})
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")
    
    if not guest.get("email"):
        raise HTTPException(status_code=400, detail="Guest has no email address")
    
    lang = event.get("language", "en")
    t = get_t(lang)
    
    event_date = event.get("date", "")
    event_time = event.get("time", "")
    location_title = event.get("location", {}).get("title", "")
    location_subtitle = event.get("location", {}).get("subtitle", "")
    date_label = "Fecha" if lang == "es" else "Date"
    time_label = "Hora" if lang == "es" else "Time"
    location_label = "Ubicación" if lang == "es" else "Location"
    
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: Georgia, serif; background-color: #FAFAF9;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FAFAF9; padding: 40px 20px;">
            <tr>
                <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                        <tr>
                            <td style="padding: 30px 40px 10px; text-align: center;">
                                <img src="https://events-dashboard.snapdigital.com.au/logo-snapevents.png" alt="Snap Events" style="height: 50px; width: auto;" />
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 20px 40px 20px; text-align: center;">
                                <p style="color: #78716c; font-style: italic; margin: 0 0 10px;">{t["you_are_invited_to"]}</p>
                                <h1 style="color: #1c1917; font-size: 32px; margin: 0; font-weight: normal;">{event.get("name", "")}</h1>
                                {f'<p style="color: #57534e; font-style: italic; margin: 10px 0 0;">{event.get("couple_names", "")}</p>' if event.get("couple_names") else ''}
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 20px 40px; text-align: center;">
                                <p style="color: #78716c; margin: 0;">{t["dear"]}</p>
                                <h2 style="color: #1c1917; font-size: 24px; margin: 5px 0 20px;">{guest.get("name", "")}</h2>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 0 40px;">
                                <table width="100%" cellpadding="15" cellspacing="0" style="background-color: #f5f5f4; border-radius: 12px;">
                                    <tr>
                                        <td align="center" style="border-bottom: 1px solid #e7e5e4;">
                                            <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{date_label}</p>
                                            <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{event_date}</p>
                                        </td>
                                        <td align="center" style="border-bottom: 1px solid #e7e5e4;">
                                            <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{time_label}</p>
                                            <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{event_time}</p>
                                        </td>
                                    </tr>
                                    {f'''<tr>
                                        <td colspan="2" align="center">
                                            <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{location_label}</p>
                                            <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{location_title}</p>
                                            {f'<p style="color: #78716c; font-size: 14px; margin: 5px 0 0;">{location_subtitle}</p>' if location_subtitle else ''}
                                        </td>
                                    </tr>''' if location_title else ''}
                                </table>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 30px 40px; text-align: center;">
                                <a href="{data.invitation_url}" style="display: inline-block; background-color: #1c1917; color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 50px; font-size: 16px;">{t["view_invitation"]}</a>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 20px 40px 40px; text-align: center;">
                                <p style="color: #a8a29e; font-style: italic; margin: 0;">{t["with_love"]}, {event.get("couple_names", "the couple")}</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """
    
    params = {
        "from": SENDER_EMAIL,
        "to": [guest.get("email")],
        "subject": t["email_subject_invite"].format(name=event.get('name', 'Event Invitation')),
        "html": html_content
    }
    
    try:
        email = await asyncio.to_thread(resend.Emails.send, params)
        await db.guests.update_one(
            {"id": data.guest_id, "event_id": event_id},
            {"$set": {"rsvp_status": "pending", "send_error": ""}}
        )
        return {
            "success": True,
            "message": f"Invitation sent to {guest.get('email')}",
            "email_id": email.get("id")
        }
    except Exception as e:
        error_msg = str(e)
        await db.guests.update_one(
            {"id": data.guest_id, "event_id": event_id},
            {"$set": {"rsvp_status": "error", "send_error": error_msg}}
        )
        raise HTTPException(status_code=500, detail=f"Failed to send email: {error_msg}")

@api_router.post("/events/{event_id}/send-all-invitations")
async def send_all_invitations(event_id: str, data: SendBulkEmailRequest):
    event = await db.events.find_one({"id": event_id}, {"_id": 0, "password_hash": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Get all guests with email
    guests = await db.guests.find({"event_id": event_id, "email": {"$ne": ""}}, {"_id": 0}).to_list(1000)
    
    if not guests:
        raise HTTPException(status_code=400, detail="No guests with email addresses found")
    
    event_date = event.get("date", "")
    event_time = event.get("time", "")
    location_title = event.get("location", {}).get("title", "")
    location_subtitle = event.get("location", {}).get("subtitle", "")
    lang = event.get("language", "en")
    t = get_t(lang)
    date_label = "Fecha" if lang == "es" else "Date"
    time_label = "Hora" if lang == "es" else "Time"
    location_label = "Ubicación" if lang == "es" else "Location"
    
    sent_count = 0
    failed_count = 0
    errors = []
    
    for guest in guests:
        invitation_url = f"{data.invitation_base_url}/api/i/{guest.get('unique_link')}"
        
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; font-family: Georgia, serif; background-color: #FAFAF9;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FAFAF9; padding: 40px 20px;">
                <tr>
                    <td align="center">
                        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                            <tr>
                                <td style="padding: 30px 40px 10px; text-align: center;">
                                    <img src="https://events-dashboard.snapdigital.com.au/logo-snapevents.png" alt="Snap Events" style="height: 50px; width: auto;" />
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 20px 40px 20px; text-align: center;">
                                    <p style="color: #78716c; font-style: italic; margin: 0 0 10px;">{t["you_are_invited_to"]}</p>
                                    <h1 style="color: #1c1917; font-size: 32px; margin: 0; font-weight: normal;">{event.get("name", "")}</h1>
                                    {f'<p style="color: #57534e; font-style: italic; margin: 10px 0 0;">{event.get("couple_names", "")}</p>' if event.get("couple_names") else ''}
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 20px 40px; text-align: center;">
                                    <p style="color: #78716c; margin: 0;">{t["dear"]}</p>
                                    <h2 style="color: #1c1917; font-size: 24px; margin: 5px 0 20px;">{guest.get("name", "")}</h2>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 0 40px;">
                                    <table width="100%" cellpadding="15" cellspacing="0" style="background-color: #f5f5f4; border-radius: 12px;">
                                        <tr>
                                            <td align="center" style="border-bottom: 1px solid #e7e5e4;">
                                                <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{date_label}</p>
                                                <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{event_date}</p>
                                            </td>
                                            <td align="center" style="border-bottom: 1px solid #e7e5e4;">
                                                <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{time_label}</p>
                                                <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{event_time}</p>
                                            </td>
                                        </tr>
                                        {f'''<tr>
                                            <td colspan="2" align="center">
                                                <p style="color: #78716c; font-size: 12px; text-transform: uppercase; margin: 0;">{location_label}</p>
                                                <p style="color: #1c1917; font-size: 16px; margin: 5px 0 0;">{location_title}</p>
                                                {f'<p style="color: #78716c; font-size: 14px; margin: 5px 0 0;">{location_subtitle}</p>' if location_subtitle else ''}
                                            </td>
                                        </tr>''' if location_title else ''}
                                    </table>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 30px 40px; text-align: center;">
                                    <a href="{invitation_url}" style="display: inline-block; background-color: #1c1917; color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 50px; font-size: 16px;">{t["view_invitation"]}</a>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 20px 40px 40px; text-align: center;">
                                    <p style="color: #a8a29e; font-style: italic; margin: 0;">{t["with_love"]}, {event.get("couple_names", "")}</p>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
        </body>
        </html>
        """
        
        params = {
            "from": SENDER_EMAIL,
            "to": [guest.get("email")],
            "subject": t["email_subject_invite"].format(name=event.get('name', 'Event Invitation')),
            "html": html_content
        }
        
        try:
            await asyncio.to_thread(resend.Emails.send, params)
            sent_count += 1
            await db.guests.update_one(
                {"id": guest.get("id"), "event_id": event_id},
                {"$set": {"rsvp_status": "pending", "send_error": ""}}
            )
        except Exception as e:
            failed_count += 1
            error_msg = str(e)
            errors.append(f"{guest.get('name')}: {error_msg}")
            await db.guests.update_one(
                {"id": guest.get("id"), "event_id": event_id},
                {"$set": {"rsvp_status": "error", "send_error": error_msg}}
            )
    
    return {
        "success": True,
        "sent": sent_count,
        "failed": failed_count,
        "total": len(guests),
        "errors": errors if errors else None
    }

class SendDashboardEmailRequest(BaseModel):
    creator_email: str
    dashboard_url: str

@api_router.post("/events/{event_id}/send-dashboard-email")
async def send_dashboard_email(event_id: str, data: SendDashboardEmailRequest):
    event = await db.events.find_one({"id": event_id}, {"_id": 0, "password_hash": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    event_name = event.get("name", "Your Event")
    couple = event.get("couple_names", "")
    event_date = event.get("date", "")
    event_time = event.get("time", "")
    lang = event.get("language", "en")
    t = get_t(lang)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: Georgia, serif; background-color: #FAFAF9;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FAFAF9; padding: 40px 20px;">
            <tr>
                <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                        <tr>
                            <td style="padding: 30px 40px 10px; text-align: center;">
                                <img src="https://events-dashboard.snapdigital.com.au/logo-snapevents.png" alt="Snap Events" style="height: 50px; width: auto;" />
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 20px 40px 20px; text-align: center;">
                                <h1 style="color: #1c1917; font-size: 28px; margin: 0; font-weight: normal;">{t["event_ready"]}</h1>
                                {f'<p style="color: #57534e; font-size: 20px; font-style: italic; margin: 10px 0 0;">{couple}</p>' if couple else ''}
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 40px 20px; text-align: center;">
                                <p style="color: #78716c; margin: 0; line-height: 1.6;">
                                    {t["event_created"].format(name=event_name)}
                                </p>
                                {f'<p style="color: #a8a29e; margin: 8px 0 0;">{event_date} &middot; {event_time}</p>' if event_date else ''}
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 0 40px 20px;">
                                <table width="100%" cellpadding="20" cellspacing="0" style="background-color: #f5f5f4; border-radius: 12px;">
                                    <tr>
                                        <td>
                                            <p style="color: #57534e; margin: 0 0 10px; font-size: 14px;">{t["dashboard_info"]}</p>
                                            <p style="color: #1c1917; margin: 0; word-break: break-all; font-size: 14px; font-family: monospace; background: #ffffff; padding: 10px; border-radius: 8px;">{data.dashboard_url}</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 0 40px 30px; text-align: center;">
                                <a href="{data.dashboard_url}" style="display: inline-block; background-color: #1c1917; color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 50px; font-size: 16px;">{t["go_to_dashboard"]}</a>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 0 40px 40px; text-align: center;">
                                <p style="color: #a8a29e; font-size: 13px; margin: 0; line-height: 1.5;">
                                    {t["help_contact"]}<br>
                                    <a href="mailto:contact@events.snapdigital.com.au" style="color: #78716c;">contact@events.snapdigital.com.au</a>
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    params = {
        "from": SENDER_EMAIL,
        "to": [data.creator_email],
        "subject": t["email_subject_ready"].format(name=event_name),
        "html": html_content
    }

    try:
        email = await asyncio.to_thread(resend.Emails.send, params)
        return {"success": True, "message": f"Dashboard email sent to {data.creator_email}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send email: {str(e)}")

@api_router.get("/events/{event_id}/stats")
async def get_event_stats(event_id: str):
    guests = await db.guests.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    total = len(guests)
    confirmed = sum(1 for g in guests if g.get("rsvp_status") == "confirmed")
    declined = sum(1 for g in guests if g.get("rsvp_status") == "declined")
    pending = sum(1 for g in guests if g.get("rsvp_status") == "pending")
    unsent = sum(1 for g in guests if g.get("rsvp_status") == "unsent")
    total_confirmed_guests = sum(g.get("confirmed_guests", 0) for g in guests)
    
    return {
        "total_invitations": total,
        "confirmed": confirmed,
        "declined": declined,
        "pending": pending,
        "unsent": unsent,
        "total_confirmed_guests": total_confirmed_guests
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
