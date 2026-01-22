import os
import time
import math
import random
from typing import List
from fastapi import FastAPI, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
import google.generativeai as genai

import models
import schemas
from database import engine, get_db

# Vytvoření tabulek
models.Base.metadata.create_all(bind=engine)

app = FastAPI()

# Konfigurace CORS (i když přes Nginx to není nutné, hodí se pro dev)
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

# Statická data (v reálu by mohla být v DB, ale pro MVP stačí zde)
BUILDING_STATS = {
    "woodcutter": {"prod": True}, "clay_pit": {"prod": True}, 
    "iron_mine": {"prod": True}, "cropland": {"prod": True}
}

# --- POMOCNÉ FUNKCE ---

def get_production(level: int):
    if level == 0: return 5
    return math.floor(BASE_PRODUCTION * pow(PRODUCTION_MULTIPLIER, level - 1))

def get_cost(building_type: str, level: int):
    # Zjednodušený výpočet ceny pro backend
    base = 50 # Base cost placeholder
    mult = pow(1.3, level)
    return {
        "wood": math.floor(base * mult),
        "clay": math.floor(base * mult),
        "iron": math.floor(base * mult),
        "crop": math.floor(base * mult),
        "time": math.floor(30 * mult)
    }

def update_village_state(village: models.Village, db: Session):
    now = int(time.time() * 1000)
    
    # 1. Zpracování dokončených staveb
    active_construction = False
    for b in village.buildings:
        if b.is_under_construction and b.finish_time and b.finish_time <= now:
            b.level += 1
            b.is_under_construction = False
            b.finish_time = None
        elif b.is_under_construction:
            active_construction = True
    
    # 2. Produkce surovin
    # Spočítáme produkci za hodinu
    prod_per_hour = {"wood": 0, "clay": 0, "iron": 0, "crop": 0}
    for b in village.buildings:
        if not b.is_under_construction and b.type in ["woodcutter", "clay_pit", "iron_mine", "cropland"]:
             p = get_production(b.level)
             if b.type == "woodcutter": prod_per_hour["wood"] += p
             elif b.type == "clay_pit": prod_per_hour["clay"] += p
             elif b.type == "iron_mine": prod_per_hour["iron"] += p
             elif b.type == "cropland": prod_per_hour["crop"] += p
    
    # Přičteme suroviny podle času od posledního update
    # Pokud byla základní produkce 0, dáme alespoň 5 (base)
    for k in prod_per_hour:
        if prod_per_hour[k] == 0: prod_per_hour[k] = 5

    hours_passed = (now - village.last_update) / 3600000.0
    
    village.wood += prod_per_hour["wood"] * hours_passed
    village.clay += prod_per_hour["clay"] * hours_passed
    village.iron += prod_per_hour["iron"] * hours_passed
    village.crop += prod_per_hour["crop"] * hours_passed
    
    # Cap storage (zjednodušeně 2000 pro MVP)
    STORAGE_CAP = 2000
    village.wood = min(village.wood, STORAGE_CAP)
    village.clay = min(village.clay, STORAGE_CAP)
    village.iron = min(village.iron, STORAGE_CAP)
    village.crop = min(village.crop, STORAGE_CAP)

    village.last_update = now
    
    # 3. Trénink jednotek (Zjednodušená fronta)
    if village.training_queue:
        new_queue = []
        queue_changed = False
        troops = dict(village.troops) # Copy dict
        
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
    # Vracíme statický config, frontend ho očekává
    # Zde vracíme zjednodušenou verzi, v produkci by to šlo z JSON souboru nebo DB
    from api_data import MOCK_UNIT_DATA, MOCK_BUILDING_DATA # (Lze vložit data přímo sem)
    # Pro stručnost vracíme prázdné nebo základní
    # Frontend má fallbacky, ale pro správnou funkci potřebujeme data
    # V reálném nasazení zde zkopíruj DB_UNIT_DATA a DB_BUILDING_DATA z původního api.ts
    # Pro tuto ukázku předpokládáme, že frontend má data nebo si je zde dodefinujeme
    return {
        "unitStats": {}, 
        "buildingData": {}
    } 
    # POZNÁMKA: Pro plnou funkčnost je potřeba přenést konstanty z frontend api.ts sem.

@app.post("/auth/login")
def login(user_data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == user_data.username).first()
    if not user:
        now = int(time.time() * 1000)
        user = models.User(username=user_data.username, created_at=now)
        db.add(user)
        db.commit()
        db.refresh(user)
        
        # Vytvoření vesnice
        v = models.Village(owner_id=user.id, last_update=now)
        db.add(v)
        db.commit()
        db.refresh(v)
        
        # Init buildings
        initial_buildings = []
        # Pole
        for i in range(4): initial_buildings.append(models.Building(village_id=v.id, type="woodcutter", slot_index=i, level=1))
        for i in range(4, 8): initial_buildings.append(models.Building(village_id=v.id, type="clay_pit", slot_index=i, level=1))
        for i in range(8, 12): initial_buildings.append(models.Building(village_id=v.id, type="iron_mine", slot_index=i, level=1))
        for i in range(12, 18): initial_buildings.append(models.Building(village_id=v.id, type="cropland", slot_index=i, level=1))
        
        # Město
        initial_buildings.append(models.Building(village_id=v.id, type="main_building", slot_index=0, level=1))
        # Empty slots
        for i in range(1, 10): initial_buildings.append(models.Building(village_id=v.id, type="empty", slot_index=i, level=0))
        
        db.add_all(initial_buildings)
        db.commit()
        
    return {"id": str(user.id), "username": user.username}

@app.get("/game/state", response_model=schemas.GameState)
def get_game_state(user_id: int, db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == user_id).first()
    if not village:
        raise HTTPException(status_code=404, detail="Village not found")
    
    update_village_state(village, db)
    
    # Mapování DB objektů na Pydantic schéma
    buildings_data = []
    for b in village.buildings:
        # Vypočítat nextLevelCost a production pro frontend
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
def upgrade_building(user_id: int, req: schemas.UpgradeRequest, db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == user_id).first()
    if not village: raise HTTPException(404)
    update_village_state(village, db) # Update first to get fresh resources
    
    # Validace surovin
    if (village.wood < req.cost.wood or village.clay < req.cost.clay or 
        village.iron < req.cost.iron or village.crop < req.cost.crop):
        raise HTTPException(400, "Not enough resources")
        
    # Odečtení
    village.wood -= req.cost.wood
    village.clay -= req.cost.clay
    village.iron -= req.cost.iron
    village.crop -= req.cost.crop
    
    # Najít budovu a spustit stavbu
    building = db.query(models.Building).filter(models.Building.id == int(req.buildingId)).first()
    if building:
        building.type = req.type # Pro případ stavby na prázdném místě
        building.is_under_construction = True
        now = int(time.time() * 1000)
        building.finish_time = now + (req.time * 1000)
    
    db.commit()
    return get_game_state(user_id, db)

@app.post("/training/train")
def train_troops(user_id: int, req: schemas.TrainRequest, db: Session = Depends(get_db)):
    village = db.query(models.Village).filter(models.Village.owner_id == user_id).first()
    if not village: raise HTTPException(404)
    
    # Zde by byla logika ceny (potřeba načíst stats jednotky)
    # Pro ukázku jen fixní cena
    cost = {"wood": 100 * req.amount, "clay": 100 * req.amount, "iron": 100 * req.amount, "crop": 50 * req.amount}
    
    if village.wood < cost["wood"]: raise HTTPException(400, "No resources")
    
    village.wood -= cost["wood"]
    village.clay -= cost["clay"]
    village.iron -= cost["iron"]
    village.crop -= cost["crop"]
    
    now = int(time.time() * 1000)
    # Najít konec fronty
    last_finish = now
    if village.training_queue:
        last_finish = village.training_queue[-1]["finishTime"]
        if last_finish < now: last_finish = now
    
    duration = 10 * 1000 * req.amount # 10s per unit dummy value
    
    new_item = {
        "id": f"q-{random.randint(1000,9999)}",
        "unit": req.unit,
        "amount": req.amount,
        "startTime": last_finish,
        "finishTime": last_finish + duration
    }
    
    # SQLAlchemy mutable JSON workaround: re-assign list
    q = list(village.training_queue)
    q.append(new_item)
    village.training_queue = q
    
    db.commit()
    return get_game_state(user_id, db)

@app.get("/map")
def get_map(x: int, y: int, range: int = 3):
    # Generování mapy (deterministické podle souřadnic)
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
    # Integrace Gemini pro generování reportu
    if not GEMINI_API_KEY:
        return {"report": "Zvědové se vrátili, ale mlčí. (Chybí API klíč)"}
    
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-pro")
        
        coords = f"[{data.get('x')}, {data.get('y')}]"
        context = data.get('context', 'neznámé území')
        
        prompt = (f"Jsi vypravěč RPG hry. Hráč poslal zvědy na {coords}, "
                  f"což je {context}. Napiš 2 velmi krátké, úderné, temné věty o tom, co viděli.")
        
        response = await model.generate_content_async(prompt)
        return {"report": response.text}
    except Exception as e:
        print(f"Gemini error: {e}")
        return {"report": "Zvědové zmizeli beze stopy."}