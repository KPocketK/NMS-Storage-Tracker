from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class Container(BaseModel):
    number: int
    name: str
    items: List[str] = Field(default_factory=list)


class ContainerUpdate(BaseModel):
    name: Optional[str] = None
    items: Optional[List[str]] = None


class ItemPayload(BaseModel):
    item: str


class SearchHit(BaseModel):
    item: str
    container_number: int
    container_name: str


# ---------- Seed Data ----------
SEED_CONTAINERS: List[Container] = [
    Container(number=0, name="Basic Construction & Terrestrial", items=[
        "Basalt", "Cadmium", "Copper", "Deuterium", "Dioxite", "Emeril",
        "Frigate Fuel", "Gold", "Gold Nugget", "Indium", "Ionised Cobalt",
        "Metal Geode", "Paraffinium", "Phosphorus", "Salt", "Vy'keen Dagger",
    ]),
    Container(number=1, name="Tech & Basic Crafting", items=[
        "Antimatter", "Feline Viscus", "Frost Crystal", "Fungal Mould",
        "Gamma Root", "Grahberry", "Heptaloid Wheat", "Hexaberry",
        "Impulse Beans", "Kelp Sac", "Meat Flakes", "Meaty Chunk", "Mordite",
        "NipNip Buds", "Nitrogen", "Pulpy Roots", "Radon", "Void Egg",
        "Navigation Data", "Planetary Chart", "Magno-Gold",
        "Tritium Hypercluster", "Sweet Root",
    ]),
    Container(number=2, name="Fuels & Stellar Metals", items=[
        "Activated Copper", "AtlasPass v2", "AtlasPass v3", "Dream Aerial",
        "Factory Override Unit", "Fascinating Specimen", "Gek Nip",
        "Gek Relic", "Hex Core", "Hexite", "Korvax Casing",
        "Korvax Convergence Cube", "Portal Key", "Somnal Dust",
        "Station Override", "Terrifying Sample", "Living Slime",
        "Living Glass", "Lubricant", "Wiring Loom", "Sulphurine",
        "Residual Goop", "Runed Core", "Salvaged Data",
    ]),
    Container(number=3, name="Botany, Gases & Cooking", items=[
        "Chlorine", "Anomaly Detector", "Atlantideum", "Carrier AI Fragment",
        "Crystal Sulphide", "Crystallised Heart", "Derelict Freighter Scrap",
        "Echo Locator", "Echo Seed", "Gravitino Ball", "Hadal Core",
        "Hyaline Brain", "Hypnotic Eye", "Inverted Mirror", "Larval Core",
        "Living Pearl", "Liquid Explosive", "Warp Cell", "Warp Hypercore",
        "Tritium", "Radiant Shard", "Portable Reactor", "Semiconductor",
        "Thermic Condensate",
    ]),
    Container(number=4, name="Lore, Relics & Anomalies", items=[
        "AtlasPass v1", "Circuit Board", "Cryo-Pump", "Cryogenic Chamber",
        "Dirty Bronze", "Enriched Carbon", "Fusion Accelerant",
        "Fusion Ignitor", "Geodesite", "Glass", "Grantine", "Heat Capacitor",
        "Herox", "Hot Ice", "Iridesite", "Lemmium", "Unstable Plasma",
        "Silver", "Silver Nugget", "Sticky Honey",
    ]),
    Container(number=5, name="Salvage & Valuables", items=[
        "Ancient Bones", "Exocraft Upgrade Module", "Exosuit Expansion Unit",
        "Exosuit Upgrade Module", "Fleet Command Module",
        "Forbidden Exosuit Module", "Forbidden Multi-Tool Module",
        "Freighter Upgrade Module", "Memory Fragment",
        "Multi-Tool Expansion Slot", "Multi-Tool Upgrade Module",
        "Psionic Egg", "Spawning Sac", "Starship Upgrade Module",
        "Storage Augmentation", "Suspicious Module", "Sodium Nitrate",
        "Pyrite", "Solar Vine", "Star Bulb", "Quad Servo", "Poly Fibre",
        "Runaway Mould", "Sac Venom", "Salvaged Fleet Unit",
        "Salvaged Glass", "Storm Crystal", "Tainted Metal", "Void Mote",
        "Walker Brain",
    ]),
    Container(number=6, name="Advanced Industry (Alloys)", items=[
        "Arcanium", "Chromatic Metal", "Cobalt", "Condensed Carbon",
        "Cytophosphate", "Di-hydrogen", "Faecium", "Ferrite Dust",
        "Magnetised Ferrite", "Marrow Bulb", "Oxygen", "Pure Ferrite",
        "Rusted Metal", "Silicate Powder", "Sodium",
        "Starship Shield Battery", "Solanium", "Vy'keen Effigy", "Pugneum",
        "Nitrogen Salt", "Uranium", "Quantum Processor", "Stasis Device",
        "Salvaged Frigate Module", "Salvaged Scrap", "Suspicious Packet",
        "Viscous Fluids", "Vortex Cube",
    ]),
    Container(number=7, name="Upgrades & Expansions", items=[
        "Cargo Bulkhead", "Carbon Nanotubes", "Creature Pellets",
        "Di-hydrogen Jelly", "Hermetic Seal", "Ion Battery",
        "Life Support Gel", "Magnetic Resonator", "Metal Plating",
        "Microprocessor", "Projectile Ammunition", "Quantum Computer",
        "Repair Kit", "Solar Mirror", "Starship Launch Fuel", "Platinum",
        "Carbon Antimatter Housing",
    ]),
    Container(number=8, name="Overflow & General Stock", items=[]),
    Container(number=9, name="Special & Temporary", items=[]),
]


async def seed_if_empty():
    count = await db.containers.count_documents({})
    if count == 0:
        docs = [c.model_dump() for c in SEED_CONTAINERS]
        await db.containers.insert_many(docs)
        logging.info("Seeded %d containers", len(docs))


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"message": "NMS Storage Tracker API"}


@api_router.get("/containers", response_model=List[Container])
async def list_containers():
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    return [Container(**d) for d in docs]


@api_router.get("/containers/{number}", response_model=Container)
async def get_container(number: int):
    doc = await db.containers.find_one({"number": number}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Container not found")
    return Container(**doc)


@api_router.put("/containers/{number}", response_model=Container)
async def update_container(number: int, payload: ContainerUpdate):
    update: dict = {}
    if payload.name is not None:
        update["name"] = payload.name
    if payload.items is not None:
        update["items"] = payload.items
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await db.containers.find_one_and_update(
        {"number": number},
        {"$set": update},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Container not found")
    return Container(**result)


@api_router.post("/containers/{number}/items", response_model=Container)
async def add_item(number: int, payload: ItemPayload):
    item = payload.item.strip()
    if not item:
        raise HTTPException(status_code=400, detail="Item cannot be empty")
    result = await db.containers.find_one_and_update(
        {"number": number},
        {"$addToSet": {"items": item}},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Container not found")
    return Container(**result)


@api_router.delete("/containers/{number}/items", response_model=Container)
async def remove_item(number: int, payload: ItemPayload):
    item = payload.item
    result = await db.containers.find_one_and_update(
        {"number": number},
        {"$pull": {"items": item}},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Container not found")
    return Container(**result)


@api_router.get("/search", response_model=List[SearchHit])
async def search_items(q: str = ""):
    q = q.strip()
    if not q:
        return []
    # Case-insensitive substring search across items in every container
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    q_lower = q.lower()
    hits: List[SearchHit] = []
    for d in docs:
        for it in d.get("items", []):
            if q_lower in it.lower():
                hits.append(SearchHit(
                    item=it,
                    container_number=d["number"],
                    container_name=d["name"],
                ))
    # Sort: prefix matches first, then alphabetical
    hits.sort(key=lambda h: (0 if h.item.lower().startswith(q_lower) else 1, h.item.lower()))
    return hits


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


@app.on_event("startup")
async def on_startup():
    await seed_if_empty()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
