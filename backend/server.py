from fastapi import FastAPI, APIRouter, HTTPException, WebSocket, WebSocketDisconnect, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class User(BaseModel):
    id: str
    name: str
    photo: str
    rating: float = 4.8


class Event(BaseModel):
    id: str
    name: str
    location: str
    city: str
    date: str  # ISO date string YYYY-MM-DD
    time: str  # HH:MM
    attendees: int
    image: str
    category: str = "Festival"
    popularity: str = "medio"  # popular | medio | modesto
    attendee_avatars: List[str] = []


class RideCreate(BaseModel):
    event_id: str
    type: str  # "driver" or "passenger"
    location: str
    time: str
    seats: Optional[int] = None
    price: Optional[float] = None
    ride_type: str = "one_way"  # "one_way" or "round_trip"
    notes: Optional[str] = ""
    flexible_pickup: Optional[bool] = False
    user_id: Optional[str] = None
    user_name: Optional[str] = None
    user_photo: Optional[str] = None
    user_phone: Optional[str] = None


class Ride(BaseModel):
    id: str
    event_id: str
    user_id: str
    user_name: str
    user_photo: str
    user_rating: float
    user_phone: Optional[str] = ""
    type: str  # driver | passenger
    location: str
    time: str
    seats: Optional[int] = None
    price: Optional[float] = None
    ride_type: str = "one_way"
    notes: Optional[str] = ""
    flexible_pickup: Optional[bool] = False
    created_at: str
    confirmed: bool = False


class ChatMessage(BaseModel):
    id: str
    ride_id: str
    user_id: str
    user_name: str
    text: str
    timestamp: str
    is_system: bool = False


class ChatMessageCreate(BaseModel):
    user_id: str
    text: str


# ---------- Constants ----------
DEMO_USER = {
    "id": "demo-user-001",
    "name": "Você",
    "photo": "https://images.unsplash.com/photo-1592234789031-94bf65f630ed?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHw0fHxwb3J0cmFpdCUyMHNtaWxpbmclMjBwZXJzb258ZW58MHx8fHwxNzc3MzQ0MDk2fDA&ixlib=rb-4.1.0&q=85",
    "rating": 4.9,
}


# ---------- Helpers ----------
def clean(doc: dict) -> dict:
    if doc and "_id" in doc:
        doc.pop("_id")
    return doc


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"message": "Carona Eventos API", "status": "ok"}


@api_router.get("/me", response_model=User)
async def get_me():
    return User(**DEMO_USER)


@api_router.get("/events", response_model=List[Event])
async def list_events(filter: Optional[str] = Query(None), q: Optional[str] = Query(None)):
    today = datetime.now(timezone.utc).date()
    cursor = db.events.find({}, {"_id": 0})
    events = await cursor.to_list(1000)

    def in_range(ev):
        try:
            ev_date = datetime.strptime(ev["date"], "%Y-%m-%d").date()
        except Exception:
            return False
        if filter == "today":
            return ev_date == today
        if filter == "tomorrow":
            return ev_date == today + timedelta(days=1)
        if filter == "next10":
            return today <= ev_date <= today + timedelta(days=10)
        return True

    events = [e for e in events if in_range(e)]
    if q:
        ql = q.lower()
        events = [e for e in events if ql in e["name"].lower() or ql in e["location"].lower() or ql in e["city"].lower()]

    events.sort(key=lambda e: e["date"])
    return [Event(**e) for e in events]


@api_router.get("/events/{event_id}", response_model=Event)
async def get_event(event_id: str):
    ev = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not ev:
        raise HTTPException(404, "Evento não encontrado")
    return Event(**ev)


@api_router.get("/rides", response_model=List[Ride])
async def list_rides(event_id: str, type: Optional[str] = None):
    query: Dict = {"event_id": event_id}
    if type in ("driver", "passenger"):
        query["type"] = type
    cursor = db.rides.find(query, {"_id": 0})
    rides = await cursor.to_list(1000)
    rides.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    return [Ride(**r) for r in rides]


@api_router.get("/rides/{ride_id}", response_model=Ride)
async def get_ride(ride_id: str):
    r = await db.rides.find_one({"id": ride_id}, {"_id": 0})
    if not r:
        raise HTTPException(404, "Carona não encontrada")
    return Ride(**r)


@api_router.post("/rides", response_model=Ride)
async def create_ride(payload: RideCreate):
    ev = await db.events.find_one({"id": payload.event_id}, {"_id": 0})
    if not ev:
        raise HTTPException(404, "Evento não encontrado")

    ride = Ride(
        id=str(uuid.uuid4()),
        event_id=payload.event_id,
        user_id=payload.user_id or DEMO_USER["id"],
        user_name=(payload.user_name or DEMO_USER["name"]).strip() or DEMO_USER["name"],
        user_photo=payload.user_photo or DEMO_USER["photo"],
        user_rating=DEMO_USER["rating"],
        user_phone=(payload.user_phone or "").strip(),
        type=payload.type,
        location=payload.location,
        time=payload.time,
        seats=payload.seats,
        price=payload.price,
        ride_type=payload.ride_type,
        notes=payload.notes or "",
        flexible_pickup=payload.flexible_pickup or False,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    await db.rides.insert_one(ride.dict())
    return ride


@api_router.get("/conversations")
async def list_conversations():
    """Return all rides that have at least one message, with last message preview."""
    pipeline = [
        {"$sort": {"timestamp": 1}},
        {
            "$group": {
                "_id": "$ride_id",
                "last_text": {"$last": "$text"},
                "last_timestamp": {"$last": "$timestamp"},
                "last_user_name": {"$last": "$user_name"},
                "count": {"$sum": 1},
            }
        },
        {"$sort": {"last_timestamp": -1}},
    ]
    convs = await db.messages.aggregate(pipeline).to_list(1000)
    result = []
    for c in convs:
        ride = await db.rides.find_one({"id": c["_id"]}, {"_id": 0})
        if not ride:
            continue
        event = await db.events.find_one({"id": ride["event_id"]}, {"_id": 0})
        result.append({
            "ride_id": c["_id"],
            "last_text": c["last_text"],
            "last_timestamp": c["last_timestamp"],
            "last_user_name": c["last_user_name"],
            "message_count": c["count"],
            "ride_user_name": ride.get("user_name"),
            "ride_user_photo": ride.get("user_photo"),
            "ride_type": ride.get("type"),
            "ride_confirmed": ride.get("confirmed", False),
            "event_name": event.get("name") if event else "",
        })
    return result


@api_router.get("/chat/{ride_id}/messages", response_model=List[ChatMessage])
async def get_messages(ride_id: str):
    cursor = db.messages.find({"ride_id": ride_id}, {"_id": 0})
    msgs = await cursor.to_list(1000)
    msgs.sort(key=lambda m: m.get("timestamp", ""))
    return [ChatMessage(**m) for m in msgs]


@api_router.post("/chat/{ride_id}/confirm", response_model=ChatMessage)
async def confirm_ride(ride_id: str):
    await db.rides.update_one({"id": ride_id}, {"$set": {"confirmed": True}})
    sys_msg = ChatMessage(
        id=str(uuid.uuid4()),
        ride_id=ride_id,
        user_id="system",
        user_name="Sistema",
        text="Carona confirmada! Boa viagem.",
        timestamp=datetime.now(timezone.utc).isoformat(),
        is_system=True,
    )
    await db.messages.insert_one(sys_msg.dict())
    await manager.broadcast(ride_id, sys_msg.dict())
    return sys_msg


# ---------- WebSocket ----------
class ConnectionManager:
    def __init__(self):
        self.connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, ride_id: str, ws: WebSocket):
        await ws.accept()
        self.connections.setdefault(ride_id, []).append(ws)

    def disconnect(self, ride_id: str, ws: WebSocket):
        if ride_id in self.connections and ws in self.connections[ride_id]:
            self.connections[ride_id].remove(ws)

    async def broadcast(self, ride_id: str, message: dict):
        for ws in list(self.connections.get(ride_id, [])):
            try:
                await ws.send_json(message)
            except Exception:
                pass


manager = ConnectionManager()


@app.websocket("/api/ws/chat/{ride_id}")
async def ws_chat(ws: WebSocket, ride_id: str):
    await manager.connect(ride_id, ws)
    try:
        while True:
            data = await ws.receive_json()
            text = (data.get("text") or "").strip()
            user_id = data.get("user_id") or DEMO_USER["id"]
            user_name = data.get("user_name") or DEMO_USER["name"]
            if not text:
                continue
            msg = ChatMessage(
                id=str(uuid.uuid4()),
                ride_id=ride_id,
                user_id=user_id,
                user_name=user_name,
                text=text,
                timestamp=datetime.now(timezone.utc).isoformat(),
            )
            await db.messages.insert_one(msg.dict())
            await manager.broadcast(ride_id, msg.dict())
    except WebSocketDisconnect:
        manager.disconnect(ride_id, ws)
    except Exception:
        manager.disconnect(ride_id, ws)


# ---------- Seed Data ----------
SEED_VERSION = "v2"


async def seed_db():
    meta = await db.meta.find_one({"_id": "seed_info"})
    if meta and meta.get("version") == SEED_VERSION:
        return

    # Reset collections to reseed with new schema
    await db.events.delete_many({})
    await db.rides.delete_many({})
    await db.messages.delete_many({})

    today = datetime.now(timezone.utc).date()

    avatar_pool = [
        "https://images.unsplash.com/photo-1592234789031-94bf65f630ed?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHw0fHxwb3J0cmFpdCUyMHNtaWxpbmclMjBwZXJzb258ZW58MHx8fHwxNzc3MzQ0MDk2fDA&ixlib=rb-4.1.0&q=85",
        "https://images.unsplash.com/photo-1672462478040-a5920e2c23d8?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwxfHxwb3J0cmFpdCUyMHNtaWxpbmclMjBwZXJzb258ZW58MHx8fHwxNzc3MzQ0MDk2fDA&ixlib=rb-4.1.0&q=85",
        "https://images.unsplash.com/photo-1607746882042-944635dfe10e?w=200&q=80",
        "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&q=80",
    ]

    concert_img = "https://images.unsplash.com/photo-1768054478994-16c5bd10be08?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwzfHxtdXNpYyUyMGZlc3RpdmFsJTIwY3Jvd2QlMjBuaWdodHxlbnwwfHx8fDE3NzczNDQwOTZ8MA&ixlib=rb-4.1.0&q=85"
    crowd_img = "https://images.unsplash.com/photo-1760421124157-3ee024d3bf00?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwyfHxtdXNpYyUyMGZlc3RpdmFsJTIwY3Jvd2QlMjBuaWdodHxlbnwwfHx8fDE3NzczNDQwOTZ8MA&ixlib=rb-4.1.0&q=85"
    wedding_img = "https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80"
    corporate_img = "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80"
    club_img = "https://images.unsplash.com/photo-1571266028243-d220c6a9c10d?w=800&q=80"

    events_data = [
        {
            "id": "evt-001",
            "name": "Show Mané Garrincha",
            "location": "Estádio Mané Garrincha, Brasília - DF",
            "city": "Brasília",
            "date": today.isoformat(),
            "time": "19:30",
            "attendees": 23,
            "image": concert_img,
            "category": "Show",
            "popularity": "popular",
            "attendee_avatars": avatar_pool,
        },
        {
            "id": "evt-002",
            "name": "Casamento Lago Sul",
            "location": "Espaço Villa Rizza, Lago Sul - Brasília, DF",
            "city": "Brasília",
            "date": today.isoformat(),
            "time": "17:00",
            "attendees": 12,
            "image": wedding_img,
            "category": "Casamento",
            "popularity": "medio",
            "attendee_avatars": avatar_pool,
        },
        {
            "id": "evt-003",
            "name": "Festa Corporativa",
            "location": "Centro de Convenções Ulysses, Brasília - DF",
            "city": "Brasília",
            "date": (today + timedelta(days=1)).isoformat(),
            "time": "20:00",
            "attendees": 15,
            "image": corporate_img,
            "category": "Corporativo",
            "popularity": "medio",
            "attendee_avatars": avatar_pool,
        },
        {
            "id": "evt-004",
            "name": "After Party Brasília",
            "location": "Clube Azzure, Asa Norte, Brasília - DF",
            "city": "Brasília",
            "date": (today + timedelta(days=2)).isoformat(),
            "time": "23:00",
            "attendees": 8,
            "image": club_img,
            "category": "Balada",
            "popularity": "modesto",
            "attendee_avatars": avatar_pool,
        },
        {
            "id": "evt-005",
            "name": "Festival Universo Paralello",
            "location": "Pratigi, BA",
            "city": "Pratigi",
            "date": (today + timedelta(days=5)).isoformat(),
            "time": "18:00",
            "attendees": 1240,
            "image": crowd_img,
            "category": "Festival",
            "popularity": "popular",
            "attendee_avatars": avatar_pool,
        },
    ]
    await db.events.insert_many([dict(e) for e in events_data])

    sample_rides = [
        {
            "id": "ride-001",
            "event_id": "evt-001",
            "user_id": "u-mario",
            "user_name": "Mário Costa",
            "user_photo": avatar_pool[0],
            "user_rating": 4.9,
            "type": "driver",
            "location": "Asa Sul - Brasília",
            "time": "18:00",
            "seats": 3,
            "price": 25.0,
            "ride_type": "round_trip",
            "notes": "Saída da Asa Sul pela 202. Levo equipamento leve.",
            "flexible_pickup": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "confirmed": False,
        },
        {
            "id": "ride-002",
            "event_id": "evt-001",
            "user_id": "u-julia",
            "user_name": "Júlia Mendes",
            "user_photo": avatar_pool[1],
            "user_rating": 5.0,
            "type": "passenger",
            "location": "Taguatinga - DF",
            "time": "18:30",
            "seats": None,
            "price": None,
            "ride_type": "one_way",
            "notes": "Levo apenas mochila. Posso ajudar com gasolina.",
            "flexible_pickup": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "confirmed": False,
        },
        {
            "id": "ride-003",
            "event_id": "evt-002",
            "user_id": "u-rafa",
            "user_name": "Rafael Lima",
            "user_photo": avatar_pool[2],
            "user_rating": 4.7,
            "type": "driver",
            "location": "Lago Norte - DF",
            "time": "16:00",
            "seats": 2,
            "price": 20.0,
            "ride_type": "one_way",
            "notes": "Carro SUV, ar-condicionado.",
            "flexible_pickup": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "confirmed": False,
        },
        {
            "id": "ride-004",
            "event_id": "evt-003",
            "user_id": "u-bia",
            "user_name": "Beatriz Souza",
            "user_photo": avatar_pool[3],
            "user_rating": 4.8,
            "type": "passenger",
            "location": "Águas Claras - DF",
            "time": "19:00",
            "seats": None,
            "price": None,
            "ride_type": "round_trip",
            "notes": "Trabalho como fotógrafa. Preciso ir e voltar.",
            "flexible_pickup": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "confirmed": False,
        },
        {
            "id": "ride-005",
            "event_id": "evt-004",
            "user_id": "u-leo",
            "user_name": "Léo Andrade",
            "user_photo": avatar_pool[0],
            "user_rating": 4.95,
            "type": "driver",
            "location": "Asa Norte - DF",
            "time": "22:00",
            "seats": 4,
            "price": 15.0,
            "ride_type": "round_trip",
            "notes": "Volto às 5h da manhã. Combine com antecedência.",
            "flexible_pickup": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "confirmed": False,
        },
    ]
    await db.rides.insert_many([dict(r) for r in sample_rides])

    await db.meta.replace_one(
        {"_id": "seed_info"}, {"_id": "seed_info", "version": SEED_VERSION}, upsert=True
    )
    logging.info("Seed data inserted (v2)")


@app.on_event("startup")
async def on_startup():
    await seed_db()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
