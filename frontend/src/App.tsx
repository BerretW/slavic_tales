import React, { useState, useEffect, useCallback } from 'react';
import ResourceHeader from './components/Layout/ResourceHeader';
import FieldsView from './components/Views/FieldsView';
import TownView from './components/Views/TownView';
import MapView from './components/Views/MapView';
import ReportsView from './components/Views/ReportsView';
import BuildingModal from './components/BuildingModal';
import AuthScreen from './components/Auth/AuthScreen';
import LobbyBrowser from './components/Lobby/LobbyBrowser';
import { Resources, Building, BuildingType, ViewMode, UnitType, Hero, TrainingQueueItem, Adventure, CombatReport, User, Lobby, GameConfig, BuildingID } from './types';
import { INITIAL_RESOURCES, STORAGE_BASE_CAPACITY, STORAGE_MULTIPLIER } from './constants';
import * as api from './services/api';

const App: React.FC = () => {
  // --- APP FLOW STATE ---
  const [user, setUser] = useState<User | null>(null);
  const [lobby, setLobby] = useState<Lobby | null>(null);

  // --- GAME STATE ---
  const [loading, setLoading] = useState(true);
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(null);
  const [resources, setResources] = useState<Resources>(INITIAL_RESOURCES);
  const [view, setView] = useState<ViewMode>('FIELDS');
  const [buildings, setBuildings] = useState<Building[]>([]);
  // Troops are now a dynamic record of strings, not just the Enum
  const [troops, setTroops] = useState<Record<string, number>>({});
  const [hero, setHero] = useState<Hero | null>(null);
  const [trainingQueue, setTrainingQueue] = useState<TrainingQueueItem[]>([]);
  const [reports, setReports] = useState<CombatReport[]>([]);
  
  const [capacity, setCapacity] = useState({ warehouse: STORAGE_BASE_CAPACITY, granary: STORAGE_BASE_CAPACITY });
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [showAdventureModal, setShowAdventureModal] = useState(false);
  const [availableAdventures, setAvailableAdventures] = useState<Adventure[]>([]);

  // --- Initial Load Loop ---
  useEffect(() => {
    if (!user || !lobby) return;

    const loadGame = async () => {
        try {
            setLoading(true);
            // 1. Fetch Config (Definitions)
            const config = await api.fetchGameConfig();
            setGameConfig(config);

            // 2. Fetch State
            const data = await api.fetchGameState();
            if (data) {
                setResources(data.resources);
                setBuildings(data.buildings);
                setTroops(data.troops);
                setHero(data.hero);
                setTrainingQueue(data.trainingQueue);
                setReports(data.reports);
            }
            const adventures = await api.getAdventures();
            setAvailableAdventures(adventures);
        } catch (e) {
            console.error("Failed to load game state", e);
        } finally {
            setLoading(false);
        }
    };
    loadGame();
  }, [user, lobby]);

  const calculateProduction = useCallback(() => {
    let prod = { wood: 0, clay: 0, iron: 0, crop: 0 };
    
    // We use server calculated currentProduction if available, otherwise 0
    buildings.forEach(b => {
      if (b.currentProduction) {
          if (b.type === BuildingID.WOODCUTTER) prod.wood += b.currentProduction;
          if (b.type === BuildingID.CLAY_PIT) prod.clay += b.currentProduction;
          if (b.type === BuildingID.IRON_MINE) prod.iron += b.currentProduction;
          if (b.type === BuildingID.CROPLAND) prod.crop += b.currentProduction;
      }
    });
    
    if (buildings.length === 0) return prod;

    return prod;
  }, [buildings]);

  const updateCapacity = useCallback(() => {
    let wh = STORAGE_BASE_CAPACITY;
    let gr = STORAGE_BASE_CAPACITY;
    buildings.forEach(b => {
      if (b.type === BuildingID.WAREHOUSE) wh *= Math.pow(STORAGE_MULTIPLIER, b.level);
      if (b.type === BuildingID.GRANARY) gr *= Math.pow(STORAGE_MULTIPLIER, b.level);
    });
    setCapacity({ warehouse: Math.floor(wh), granary: Math.floor(gr) });
  }, [buildings]);

  useEffect(() => {
    if (!user || !lobby || !gameConfig) return;
    updateCapacity();
    const timer = setInterval(async () => {
      const production = calculateProduction();
      const currentRes = {
        wood: Math.min(resources.wood + production.wood / 3600, capacity.warehouse),
        clay: Math.min(resources.clay + production.clay / 3600, capacity.warehouse),
        iron: Math.min(resources.iron + production.iron / 3600, capacity.warehouse),
        crop: Math.min(resources.crop + production.crop / 3600, capacity.granary),
      };
      setResources(currentRes);

      const eventResult = await api.processGameEvents(currentRes);
      if (eventResult) {
          setBuildings(eventResult.buildings);
          setTroops(eventResult.troops);
          setHero({...eventResult.hero});
          setTrainingQueue(eventResult.trainingQueue);
          setReports(eventResult.reports);
          setResources(eventResult.resources);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [calculateProduction, updateCapacity, capacity.warehouse, capacity.granary, resources, user, lobby, gameConfig]);

  // --- ACTIONS ---
  const handleUpgrade = async (type: BuildingType) => {
    if (!selectedBuilding || !gameConfig) return;
    
    let cost;
    if (selectedBuilding.nextLevelCost) {
        cost = selectedBuilding.nextLevelCost;
    } else {
        const buildingData = gameConfig.buildingData[type];
        if (buildingData) {
            cost = { ...buildingData.cost, time: buildingData.time };
        }
    }

    if (cost) {
        const result = await api.upgradeBuilding(selectedBuilding.id, type, cost, cost.time);
        if (result) {
            setResources(result.resources);
            setBuildings(result.buildings); 
            setSelectedBuilding(null);
        }
    }
  };

  const handleTroopUpdate = (newTroops: Record<string, number>, newRes: Resources, newQueue: TrainingQueueItem[]) => {
      setTrainingQueue(newQueue);
      setResources(newRes);
  };

  const handleStartAdventure = async (adv: Adventure) => {
      if (!hero || hero.status !== 'HOME') return;
      const updatedHero = await api.startAdventure(adv.id);
      if (updatedHero) {
          setHero({...updatedHero});
          setShowAdventureModal(false);
      }
  };

  const NavButton = ({ mode, icon, label, badge }: { mode: ViewMode, icon: string, label: string, badge?: number }) => (
      <button 
        onClick={() => setView(mode)}
        className={`
            relative w-12 h-12 md:w-16 md:h-16 rounded-full border-2 shadow-xl transition-all
            flex items-center justify-center text-xl md:text-2xl
            ${view === mode 
                ? 'bg-[#bda885] border-[#3e2723] text-[#3e2723] scale-110 z-10' 
                : 'bg-[#3e2723] border-[#5c4d3c] text-[#a8a29e] hover:bg-[#5c4d3c]'}
        `}
      >
        {icon}
        {badge && badge > 0 && <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] rounded-full w-5 h-5 flex items-center justify-center border border-white">{badge}</span>}
        {view === mode && (
            <div className="absolute -bottom-6 text-[10px] font-bold text-[#e2e2e2] bg-[#3e2723] px-2 rounded border border-[#5c4d3c]">
                {label}
            </div>
        )}
      </button>
  );

  // --- RENDER FLOW ---

  if (!user) {
      return <AuthScreen onLogin={setUser} />;
  }

  if (!lobby) {
      return <LobbyBrowser onJoin={setLobby} />;
  }

  if (loading || !gameConfig) return <div className="min-h-screen flex items-center justify-center bg-black text-[#d4c5a7] font-bold game-font">Načítání světa {lobby.name}...</div>;

  return (
    <div className="min-h-screen flex flex-col font-sans text-[#2a2a2a]">
      <ResourceHeader resources={resources} capacity={capacity} production={calculateProduction()} hero={hero} />

      <div className="flex-1 w-full max-w-7xl mx-auto p-2 md:p-4 grid grid-cols-1 lg:grid-cols-[250px_1fr_250px] gap-4">
        
        {/* LEFT COLUMN */}
        <div className="space-y-4 hidden lg:block">
            <div className="parchment-box">
                <div className="parchment-header"><span>{lobby.name}</span></div>
                <div className="parchment-content space-y-2">
                    <p className="text-[#7f1d1d] font-bold text-xs">Vládce: {user.username}</p>
                    <p className="text-xs">Rychlost: {lobby.config.speed}x</p>
                    <p className="text-xs">Populace: {buildings.reduce((acc, b) => acc + b.level, 10)}</p>
                </div>
            </div>
            <div className="parchment-box">
                <div className="parchment-header"><span>Armáda</span></div>
                <div className="parchment-content">
                   <div className="text-xs space-y-1">
                       {/* Dynamically render troops list based on state, not Enum */}
                       {Object.entries(troops).map(([unitName, count]) => {
                           // Try to map back to original Enum for icon if possible, else generic
                           const isSpecial = unitName === UnitType.WITCHER;
                           return (
                               <div key={unitName} className={`flex justify-between ${isSpecial ? 'text-[#7f1d1d] font-bold' : ''}`}>
                                   <span>
                                       {unitName === UnitType.LEGIONNAIRE && '🛡️'}
                                       {unitName === UnitType.PRAETORIAN && '⚔️'}
                                       {unitName === UnitType.CAVALRY && '🐎'}
                                       {unitName === UnitType.WITCHER && '🐺'}
                                       {unitName === 'Lukostřelec' && '🏹'}
                                       {' ' + unitName}:
                                   </span> 
                                   <b>{count}</b>
                               </div>
                           );
                       })}
                   </div>
                </div>
            </div>
        </div>

        {/* CENTER COLUMN */}
        <div className="flex flex-col items-center">
            <div className="flex gap-4 mb-6 pt-2">
                <NavButton mode="FIELDS" icon="🌾" label="Panství" />
                <NavButton mode="TOWN" icon="🏰" label="Hradiště" />
                <NavButton mode="MAP" icon="🗺️" label="Svět" />
                <NavButton mode="REPORTS" icon="📜" label="Zprávy" badge={reports.filter(r => !r.read).length} />
            </div>

            <div className="w-full relative">
                 {view === 'FIELDS' && <FieldsView buildings={buildings} onSlotClick={setSelectedBuilding} gameConfig={gameConfig} />}
                 {view === 'TOWN' && <TownView buildings={buildings} onSlotClick={setSelectedBuilding} gameConfig={gameConfig} />}
                 {view === 'MAP' && <MapView troops={troops} gameConfig={gameConfig} onAction={(t, r) => { setTroops(t); setResources(r); }} />}
                 {view === 'REPORTS' && <ReportsView reports={reports} />}
            </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-4">
            <div className="parchment-box">
                <div className="parchment-header text-center">Vojvoda</div>
                 <div className="relative h-32 flex justify-center items-center mt-2 cursor-pointer group" onClick={() => setShowAdventureModal(true)}>
                     <div className={`w-20 h-20 rounded-full border-4 ${hero?.status === 'HOME' ? 'border-green-700' : 'border-gray-600 grayscale'} bg-[#3e2723] overflow-hidden shadow-lg group-hover:scale-105 transition-transform`}>
                        {hero?.imageUrl ? (
                             <img src={hero.imageUrl} alt="Hero" className="w-full h-full object-cover" />
                        ) : (
                             <div className="w-full h-full flex items-center justify-center text-4xl">🤴</div>
                        )}
                     </div>
                     <div className="absolute -bottom-2 bg-[#d4c5a7] border border-[#5c4d3c] px-3 py-1 rounded shadow text-xs font-bold text-[#3e2723]">
                         {hero ? `${hero.name} (Lv.${hero.level})` : '---'}
                         <div className="text-[9px] uppercase tracking-wider">{hero?.status === 'HOME' ? 'Připraven' : 'Na stezce'}</div>
                     </div>
                 </div>
            </div>
        </div>
      </div>

      <BuildingModal 
        building={selectedBuilding} 
        resources={resources} 
        troops={troops}
        queue={trainingQueue}
        gameConfig={gameConfig}
        allBuildings={buildings}
        onClose={() => setSelectedBuilding(null)}
        onUpgrade={handleUpgrade}
        onTrain={handleTroopUpdate}
      />

      {showAdventureModal && hero && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
              <div className="parchment-box w-full max-w-md p-0 overflow-hidden">
                  <div className="parchment-header">
                      <span>Zaklínačské zakázky</span>
                      <button onClick={() => setShowAdventureModal(false)} className="text-[#e2e2e2]">✕</button>
                  </div>
                  <div className="p-4 bg-[#d4c5a7]">
                      {hero.status !== 'HOME' ? (
                          <div className="text-center py-4 font-bold text-[#7f1d1d]">Vojvoda je na výpravě.</div>
                      ) : (
                          <div className="space-y-3">
                              {/* Renders adventures dynamically from API state */}
                              {availableAdventures.map(adv => (
                                  <div key={adv.id} className="border border-[#5c4d3c] bg-[#e6dec8] p-3 rounded flex justify-between items-center hover:brightness-95 cursor-pointer shadow-sm relative overflow-hidden" onClick={() => handleStartAdventure(adv)}>
                                      {adv.imageUrl && (
                                          <div className="absolute inset-0 opacity-20">
                                              <img src={adv.imageUrl} alt="Adventure BG" className="w-full h-full object-cover" />
                                          </div>
                                      )}
                                      <div className="relative z-10">
                                          <div className="font-bold text-[#3e2723]">{adv.name}</div>
                                          <div className="text-xs text-gray-700">⏱️ {adv.durationSeconds}s | ⭐ {adv.xpReward} XP</div>
                                      </div>
                                      <div className={`relative z-10 text-xs font-bold px-2 py-1 rounded ${adv.difficulty === 'EASY' ? 'bg-green-200 text-green-900' : adv.difficulty === 'MEDIUM' ? 'bg-yellow-200 text-yellow-900' : 'bg-red-200 text-red-900'}`}>
                                          {adv.difficulty}
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;