from pydantic import BaseModel
from typing import List, Dict, Optional, Any

class UserLogin(BaseModel):
    username: str

class ResourceSet(BaseModel):
    wood: float
    clay: float
    iron: float
    crop: float

class BuildingSchema(BaseModel):
    id: str
    type: str
    level: int
    slotIndex: int
    isUnderConstruction: bool
    finishTime: Optional[int] = None
    nextLevelCost: Optional[dict] = None
    currentProduction: Optional[int] = None

    class Config:
        from_attributes = True

class HeroSchema(BaseModel):
    name: str
    level: int
    status: str
    imageUrl: Optional[str] = None

class TrainingItemSchema(BaseModel):
    id: str
    unit: str
    amount: int
    startTime: int
    finishTime: int

class GameState(BaseModel):
    resources: ResourceSet
    buildings: List[BuildingSchema]
    troops: Dict[str, int]
    hero: HeroSchema
    trainingQueue: List[TrainingItemSchema]
    reports: List[Any] = []

class UpgradeRequest(BaseModel):
    buildingId: str
    type: str
    time: int # sekund
    cost: ResourceSet

class TrainRequest(BaseModel):
    unit: str
    amount: int