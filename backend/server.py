from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import base64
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
class Item(BaseModel):
    name: str
    tags: List[str] = Field(default_factory=list)


class Container(BaseModel):
    number: int
    name: str
    items: List[Item] = Field(default_factory=list)


class ContainerUpdate(BaseModel):
    name: Optional[str] = None


class AddItemPayload(BaseModel):
    item: str
    tags: List[str] = Field(default_factory=list)


class UpdateItemPayload(BaseModel):
    item: str
    tags: List[str] = Field(default_factory=list)
    new_name: Optional[str] = None


class RemoveItemPayload(BaseModel):
    item: str


class SearchHit(BaseModel):
    item: str
    tags: List[str] = Field(default_factory=list)
    container_number: int
    container_name: str


class ImportPayload(BaseModel):
    containers: List[Container]


class SharePayload(BaseModel):
    data: str  # base64-encoded container JSON


class ShareImportPayload(BaseModel):
    data: str
    target_number: int
    mode: str = "merge"  # 'merge' | 'replace'


# ---------- Seed Data ----------
SEED_CONTAINERS = [
    (0, "Basic Construction & Terrestrial", [
        "Basalt", "Cadmium", "Copper", "Deuterium", "Dioxite", "Emeril",
        "Frigate Fuel", "Gold", "Gold Nugget", "Indium", "Ionised Cobalt",
        "Metal Geode", "Paraffinium", "Phosphorus", "Salt", "Vy'keen Dagger",
    ]),
    (1, "Tech & Basic Crafting", [
        "Antimatter", "Feline Viscus", "Frost Crystal", "Fungal Mould",
        "Gamma Root", "Grahberry", "Heptaloid Wheat", "Hexaberry",
        "Impulse Beans", "Kelp Sac", "Meat Flakes", "Meaty Chunk", "Mordite",
        "NipNip Buds", "Nitrogen", "Pulpy Roots", "Radon", "Void Egg",
        "Navigation Data", "Planetary Chart", "Magno-Gold",
        "Tritium Hypercluster", "Sweet Root",
    ]),
    (2, "Fuels & Stellar Metals", [
        "Activated Copper", "AtlasPass v2", "AtlasPass v3", "Dream Aerial",
        "Factory Override Unit", "Fascinating Specimen", "Gek Nip",
        "Gek Relic", "Hex Core", "Hexite", "Korvax Casing",
        "Korvax Convergence Cube", "Portal Key", "Somnal Dust",
        "Station Override", "Terrifying Sample", "Living Slime",
        "Living Glass", "Lubricant", "Wiring Loom", "Sulphurine",
        "Residual Goop", "Runed Core", "Salvaged Data",
    ]),
    (3, "Botany, Gases & Cooking", [
        "Chlorine", "Anomaly Detector", "Atlantideum", "Carrier AI Fragment",
        "Crystal Sulphide", "Crystallised Heart", "Derelict Freighter Scrap",
        "Echo Locator", "Echo Seed", "Gravitino Ball", "Hadal Core",
        "Hyaline Brain", "Hypnotic Eye", "Inverted Mirror", "Larval Core",
        "Living Pearl", "Liquid Explosive", "Warp Cell", "Warp Hypercore",
        "Tritium", "Radiant Shard", "Portable Reactor", "Semiconductor",
        "Thermic Condensate",
    ]),
    (4, "Lore, Relics & Anomalies", [
        "AtlasPass v1", "Circuit Board", "Cryo-Pump", "Cryogenic Chamber",
        "Dirty Bronze", "Enriched Carbon", "Fusion Accelerant",
        "Fusion Ignitor", "Geodesite", "Glass", "Grantine", "Heat Capacitor",
        "Herox", "Hot Ice", "Iridesite", "Lemmium", "Unstable Plasma",
        "Silver", "Silver Nugget", "Sticky Honey",
    ]),
    (5, "Salvage & Valuables", [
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
    (6, "Advanced Industry (Alloys)", [
        "Arcanium", "Chromatic Metal", "Cobalt", "Condensed Carbon",
        "Cytophosphate", "Di-hydrogen", "Faecium", "Ferrite Dust",
        "Magnetised Ferrite", "Marrow Bulb", "Oxygen", "Pure Ferrite",
        "Rusted Metal", "Silicate Powder", "Sodium",
        "Starship Shield Battery", "Solanium", "Vy'keen Effigy", "Pugneum",
        "Nitrogen Salt", "Uranium", "Quantum Processor", "Stasis Device",
        "Salvaged Frigate Module", "Salvaged Scrap", "Suspicious Packet",
        "Viscous Fluids", "Vortex Cube",
    ]),
    (7, "Upgrades & Expansions", [
        "Cargo Bulkhead", "Carbon Nanotubes", "Creature Pellets",
        "Di-hydrogen Jelly", "Hermetic Seal", "Ion Battery",
        "Life Support Gel", "Magnetic Resonator", "Metal Plating",
        "Microprocessor", "Projectile Ammunition", "Quantum Computer",
        "Repair Kit", "Solar Mirror", "Starship Launch Fuel", "Platinum",
        "Carbon Antimatter Housing",
    ]),
    (8, "Overflow & General Stock", []),
    (9, "Special & Temporary", []),
]


def _normalize_item(it) -> dict:
    """Accept legacy string or new object; return dict {name, tags}."""
    if isinstance(it, str):
        return {"name": it, "tags": []}
    if isinstance(it, dict):
        return {"name": str(it.get("name", "")).strip(),
                "tags": list(it.get("tags") or [])}
    return {"name": str(it), "tags": []}


async def seed_and_migrate():
    count = await db.containers.count_documents({})
    if count == 0:
        docs = []
        for num, name, items in SEED_CONTAINERS:
            docs.append({
                "number": num,
                "name": name,
                "items": [{"name": n, "tags": []} for n in items],
            })
        await db.containers.insert_many(docs)
        logging.info("Seeded %d containers", len(docs))
        return
    # Migrate legacy string items -> {name, tags}
    async for doc in db.containers.find({}):
        items = doc.get("items", [])
        if any(isinstance(it, str) for it in items):
            new_items = [_normalize_item(it) for it in items]
            await db.containers.update_one(
                {"_id": doc["_id"]}, {"$set": {"items": new_items}}
            )
            logging.info("Migrated container %s items", doc.get("number"))


# ---------- Helpers ----------
async def _get_container(number: int) -> dict:
    doc = await db.containers.find_one({"number": number}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Container not found")
    doc["items"] = [_normalize_item(it) for it in doc.get("items", [])]
    return doc


def _encode_share(container: dict) -> str:
    payload = {
        "v": 1,
        "container": {
            "number": container["number"],
            "name": container["name"],
            "items": [_normalize_item(i) for i in container.get("items", [])],
        },
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _decode_share(data: str) -> dict:
    s = data.strip()
    # allow prefix "nms1:"
    if s.startswith("nms1:"):
        s = s[len("nms1:"):]
    padded = s + "=" * (-len(s) % 4)
    try:
        raw = base64.urlsafe_b64decode(padded)
        obj = json.loads(raw)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid share payload")
    if not isinstance(obj, dict) or "container" not in obj:
        raise HTTPException(status_code=400, detail="Malformed payload")
    c = obj["container"]
    return {
        "number": int(c.get("number", 0)),
        "name": str(c.get("name", "")),
        "items": [_normalize_item(i) for i in c.get("items", [])],
    }


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"message": "NMS Storage Tracker API v2"}


@api_router.get("/containers", response_model=List[Container])
async def list_containers():
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    for d in docs:
        d["items"] = [_normalize_item(it) for it in d.get("items", [])]
    return [Container(**d) for d in docs]


@api_router.get("/containers/{number}", response_model=Container)
async def get_container(number: int):
    doc = await _get_container(number)
    return Container(**doc)


@api_router.put("/containers/{number}", response_model=Container)
async def update_container(number: int, payload: ContainerUpdate):
    update: dict = {}
    if payload.name is not None:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Name cannot be empty")
        update["name"] = name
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
    result["items"] = [_normalize_item(it) for it in result.get("items", [])]
    return Container(**result)


@api_router.post("/containers/{number}/items", response_model=Container)
async def add_item(number: int, payload: AddItemPayload):
    name = payload.item.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Item cannot be empty")
    doc = await _get_container(number)
    existing_names = {it["name"].lower() for it in doc["items"]}
    if name.lower() not in existing_names:
        new_item = {"name": name, "tags": list(payload.tags or [])}
        await db.containers.update_one(
            {"number": number},
            {"$push": {"items": new_item}},
        )
    doc = await _get_container(number)
    return Container(**doc)


@api_router.patch("/containers/{number}/items", response_model=Container)
async def update_item(number: int, payload: UpdateItemPayload):
    doc = await _get_container(number)
    items = doc["items"]
    target = payload.item.lower()
    found = False
    for it in items:
        if it["name"].lower() == target:
            it["tags"] = list(payload.tags or [])
            if payload.new_name and payload.new_name.strip():
                it["name"] = payload.new_name.strip()
            found = True
            break
    if not found:
        raise HTTPException(status_code=404, detail="Item not found")
    await db.containers.update_one(
        {"number": number}, {"$set": {"items": items}}
    )
    doc = await _get_container(number)
    return Container(**doc)


@api_router.delete("/containers/{number}/items", response_model=Container)
async def remove_item(number: int, payload: RemoveItemPayload):
    target = payload.item
    await db.containers.update_one(
        {"number": number},
        {"$pull": {"items": {"name": target}}},
    )
    doc = await _get_container(number)
    return Container(**doc)


@api_router.get("/search", response_model=List[SearchHit])
async def search_items(q: str = ""):
    q = q.strip()
    if not q:
        return []
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    q_lower = q.lower()
    hits: List[SearchHit] = []
    for d in docs:
        for it in d.get("items", []):
            it = _normalize_item(it)
            if q_lower in it["name"].lower() or any(
                q_lower in t.lower() for t in it["tags"]
            ):
                hits.append(SearchHit(
                    item=it["name"],
                    tags=it["tags"],
                    container_number=d["number"],
                    container_name=d["name"],
                ))
    hits.sort(key=lambda h: (0 if h.item.lower().startswith(q_lower) else 1, h.item.lower()))
    return hits


# --- Export / Import ---
@api_router.get("/export")
async def export_all():
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    for d in docs:
        d["items"] = [_normalize_item(it) for it in d.get("items", [])]
    return {"version": 1, "containers": docs}


@api_router.post("/import", response_model=List[Container])
async def import_all(payload: ImportPayload):
    """Replace containers with provided list (upsert by number)."""
    for c in payload.containers:
        doc = {
            "number": c.number,
            "name": c.name,
            "items": [{"name": i.name, "tags": list(i.tags or [])} for i in c.items],
        }
        await db.containers.update_one(
            {"number": c.number}, {"$set": doc}, upsert=True
        )
    cursor = db.containers.find({}, {"_id": 0}).sort("number", 1)
    docs = await cursor.to_list(length=100)
    for d in docs:
        d["items"] = [_normalize_item(it) for it in d.get("items", [])]
    return [Container(**d) for d in docs]


# --- Share (QR / link) ---
@api_router.get("/share/{number}")
async def share_encode(number: int):
    doc = await _get_container(number)
    return {"data": _encode_share(doc), "container": doc}


@api_router.post("/share/decode")
async def share_decode(payload: SharePayload):
    return {"container": _decode_share(payload.data)}


@api_router.post("/share/import", response_model=Container)
async def share_import(payload: ShareImportPayload):
    src = _decode_share(payload.data)
    target = await _get_container(payload.target_number)
    if payload.mode == "replace":
        target["items"] = src["items"]
    else:
        existing = {it["name"].lower() for it in target["items"]}
        for it in src["items"]:
            if it["name"].lower() not in existing:
                target["items"].append(it)
                existing.add(it["name"].lower())
    await db.containers.update_one(
        {"number": payload.target_number},
        {"$set": {"items": target["items"]}},
    )
    doc = await _get_container(payload.target_number)
    return Container(**doc)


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
    await seed_and_migrate()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
