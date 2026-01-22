import React, { useState, useEffect } from 'react';
import { scoutLocation } from '../../services/geminiService';
import { fetchMapData, attackVillage } from '../../services/api';
import { MapTile, UnitType, Resources, GameConfig } from '../../types';

interface Props {
    troops: Record<UnitType, number>;
    gameConfig: GameConfig;
    onAction: (newTroops: Record<UnitType, number>, newRes: Resources) => void;
}

const MapView: React.FC<Props> = ({ troops, gameConfig, onAction }) => {
  const [tiles, setTiles] = useState<MapTile[]>([]);
  const [selectedTile, setSelectedTile] = useState<MapTile | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [scouting, setScouting] = useState(false);
  const [showAttackModal, setShowAttackModal] = useState(false);
  
  // Attack Formation State
  const [attackSquad, setAttackSquad] = useState<Record<UnitType, number>>({
      [UnitType.LEGIONNAIRE]: 0,
      [UnitType.PRAETORIAN]: 0,
      [UnitType.CAVALRY]: 0,
      [UnitType.WITCHER]: 0
  });

  useEffect(() => {
    const loadMap = async () => {
        setLoading(true);
        try {
            const data = await fetchMapData(0, 0, 3);
            setTiles(data);
        } catch (e) {
            console.error("Map load error", e);
        } finally {
            setLoading(false);
        }
    };
    loadMap();
  }, []);

  const handleScout = async () => {
    if (!selectedTile) return;
    setScouting(true);
    setReport(null);
    let context = selectedTile.terrain;
    if (selectedTile.type === 'ENEMY_VILLAGE') context += ` - Nepřátelská vesnice hráče ${selectedTile.details?.player}.`;
    if (selectedTile.monsters) context += ` - Místo zamořené monstry (${selectedTile.monsters[0].type}).`;
    
    const result = await scoutLocation(selectedTile.x, selectedTile.y, context);
    setReport(result);
    setScouting(false);
  };

  const handleSquadChange = (unit: UnitType, value: number) => {
      const max = troops[unit];
      const safeValue = Math.max(0, Math.min(value, max));
      setAttackSquad(prev => ({ ...prev, [unit]: safeValue }));
  };

  const handleMaxSquad = () => {
      setAttackSquad({ ...troops });
  };

  const calculateAttackPower = () => {
      let total = 0;
      Object.entries(attackSquad).forEach(([u, count]) => {
          total += count * gameConfig.unitStats[u as UnitType].attack;
      });
      return total;
  };

  const handleAttack = async () => {
      if (!selectedTile) return;
      
      // Validation: Must send at least 1 unit
      const totalUnits = Object.values(attackSquad).reduce((a, b) => a + b, 0);
      if (totalUnits === 0) {
          alert("Musíš poslat alespoň jednoho vojáka!");
          return;
      }

      const result = await attackVillage(selectedTile, attackSquad);
      if (result && result.success) {
          onAction(result.troops, result.resources); 
          alert("Vojsko odesláno! Zkontroluj hlášení.");
          setShowAttackModal(false);
          setSelectedTile(null);
          // Reset squad
          setAttackSquad({
            [UnitType.LEGIONNAIRE]: 0,
            [UnitType.PRAETORIAN]: 0,
            [UnitType.CAVALRY]: 0,
            [UnitType.WITCHER]: 0
          });
      }
  };

  // Advanced Visual Styles for Map Tiles
  const getTileStyle = (tile: MapTile) => {
      const isSelected = selectedTile?.x === tile.x && selectedTile?.y === tile.y;
      
      let baseStyle = "border-b-4 border-r-4 border-black/30"; // Pseudo-3D effect
      let bg = '';

      if (tile.type === 'MY_VILLAGE') {
          bg = 'bg-gradient-to-br from-yellow-600 to-yellow-800 border-yellow-900';
      } else if (tile.type === 'ENEMY_VILLAGE') {
          bg = 'bg-gradient-to-br from-red-800 to-red-950 border-red-950';
      } else if (tile.type === 'EXPANSION_SLOT') {
          bg = 'bg-gradient-to-br from-purple-800 to-indigo-950 border-indigo-950';
      } else {
          switch(tile.terrain) {
              case 'Temný hvozd': 
                bg = 'bg-gradient-to-br from-[#1a2e12] to-[#0d1f08]'; 
                break;
              case 'Skalisté hory': 
                bg = 'bg-gradient-to-br from-[#4a5568] to-[#2d3748]'; 
                break;
              case 'Bažiny': 
                bg = 'bg-gradient-to-br from-[#384626] to-[#242e16]'; 
                break;
              default: // Plains
                bg = 'bg-gradient-to-br from-[#5c4d3c] to-[#463a2c]'; 
                break; 
          }
      }

      if (isSelected) {
          baseStyle = "border-2 border-white/80 shadow-[0_0_15px_rgba(255,255,255,0.5)] z-20 scale-110";
      }

      return `${bg} ${baseStyle}`;
  };

  return (
    <div className="p-4 flex flex-col items-center min-h-[500px]">
      
      {/* Map Container */}
      <div className="parchment-box p-1 mb-4 bg-[#1a1a1a] shadow-2xl relative">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] opacity-50 pointer-events-none"></div>
          
          <h2 className="text-xl game-font text-[#d4c5a7] py-2 text-center border-b border-[#5c4d3c] mb-2 bg-[#1a1a1a]/80 relative z-10">
              Světová Mapa (Oblast 0|0)
          </h2>
          
          <div className="grid grid-cols-7 gap-1.5 p-3 bg-[#0f0f0f] rounded border border-[#5c4d3c] relative z-10 shadow-inner">
            {tiles.map((tile) => (
                <div
                    key={`${tile.x},${tile.y}`}
                    onClick={() => setSelectedTile(tile)}
                    className={`
                        w-10 h-10 md:w-14 md:h-14 lg:w-16 lg:h-16 
                        flex items-center justify-center cursor-pointer 
                        rounded-sm transition-all duration-200
                        ${tile.imageUrl ? '' : getTileStyle(tile)}
                        relative overflow-hidden group
                        ${selectedTile?.x === tile.x && selectedTile?.y === tile.y ? 'border-2 border-white/80 z-20 scale-110 shadow-[0_0_15px_rgba(255,255,255,0.5)]' : ''}
                    `}
                    title={`[${tile.x}|${tile.y}] ${tile.terrain}`}
                >
                    {tile.imageUrl ? (
                        <img src={tile.imageUrl} alt={tile.terrain} className="w-full h-full object-cover" />
                    ) : (
                        <>
                            {/* Icons */}
                            {tile.type === 'MY_VILLAGE' && <span className="text-xl md:text-2xl drop-shadow-md filter sepia-[.5]">🏰</span>}
                            {tile.type === 'ENEMY_VILLAGE' && <span className="text-xl md:text-2xl drop-shadow-md grayscale-[0.3]">🛖</span>}
                            {tile.type === 'EXPANSION_SLOT' && !tile.monsters && <span className="text-xl md:text-2xl drop-shadow-md">✨</span>}
                        </>
                    )}
                    
                    {/* Monster Indicator */}
                    {tile.monsters && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-transparent transition-colors z-10">
                            {tile.monsters[0].imageUrl ? (
                                <img src={tile.monsters[0].imageUrl} className="w-8 h-8 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] animate-pulse" alt="Monster" />
                            ) : (
                                <span className="text-lg md:text-xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] animate-pulse">👹</span>
                            )}
                        </div>
                    )}

                    {/* Bonus Badge */}
                    {tile.bonus && (
                        <span className="absolute -bottom-1 -right-1 text-[9px] bg-[#d4c5a7] text-[#3e2723] px-1 rounded-tl shadow border border-[#5c4d3c] font-bold z-10">
                            {tile.bonus.resource === 'wood' && '🌲'}
                            {tile.bonus.resource === 'clay' && '🧱'}
                            {tile.bonus.resource === 'iron' && '⛏️'}
                            {tile.bonus.resource === 'crop' && '🌾'}
                        </span>
                    )}

                    {/* Coordinates on Hover */}
                    <span className="absolute top-0 left-0 text-[8px] text-white/70 bg-black/50 px-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                        {tile.x}|{tile.y}
                    </span>
                </div>
            ))}
          </div>
          
          <div className="flex justify-between px-4 py-2 text-[10px] text-[#8c7b60] uppercase tracking-widest relative z-10">
              <span>Sever ▲</span>
              <span>Východ ►</span>
          </div>
      </div>

      {/* Detail / Action Panel */}
      <div className="w-full max-w-md parchment-box animate-in slide-in-from-bottom-4 duration-300">
        {selectedTile ? (
          <div>
            <div className="parchment-header flex justify-between items-center bg-gradient-to-r from-[#3e2723] to-[#2c1b18]">
                <span className="text-[#e6dec8]">[{selectedTile.x}|{selectedTile.y}] {selectedTile.terrain}</span>
                {selectedTile.monsters && <span className="text-red-400 font-bold text-xs animate-pulse">⚠ NEBEZPEČÍ</span>}
            </div>
            
            <div className="parchment-content bg-[#e6dec8]">
                {/* Tile Image Header in Modal */}
                {selectedTile.imageUrl && (
                    <div className="w-full h-24 mb-3 border border-[#bda885] overflow-hidden rounded relative">
                        <img src={selectedTile.imageUrl} className="w-full h-full object-cover" alt="Terrain" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
                    </div>
                )}

                {selectedTile.type === 'MY_VILLAGE' && <p className="text-yellow-900 font-bold border-b border-[#bda885] pb-2 mb-2">Tvá Država</p>}
                
                {selectedTile.details && (
                    <div className="mb-3">
                        <p className="font-bold text-lg text-[#3e2723] font-serif">{selectedTile.details.name}</p>
                        {selectedTile.type === 'ENEMY_VILLAGE' && <p className="text-sm">Vládce: <strong className="text-[#7f1d1d]">{selectedTile.details.player}</strong></p>}
                    </div>
                )}

                {selectedTile.bonus && (
                    <div className="bg-[#dcfce7] border border-green-600 p-2 rounded mb-2 text-xs shadow-sm">
                        <strong className="text-green-900 block mb-1">Strategický bod</strong> 
                        Bohaté naleziště {selectedTile.bonus.resource} (+{(selectedTile.bonus.amount * 100).toFixed(0)}% produkce)
                    </div>
                )}

                {selectedTile.monsters && (
                    <div className="bg-[#fee2e2] border border-red-600 p-2 rounded mb-2 text-xs text-red-900 shadow-sm flex items-center gap-2">
                         {selectedTile.monsters[0].imageUrl ? (
                             <img src={selectedTile.monsters[0].imageUrl} className="w-10 h-10 object-contain" alt="Monster" />
                         ) : (
                             <span className="text-xl">🐺</span>
                         )}
                        <div>
                            <strong>Monstra:</strong> {selectedTile.monsters[0].count}x {selectedTile.monsters[0].type}
                            <div className="text-[9px] opacity-75">Vysoké riziko úmrtí</div>
                        </div>
                    </div>
                )}
                
                {/* Action Buttons */}
                <div className="mt-4 flex gap-2 border-t border-[#bda885] pt-3">
                    {selectedTile.type !== 'MY_VILLAGE' && (
                        <>
                            <button onClick={handleScout} disabled={scouting} className="flex-1 bg-blue-900 hover:bg-blue-800 text-white font-bold py-2 px-2 rounded disabled:opacity-50 text-xs border border-blue-950 shadow">
                                {scouting ? 'Zvědové na cestě...' : '👁️ Vyslat zvědy'}
                            </button>
                            <button onClick={() => setShowAttackModal(true)} className="flex-1 btn-primary py-2 px-2 rounded text-xs shadow">
                                ⚔️ {selectedTile.type === 'EXPANSION_SLOT' ? 'Vyčistit & Obsadit' : 'Drancovat'}
                            </button>
                        </>
                    )}
                </div>

                {/* Attack Formation Builder */}
                {showAttackModal && (
                    <div className="mt-4 border-2 border-[#7f1d1d] bg-[#fff5f5] p-3 rounded shadow-inner">
                        <h4 className="font-bold text-[#7f1d1d] mb-3 text-center uppercase text-sm border-b border-red-200 pb-1">Sestavení útočné formace</h4>
                        
                        <div className="space-y-3 mb-4">
                             {Object.entries(troops).map(([unit, count]) => {
                                 if (count === 0) return null;
                                 const u = unit as UnitType;
                                 const stats = gameConfig.unitStats[u];
                                 return (
                                     <div key={u} className="flex items-center justify-between text-sm">
                                         <div className="flex items-center gap-2">
                                             {stats.imageUrl && <img src={stats.imageUrl} className="w-6 h-6 rounded-full border border-gray-400" />}
                                             <div className="flex flex-col">
                                                 <span className="font-bold text-[#3e2723]">{u}</span>
                                                 <span className="text-[10px] text-gray-500">Dostupných: {count}</span>
                                             </div>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <input 
                                                type="range" min="0" max={count} 
                                                value={attackSquad[u]} 
                                                onChange={(e) => handleSquadChange(u, parseInt(e.target.value))}
                                                className="w-24 accent-[#7f1d1d]"
                                             />
                                             <input 
                                                type="number" min="0" max={count} 
                                                value={attackSquad[u]} 
                                                onChange={(e) => handleSquadChange(u, parseInt(e.target.value))}
                                                className="w-12 p-1 border border-gray-400 rounded text-center font-bold bg-white"
                                             />
                                         </div>
                                     </div>
                                 )
                             })}
                             {Object.values(troops).every(c => c === 0) && <div className="text-center text-red-600 text-xs italic">Nemáš žádné jednotky k dispozici!</div>}
                        </div>
                        
                        <div className="flex justify-between items-center text-xs text-gray-600 mb-3 bg-white/50 p-2 rounded">
                            <button onClick={handleMaxSquad} className="text-blue-800 hover:underline font-bold">Vybrat vše</button>
                            <span>Síla útoku: <strong className="text-red-700 text-sm">{calculateAttackPower()}</strong></span>
                        </div>

                        <div className="flex gap-2">
                            <button onClick={handleAttack} className="flex-1 btn-primary py-2 rounded font-bold text-sm shadow-lg">
                                ☠️ POVEL K ÚTOKU
                            </button>
                            <button onClick={() => setShowAttackModal(false)} className="px-3 bg-gray-500 hover:bg-gray-600 text-white rounded font-bold">
                                Zrušit
                            </button>
                        </div>
                    </div>
                )}

                {report && (
                    <div className="mt-4 bg-[#fffef0] p-3 rounded border border-[#bda885] text-sm italic shadow-inner text-[#3e2723]">
                        <div className="font-bold text-xs text-[#8c7b60] mb-1 uppercase">Hlášení zvěda:</div>
                        "{report}"
                    </div>
                )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-gray-500 italic flex flex-col items-center">
              <span className="text-4xl opacity-20 mb-2">🗺️</span>
              <p>Klikni na pole na mapě pro zobrazení detailů a interakci.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MapView;