import os
import time
import math
import random
from typing import List
from fastapi import FastAPI, Depends, HTTPException, Body, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
import google.generativeai as genai

import models
import schemas
import security
from database import engine, get_db

# Vytvoření tabulek
models.Base.metadata.create_all(bind=engine)

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- KONFIGURACE HRY ---
BASE_PRODUCTION = 20
PRODUCTION_MULTIPLIER = 1.35
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/token")

# --- MOCK DATA (Aby aplikace nespadla na chybějícím importu) ---
GAME_CONFIG_DATA = {
    "unitStats": {
        "Domobrana": {"attack": 15, "defense": 35, "speed": 7, "carry": 40, "cost": {"wood": 100, "clay": 100, "iron": 0, "crop": 50}, "trainTime": 10},
        "Štítonoše": {"attack": 30, "defense": 60, "speed": 5, "carry": 30, "cost": {"wood": 150, "clay": 150, "iron": 100, "crop": 70}, "trainTime": 20},
        "Těžká jízda": {"attack": 90, "defense": 40, "speed": 15, "carry": 80, "cost": {"wood": 400, "clay": 300, "iron": 400, "crop": 150}, "trainTime": 45},
        "Zaklínač": {"attack": 250, "defense": 150, "speed": 20, "carry": 10, "cost": {"wood": 2000, "clay": 2000, "iron": 2000, "crop": 1000}, "trainTime": 300}
    },
    "buildingData": {
        "woodcutter": {"name": "Dřevorubec", "cost": {"wood": 60, "clay": 15, "iron": 10, "crop": 0}, "time": 10, "requirements": [], "maxLevel": 20, "description": "Těží dřevo v okolních lesích."},
        "clay_pit": {"name": "Hliniště", "cost": {"wood": 10, "clay": 60, "iron": 10, "crop": 0}, "time": 10, "requirements": [], "maxLevel": 20, "description": "Těží hlínu pro stavbu."},
        "iron_mine": {"name": "Železný důl", "cost": {"wood": 15, "clay": 10, "iron": 60, "crop": 0}, "time": 15, "requirements": [], "maxLevel": 20, "description": "Těží železnou rudu."},
        "cropland": {"name": "Obilné pole", "cost": {"wood": 10, "clay": 10, "iron": 10, "crop": 0}, "time": 10, "requirements": [], "maxLevel": 20, "description": "Produkuje jídlo pro obyvatele."},
        "main_building": {"name": "Hlavní budova", "cost": {"wood": 100, "clay": 100, "iron": 100, "crop": 50}, "time": 30, "requirements": [], "maxLevel": 20, "description": "Sídlo vládce."},
        "barracks": {"name": "Kasárna", "cost": {"wood": 200, "clay": 150, "iron": 100, "crop": 50}, "time": 60, "requirements": [{"building": "main_building", "level": 3}], "maxLevel": 20, "description": "Výcvik pěchoty."},
        "stable": {"name": "Stáje", "cost": {"wood": 300, "clay": 400, "iron": 200, "crop": 100}, "time": 90, "requirements": [{"building": "barracks", "level": 3}], "maxLevel": 20, "description": "Výcvik jízdy."},
        "empty": {"name": "Prázdná parcela", "cost": {"wood": 0, "clay": 0, "iron": 0, "crop": 0}, "time": 0, "requirements": [], "maxLevel": 0, "description": ""}
    }
}

# --- DEPENDENCY: CURRENT USER ---
async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, security.SECRET_KEY, algorithms=[security.ALGORITHM])
        username: str = payload.get("sub")
        user_id: int = payload.get("id")
        if username is None or user_id is None:
            raise credentials_exception
    except Exception:
        raise credentials_exception
        
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user is None:
        raise credentials_exception
    return user

# --- GAME LOGIC FUNCTIONS ---
def get_production(level: int):
    if level == 0: return 5
    return math.floor(BASE_PRODUCTION * pow(PRODUCTION_MULTIPLIER, level - 1))

def get_cost(building_type: str, level: int):
    base_data = GAME_CONFIG_DATA["buildingData"].get(building_type, {}).get("cost", {"wood":50, "clay":50, "iron":50, "crop":50})
    # Jednoduchý multiplikátor
    mult = pow(1.3, level)
    return {
        "wood": math.floor(base_data["wood"] * mult),
        "clay": math.floor(base_data["clay"] * mult),
        "iron": math.floor(base_data["iron"] * mult),
        "crop": math.floor(base_data["crop"] * mult),
        "time": math.floor(30 * mult)
    }

def update_village_state(village: models.Village, db: Session):
    now = int(time.time() * 1000)
    
    # 1. Stavby
    active_construction = False
    for b in village.buildings:
        if b.is_under_construction and b.finish_time and b.finish_time <= now:
            b.level += 1
            b.is_under_construction = False
            b.finish_time = None
        elif b.is_under_construction:
            active_construction = True
    
    # 2. Produkce
    prod_per_hour = {"wood": 0, "clay": 0, "iron": 0, "crop": 0}
    for b in village.buildings:
        if not b.is_under_construction and b.type in ["woodcutter", "clay_pit", "iron_mine", "cropland"]:
             p = get_production(b.level)
             if b.type == "woodcutter": prod_per_hour["wood"] += p
             elif b.type == "clay_pit": prod_per_hour["clay"] += p
             elif b.type == "iron_mine": prod_per_hour["iron"] += p
             elif b.type == "cropland": prod_per_hour["crop"] += p
    
    for k in prod_per_hour:
        if prod_per_hour[k] == 0: prod_per_hour[k] = 5

    hours_passed = (now - village.last_update) / 3600000.0
    
    village.wood = min(village.wood + prod_per_hour["wood"] * hours_passed, 2000)
    village.clay = min(village.clay + prod_per_hour["clay"] * hours_passed, 2000)
    village.iron = min(village.iron + prod_per_hour["iron"] * hours_passed, 2000)
    village.crop = min(village.crop + prod_per_hour["crop"] * hours_passed, 2000)

    village.last_update = now
    
    # 3. Trénink
    if village.training_queue:
        new_queue = []
        queue_changed = False
        troops = dict(village.troops)
        
        for item in village.training_queue:
            if item["finishTime"] <= now:
                u = item["unit"]
                troops[u] = troops.get(u, 0) + item["amount"]
                queue_changed = True
            else:
                new_queue.append(item)
        
        if queue_changed:
            village.troops = troops
            village.training_queue = new_queue

    db.commit()
    return village

# --- ENDPOINTY ---

@app.get("/game/config")
def get_config():
    return GAME_CONFIG_DATA

# --- AUTH ENDPOINTS ---

@app.post("/auth/register", response_model=schemas.Token)
def register(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check exist
    existing_user = db.query(models.User).filter(models.User.username == user_data.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    # Create user
    hashed_pw = security.get_password_hash(user_data.password)
    now = int(time.time() * 1000)
    user = models.User(username=user_data.username, hashed_password=hashed_pw, created_at=now)
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Create Village
    v = models.Village(owner_id=user.id, last_update=now)
    db.add(v)
    db.commit()
    db.refresh(v)
    
    # Init Buildings
    initial_buildings = []
    for i in range(4): initial_buildings.append(models.Building(village_id=v.id, type="woodcutter", slot_index=i, level=1))
    for i in range(4, 8): initial_buildings.append(models.Building(village_id=v.id, type="clay_pit", slot_index=i, level=1))
    for i in range(8, 12): initial_buildings.append(models.Building(village_id=v.id, type="iron_mine", slot_index=i, level=1))
    for i in range(12, 18): initial_buildings.append(models.Building(village_id=v.id, type="cropland", slot_index=i, level=1))
    initial_buildings.append(models.Building(village_id=v.id, type="main_building", slot_index=0, level=1))
    for i in range(1, 10): initial_buildings.append(models.Building(village_id=v.id, type="empty", slot_index=i, level=0))
    
    db.add_all(initial_buildings)
    db.commit()
    
    # Generate Token
    access_token = security.create_access_token(data={"sub": user.username, "id": user.id})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/auth/token", response_model=schemas.Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = security.create_access_token(data={"sub": user.username, "id": user.id})
    return {"access_token": access_token, "token_type": "bearer"}

# Starý login endpoint pro zpětnou kompatibilitu UI (pokud nutné), ale přesměrujeme ho na logiku
# Pro tento refaktor doporučuji používat čistě /auth/token nebo /auth/register

@app.get("/game/state", response_model=schemas.GameState)
def get_game_state(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == current_user.id).first()
    if not village:
        raise HTTPException(status_code=404, detail="Village not found")
    
    update_village_state(village, db)
    
    buildings_data = []
    for b in village.buildings:
        next_cost = get_cost(b.type, b.level + 1) if b.type != "empty" else None
        curr_prod = get_production(b.level) if b.type in ["woodcutter", "clay_pit", "iron_mine", "cropland"] else None
        
        buildings_data.append({
            "id": str(b.id),
            "type": b.type,
            "level": b.level,
            "slotIndex": b.slot_index,
            "isUnderConstruction": b.is_under_construction,
            "finishTime": b.finish_time,
            "nextLevelCost": next_cost,
            "currentProduction": curr_prod
        })
        
    return {
        "resources": {
            "wood": village.wood, "clay": village.clay, 
            "iron": village.iron, "crop": village.crop
        },
        "buildings": buildings_data,
        "troops": village.troops,
        "hero": {"name": "Vojvoda", "level": 1, "status": "HOME"},
        "trainingQueue": village.training_queue,
        "reports": []
    }

@app.post("/buildings/upgrade")
def upgrade_building(req: schemas.UpgradeRequest, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == current_user.id).first()
    if not village: raise HTTPException(404)
    update_village_state(village, db)
    
    if (village.wood < req.cost.wood or village.clay < req.cost.clay or 
        village.iron < req.cost.iron or village.crop < req.cost.crop):
        raise HTTPException(400, "Not enough resources")
        
    village.wood -= req.cost.wood
    village.clay -= req.cost.clay
    village.iron -= req.cost.iron
    village.crop -= req.cost.crop
    
    building = db.query(models.Building).filter(models.Building.id == int(req.buildingId)).first()
    if building and building.village_id == village.id: # Bezpečnostní kontrola
        building.type = req.type
        building.is_under_construction = True
        now = int(time.time() * 1000)
        building.finish_time = now + (req.time * 1000)
    
    db.commit()
    return get_game_state(current_user, db)

@app.post("/training/train")
def train_troops(req: schemas.TrainRequest, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == current_user.id).first()
    if not village: raise HTTPException(404)
    
    # Cena (pro MVP hardcoded zde, správně by měla být z Configu)
    # Zde použijeme mock data
    unit_stats = GAME_CONFIG_DATA["unitStats"].get(req.unit)
    if not unit_stats: raise HTTPException(400, "Unknown unit")
    
    cost = unit_stats["cost"]
    total_cost = {k: v * req.amount for k, v in cost.items()}
    
    if (village.wood < total_cost["wood"] or village.clay < total_cost["clay"] or 
        village.iron < total_cost["iron"] or village.crop < total_cost["crop"]):
        raise HTTPException(400, "No resources")
    
    village.wood -= total_cost["wood"]
    village.clay -= total_cost["clay"]
    village.iron -= total_cost["iron"]
    village.crop -= total_cost["crop"]
    
    now = int(time.time() * 1000)
    last_finish = now
    if village.training_queue:
        last_finish = village.training_queue[-1]["finishTime"]
        if last_finish < now: last_finish = now
    
    duration = unit_stats["trainTime"] * 1000 * req.amount
    
    new_item = {
        "id": f"q-{random.randint(1000,9999)}",
        "unit": req.unit,
        "amount": req.amount,
        "startTime": last_finish,
        "finishTime": last_finish + duration
    }
    
    q = list(village.training_queue)
    q.append(new_item)
    village.training_queue = q
    
    db.commit()
    return get_game_state(current_user, db)

@app.get("/map")
def get_map(x: int, y: int, range: int = 3):
    tiles = []
    for dy in range(range, -range - 1, -1):
        for dx in range(-range, range + 1):
            cx, cy = x + dx, y + dy
            seed = abs(cx * 17 + cy * 23)
            
            tile_type = "NATURE"
            details = None
            monsters = None
            
            if cx == 0 and cy == 0:
                tile_type = "MY_VILLAGE"
                details = {"name": "Vlčí Hrádek", "player": "Hráč", "population": 100}
            elif seed % 15 == 0:
                tile_type = "ENEMY_VILLAGE"
                details = {"name": f"Osada {cx}|{cy}", "player": "NPC", "population": seed % 100}
            
            terrain = "Pláně"
            if seed % 5 == 0: terrain = "Temný hvozd"
            elif seed % 5 == 1: terrain = "Skalisté hory"
            
            tiles.append({
                "x": cx, "y": cy, "type": tile_type, 
                "terrain": terrain, "details": details, "monsters": monsters
            })
    return tiles

@app.post("/map/scout")
async def scout_location(data: dict = Body(...)):
    if not GEMINI_API_KEY:
        return {"report": "Zvědové se vrátili, ale mlčí. (Chybí API klíč)"}
    
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-pro")
        prompt = (f"Jsi vypravěč RPG. Hráč poslal zvědy na [{data.get('x')}, {data.get('y')}], "
                  f"což je {data.get('context')}. Napiš 2 krátké temné věty o tom, co viděli.")
        response = await model.generate_content_async(prompt)
        return {"report": response.text}
    except Exception as e:
        print(f"Gemini error: {e}")
        return {"report": "Zvědové zmizeli v mlze."}