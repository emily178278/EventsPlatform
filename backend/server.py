from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import hashlib
import io
import csv
import base64
import asyncio
import resend

# Initialize Resend
resend.api_key = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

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
    password: str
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

class Event(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    date: str
    time: str
    location: LocationModel
    password_hash: str
    registry: List[RegistryItem] = []
    invitation_image: str = ""
    couple_names: str = ""
    congratulations_message: str = "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión."
    decline_message: str = "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!"
    background_music: str = ""
    custom_questions: List[CustomQuestion] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class GuestCreate(BaseModel):
    name: str
    email: str = ""
    notes: str = ""
    max_guests: int = 1

class GuestUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    notes: Optional[str] = None
    max_guests: Optional[int] = None

class Guest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_id: str
    name: str
    email: str = ""
    notes: str = ""
    max_guests: int = 1
    unique_link: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    rsvp_status: str = "pending"  # pending, confirmed, declined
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

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed

# ==================== EVENT ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "API de Eventos Sin Papel"}

@api_router.post("/events", response_model=Event)
async def create_event(event_data: EventCreate):
    event = Event(
        name=event_data.name,
        date=event_data.date,
        time=event_data.time,
        location=event_data.location,
        password_hash=hash_password(event_data.password),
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
    return events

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
                update_dict["password_hash"] = hash_password(value)
            elif key == "location":
                update_dict["location"] = value
            else:
                update_dict[key] = value
    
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
    
    if verify_password(data.password, event["password_hash"]):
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

# ==================== PUBLIC INVITATION ROUTES ====================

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
    writer.writerow(["Nombre", "Email", "Notas", "Max Invitados", "Estado", "Confirmados", "Link"])
    
    for guest in guests:
        writer.writerow([
            guest.get("name", ""),
            guest.get("email", ""),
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
        headers={"Content-Disposition": f"attachment; filename=invitados_{event_id}.csv"}
    )

@api_router.post("/events/{event_id}/import-csv")
async def import_guests_csv(event_id: str, data: CSVImportData):
    event = await db.events.find_one({"id": event_id})
    if not event:
        raise HTTPException(status_code=404, detail="Evento no encontrado")
    
    try:
        reader = csv.DictReader(io.StringIO(data.csv_content))
        imported_count = 0
        
        for row in reader:
            guest = Guest(
                event_id=event_id,
                name=row.get("Nombre", row.get("nombre", row.get("name", ""))),
                email=row.get("Email", row.get("email", "")),
                notes=row.get("Notas", row.get("notas", row.get("notes", ""))),
                max_guests=int(row.get("Max Invitados", row.get("max_invitados", row.get("max_guests", 1))))
            )
            doc = guest.model_dump()
            await db.guests.insert_one(doc)
            imported_count += 1
        
        return {"message": f"Se importaron {imported_count} invitados exitosamente"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al importar CSV: {str(e)}")

# ==================== STATS ====================

@api_router.get("/events/{event_id}/stats")
async def get_event_stats(event_id: str):
    guests = await db.guests.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    total = len(guests)
    confirmed = sum(1 for g in guests if g.get("rsvp_status") == "confirmed")
    declined = sum(1 for g in guests if g.get("rsvp_status") == "declined")
    pending = sum(1 for g in guests if g.get("rsvp_status") == "pending")
    total_confirmed_guests = sum(g.get("confirmed_guests", 0) for g in guests)
    
    return {
        "total_invitations": total,
        "confirmed": confirmed,
        "declined": declined,
        "pending": pending,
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
