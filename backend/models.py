from sqlalchemy import Column, Integer, String, Float, ForeignKey, JSON, BigInteger, Boolean
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)  # NOVÉ: Uložení hesla
    created_at = Column(BigInteger)
    
    villages = relationship("Village", back_populates="owner")

class Village(Base):
    __tablename__ = "villages"
    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"))
    name = Column(String, default="Osada")
    
    # Zdroje
    wood = Column(Float, default=800.0)
    clay = Column(Float, default=800.0)
    iron = Column(Float, default=800.0)
    crop = Column(Float, default=800.0)
    
    last_update = Column(BigInteger)
    
    owner = relationship("User", back_populates="villages")
    buildings = relationship("Building", back_populates="village")
    
    troops = Column(JSON, default={}) 
    training_queue = Column(JSON, default=[])

class Building(Base):
    __tablename__ = "buildings"
    id = Column(Integer, primary_key=True, index=True)
    village_id = Column(Integer, ForeignKey("villages.id"))
    type = Column(String)
    level = Column(Integer, default=0)
    slot_index = Column(Integer)
    
    is_under_construction = Column(Boolean, default=False)
    finish_time = Column(BigInteger, nullable=True)
    
    village = relationship("Village", back_populates="buildings")