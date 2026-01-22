import React, { useState, useEffect } from 'react';
import { Building, BuildingType, Resources, UnitType, TrainingQueueItem, GameConfig, Requirement, BuildingID } from '../types';
import * as api from '../services/api';
import { getCostForLevel } from '../constants';

interface Props {
  building: Building | null;
  resources: Resources;
  troops?: Record<string, number>;
  queue?: TrainingQueueItem[];
  gameConfig: GameConfig;
  allBuildings: Building[]; 
  onClose: () => void;
  onUpgrade: (type: BuildingType) => void;
  onTrain?: (newTroops: Record<string, number>, newRes: Resources, newQueue: TrainingQueueItem[]) => void;
}

const BuildingModal: React.FC<Props> = ({ building, resources, troops, queue, gameConfig, allBuildings, onClose, onUpgrade, onTrain }) => {
  const [activeTab, setActiveTab] = useState<'UPGRADE' | 'TRAIN'>('UPGRADE');
  const [trainAmount, setTrainAmount] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<string>(UnitType.LEGIONNAIRE);
  const [training, setTraining] = useState(false);

  // Helper to get name from config
  const getBuildingName = (type: string) => gameConfig.buildingData[type]?.name || type;

  // Auto-switch to TRAIN tab
  useEffect(() => {
    if (building && ([BuildingID.BARRACKS, BuildingID.STABLE] as string[]).includes(building.type) && building.level > 0) {
        setActiveTab('TRAIN');
    } else {
        setActiveTab('UPGRADE');
    }
  }, [building]);

  if (!building) return null;

  const nextLevel = building.level + 1;
  const isNewBuild = building.type === BuildingID.EMPTY;
  const canTrain = ([BuildingID.BARRACKS, BuildingID.STABLE] as string[]).includes(building.type) && !isNewBuild;

  const currentBuildingStats = gameConfig.buildingData[building.type];

  // Check requirements
  const checkRequirements = (reqs: Requirement[]) => {
      const missing: string[] = [];
      reqs.forEach(req => {
          const existing = allBuildings.find(b => b.type === req.building);
          if (!existing || existing.level < req.level) {
              missing.push(`${getBuildingName(req.building)} (Lv. ${req.level})`);
          }
      });
      return missing;
  };

  // --- TRAIN LOGIC ---
  const handleTrain = async () => {
      setTraining(true);
      try {
        const res = await api.addToTrainingQueue(selectedUnit as UnitType, trainAmount);
        if (res && res.success && onTrain) {
            onTrain(troops || {}, res.resources, res.trainingQueue); 
            setTrainAmount(1);
        }
      } catch (e) {
          console.error(e);
      } finally {
          setTraining(false);
      }
  };

  // --- RENDER CONTENT ---
  const renderUpgrade = () => {
    const options = isNewBuild 
      ? Object.keys(gameConfig.buildingData).filter(k => k !== BuildingID.EMPTY) as BuildingType[]
      : [building.type];

    return (
        <div className="space-y-4">
             {options.map(type => {
            const data = gameConfig.buildingData[type];
            if (!data) return null;

            let cost;
            if (building.type === type && building.nextLevelCost) {
                cost = building.nextLevelCost;
            } else {
                const rawCost = getCostForLevel(type, 1, {[type]: data.cost});
                cost = { ...rawCost, time: rawCost.time };
            }

            const missingReqs = checkRequirements(data.requirements || []);
            const isLocked = missingReqs.length > 0;

            // Unique buildings restriction
            const uniqueBuildings = [BuildingID.MAIN_BUILDING, BuildingID.BARRACKS, BuildingID.STABLE, BuildingID.ACADEMY, BuildingID.SMITHY, BuildingID.WALL];
            const alreadyBuilt = allBuildings.some(b => b.type === type);
            if (isNewBuild && (uniqueBuildings as string[]).includes(type) && alreadyBuilt) {
                 return null; 
            }
            
            const canAfford = 
              resources.wood >= cost.wood &&
              resources.clay >= cost.clay &&
              resources.iron >= cost.iron &&
              resources.crop >= cost.crop;

            return (
              <div key={type} className={`bg-stone-900/50 p-4 rounded border ${isLocked ? 'border-red-900 opacity-70' : 'border-stone-700'}`}>
                <div className="flex justify-between items-center mb-2">
                  <div className="flex flex-col">
                     <span className="text-lg font-bold text-stone-200">{data.name} <span className="text-sm text-stone-500">Úroveň {isNewBuild ? 1 : nextLevel}</span></span>
                     <span className="text-xs text-stone-400 italic">{data.description}</span>
                  </div>
                  
                  {/* Building Image Preview (Small) */}
                  {data.imageUrl && (
                      <div className="w-12 h-12 border border-stone-600 rounded overflow-hidden mr-4">
                          <img src={data.imageUrl} alt={data.name} className="w-full h-full object-cover" />
                      </div>
                  )}

                  <span className="text-xs text-stone-400">⏱️ {cost.time}s</span>
                </div>

                {isLocked ? (
                    <div className="text-red-500 text-xs font-bold mb-2">
                        🔒 Vyžaduje: {missingReqs.join(', ')}
                    </div>
                ) : (
                    <div className="grid grid-cols-4 gap-2 mb-4 text-sm font-mono">
                        <div className={resources.wood < cost.wood ? 'text-red-500' : 'text-green-400'}>🌲 {cost.wood}</div>
                        <div className={resources.clay < cost.clay ? 'text-red-500' : 'text-green-400'}>🧱 {cost.clay}</div>
                        <div className={resources.iron < cost.iron ? 'text-red-500' : 'text-green-400'}>⛏️ {cost.iron}</div>
                        <div className={resources.crop < cost.crop ? 'text-red-500' : 'text-yellow-400'}>🌾 {cost.crop}</div>
                    </div>
                )}

                <button
                  onClick={() => onUpgrade(type)}
                  disabled={isLocked || !canAfford || building.isUnderConstruction}
                  className={`
                    w-full py-2 px-4 rounded font-bold shadow-md transition-all
                    ${(isLocked || !canAfford) 
                        ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                        : 'bg-green-700 hover:bg-green-600 text-white hover:shadow-green-500/20'}
                  `}
                >
                  {building.isUnderConstruction 
                    ? 'Stavba již probíhá' 
                    : (isLocked ? 'Uzamčeno' : (!canAfford ? 'Nedostatek surovin' : (isNewBuild ? 'Postavit' : 'Vylepšit na další úroveň')))}
                </button>
              </div>
            );
          })}
        </div>
    );
  };

  const renderTraining = () => {
      const now = Date.now();
      const availableUnits = Object.keys(gameConfig.unitStats);
      const unitStats = gameConfig.unitStats[selectedUnit];
      
      if (!unitStats) return <div>Data o jednotkách nedostupná.</div>;

      const missingUnitReqs = checkRequirements(unitStats.requirements || []);
      const isUnitLocked = missingUnitReqs.length > 0;

      const unitCost = unitStats.cost;
      const totalCost = {
          wood: unitCost.wood * trainAmount,
          clay: unitCost.clay * trainAmount,
          iron: unitCost.iron * trainAmount,
          crop: unitCost.crop * trainAmount
      };
      const canAffordTrain = 
          resources.wood >= totalCost.wood && 
          resources.clay >= totalCost.clay &&
          resources.iron >= totalCost.iron &&
          resources.crop >= totalCost.crop;

      return (
          <div className="bg-stone-900/50 p-4 rounded border border-stone-700 space-y-4">
              {/* INPUT SECTION */}
              <div>
                <h4 className="text-stone-300 font-bold mb-4 border-b border-stone-600 pb-2">Rekrutace jednotek</h4>
                
                <div className="flex flex-wrap gap-2 mb-4">
                    {availableUnits.map(u => {
                         const stats = gameConfig.unitStats[u];
                         // Simple Logic: Infantry = Barracks, Cavalry = Stable
                         const isCavalry = u === UnitType.CAVALRY || u === UnitType.WITCHER;
                         const buildingMatch = (building.type === BuildingID.STABLE && isCavalry) || (building.type === BuildingID.BARRACKS && !isCavalry);
                         
                         if (!buildingMatch) return null;

                         return (
                            <button 
                                key={u}
                                onClick={() => { setSelectedUnit(u); setTrainAmount(1); }}
                                className={`px-3 py-2 text-xs font-bold border rounded flex items-center gap-2 ${selectedUnit === u ? 'bg-yellow-700 border-yellow-500 text-white' : 'bg-stone-800 border-stone-600 text-stone-400'}`}
                            >
                                {stats.imageUrl && <img src={stats.imageUrl} alt={u} className="w-4 h-4 rounded-full" />}
                                {u}
                            </button>
                         );
                    })}
                </div>

                <div className="flex items-center gap-4 mb-4">
                    <div className="w-16 h-16 bg-stone-700 border border-stone-500 flex items-center justify-center text-3xl shrink-0 overflow-hidden relative">
                        {unitStats.imageUrl ? (
                            <img src={unitStats.imageUrl} alt={selectedUnit} className="w-full h-full object-cover" />
                        ) : (
                            <>
                                {selectedUnit === UnitType.LEGIONNAIRE && '🗡️'}
                                {selectedUnit === UnitType.PRAETORIAN && '🛡️'}
                                {selectedUnit === UnitType.CAVALRY && '🐎'}
                                {selectedUnit === UnitType.WITCHER && '🐺'}
                                {selectedUnit === 'Lukostřelec' && '🏹'}
                            </>
                        )}
                    </div>
                    <div className="text-sm text-stone-300 flex-1">
                        <div className="flex justify-between">
                            <span className="font-bold text-lg">{selectedUnit}</span>
                            <span className="text-stone-500">⏱️ {unitStats.trainTime}s</span>
                        </div>
                        <p className="text-xs">Útok: {unitStats.attack} | Obrana: {unitStats.defense} | Rychlost: {unitStats.speed} | Nosnost: {unitStats.carry}</p>
                        
                        {isUnitLocked && (
                            <div className="text-red-500 text-xs font-bold mt-1 bg-red-900/20 p-1 rounded">
                                🔒 Vyžaduje: {missingUnitReqs.join(', ')}
                            </div>
                        )}
                    </div>
                </div>

                {!isUnitLocked && (
                    <div className="grid grid-cols-4 gap-2 mb-4 text-sm font-mono bg-black/20 p-2 rounded">
                        <div className={resources.wood < totalCost.wood ? 'text-red-500' : 'text-stone-300'}>🌲 {unitCost.wood}</div>
                        <div className={resources.clay < totalCost.clay ? 'text-red-500' : 'text-stone-300'}>🧱 {unitCost.clay}</div>
                        <div className={resources.iron < totalCost.iron ? 'text-red-500' : 'text-stone-300'}>⛏️ {unitCost.iron}</div>
                        <div className={resources.crop < totalCost.crop ? 'text-red-500' : 'text-stone-300'}>🌾 {unitCost.crop}</div>
                    </div>
                )}

                <div className="flex gap-2 items-center">
                    <input 
                        type="number" 
                        min="1" 
                        max="100" 
                        value={trainAmount} 
                        onChange={(e) => setTrainAmount(parseInt(e.target.value) || 1)}
                        disabled={isUnitLocked}
                        className="w-20 p-2 bg-stone-950 border border-stone-600 text-white rounded font-bold text-center disabled:opacity-50"
                    />
                    <button 
                        onClick={handleTrain}
                        disabled={!canAffordTrain || training || isUnitLocked}
                        className={`flex-1 py-2 rounded font-bold ${(!canAffordTrain || isUnitLocked) ? 'bg-gray-700 text-gray-500' : 'bg-green-700 hover:bg-green-600 text-white'}`}
                    >
                        {training ? 'Zpracování...' : (isUnitLocked ? 'Nesplněné podmínky' : `Vytrénovat (${totalCost.crop} obilí)`)}
                    </button>
                </div>
              </div>

              {/* QUEUE SECTION */}
              <div className="border-t border-stone-600 pt-2">
                 <h4 className="text-xs uppercase text-stone-500 font-bold mb-2">Fronta výcviku</h4>
                 {(!queue || queue.length === 0) && <div className="text-stone-600 text-sm italic">Fronta je prázdná</div>}
                 
                 <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                     {queue?.map((item) => {
                         const remaining = Math.max(0, Math.floor((item.finishTime - now) / 1000));
                         return (
                             <div key={item.id} className="flex justify-between items-center bg-stone-800 p-2 rounded border border-stone-600">
                                 <span className="text-yellow-500 font-bold">{item.amount}x {item.unit}</span>
                                 <span className="text-stone-400 text-xs font-mono">⏱️ {remaining}s</span>
                             </div>
                         );
                     })}
                 </div>
              </div>
          </div>
      );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-800 border-2 border-yellow-600 rounded-lg shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="relative bg-gradient-to-r from-yellow-900 to-stone-900 p-4 border-b border-yellow-700 flex justify-between items-center shrink-0 overflow-hidden">
          {/* Header Background Image */}
          {currentBuildingStats?.imageUrl && (
             <div className="absolute inset-0 opacity-40">
                 <img src={currentBuildingStats.imageUrl} className="w-full h-full object-cover" alt="" />
                 <div className="absolute inset-0 bg-black/40"></div>
             </div>
          )}
          
          <h3 className="relative z-10 text-xl font-bold text-yellow-100 game-font">
            {isNewBuild ? 'Nová stavba' : getBuildingName(building.type)}
          </h3>
          <button onClick={onClose} className="relative z-10 text-yellow-500 hover:text-white font-bold">✕</button>
        </div>
        
        {/* Tabs for Barracks/Stable */}
        {canTrain && (
            <div className="flex bg-stone-900 border-b border-stone-700 shrink-0">
                <button onClick={() => setActiveTab('TRAIN')} className={`flex-1 py-3 font-bold text-sm ${activeTab === 'TRAIN' ? 'text-yellow-500 bg-stone-800 border-b-2 border-yellow-500' : 'text-stone-500 hover:bg-stone-800'}`}>
                    Výcvik
                </button>
                <button onClick={() => setActiveTab('UPGRADE')} className={`flex-1 py-3 font-bold text-sm ${activeTab === 'UPGRADE' ? 'text-yellow-500 bg-stone-800 border-b-2 border-yellow-500' : 'text-stone-500 hover:bg-stone-800'}`}>
                    Vylepšit budovu
                </button>
            </div>
        )}

        <div className="p-6 overflow-y-auto">
           {(canTrain && activeTab === 'TRAIN') ? renderTraining() : renderUpgrade()}
        </div>
      </div>
    </div>
  );
};

export default BuildingModal;