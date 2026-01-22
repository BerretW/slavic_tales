import React from 'react';
import { Building, BuildingID, GameConfig } from '../../types';

interface Props {
  buildings: Building[];
  onSlotClick: (building: Building) => void;
  gameConfig: GameConfig;
}

const TownView: React.FC<Props> = ({ buildings, onSlotClick, gameConfig }) => {
  const townBuildings = buildings.filter(b => 
    !([BuildingID.WOODCUTTER, BuildingID.CLAY_PIT, BuildingID.IRON_MINE, BuildingID.CROPLAND] as string[]).includes(b.type)
  );

  // Positions for town buildings (simulating spots inside the wall)
  const positions = [
    { t: 40, l: 50 }, // Main Building (Center-ish)
    { t: 20, l: 30 }, { t: 20, l: 70 },
    { t: 40, l: 20 }, { t: 40, l: 80 },
    { t: 60, l: 25 }, { t: 60, l: 75 },
    { t: 75, l: 40 }, { t: 75, l: 60 },
    { t: 50, l: 50 } // Extra
  ];

  return (
    <div className="relative w-full aspect-[4/3] max-w-[700px] mx-auto my-4 select-none">
       {/* Wall/Town Background Placeholder */}
       <div className="absolute inset-4 rounded-[30px] border-8 border-stone-400 bg-[#e3e3e3] shadow-2xl overflow-hidden">
            {/* Asset Prep: This div represents the town ground */}
            <div className="absolute inset-0 bg-[radial-gradient(circle,_#fff_20%,_#d1d5db_100%)]"></div>
            
            {/* River/Moat Decoration */}
            <div className="absolute bottom-0 left-0 w-full h-1/4 bg-blue-200/50 skew-y-3 blur-sm"></div>
       </div>

      {townBuildings.map((building, index) => {
        const pos = positions[index % positions.length];
        const isBarracks = building.type === BuildingID.BARRACKS && building.level > 0;
        const isStable = building.type === BuildingID.STABLE && building.level > 0;
        const buildingStats = gameConfig?.buildingData[building.type];
        
        return (
          <button
            key={building.id}
            onClick={() => onSlotClick(building)}
            style={{ top: `${pos.t}%`, left: `${pos.l}%` }}
            className={`
              game-slot absolute transform -translate-x-1/2 -translate-y-1/2
              w-16 h-16 md:w-20 md:h-20 lg:w-24 lg:h-24
              flex flex-col items-center justify-end
              transition-all
            `}
          >
            {/* Visual Representation of Building */}
            <div className={`
                w-full h-full relative rounded-lg border-2 shadow-md overflow-hidden
                ${building.type === BuildingID.EMPTY 
                    ? 'border-dashed border-stone-400 bg-stone-200/50 hover:bg-stone-300/50' 
                    : 'border-stone-600 bg-stone-100'}
                ${(isBarracks || isStable) ? 'border-red-600 ring-2 ring-red-400/50' : ''}
            `}>
                {building.type !== BuildingID.EMPTY && (
                    <>
                        {buildingStats?.imageUrl ? (
                           <img src={buildingStats.imageUrl} alt={buildingStats.name} className="w-full h-full object-cover" />
                        ) : (
                           <div className="absolute inset-0 flex items-center justify-center text-3xl">
                                {building.type === BuildingID.MAIN_BUILDING && '🏛️'}
                                {building.type === BuildingID.WAREHOUSE && '🪵'}
                                {building.type === BuildingID.GRANARY && '🍞'}
                                {building.type === BuildingID.BARRACKS && '⚔️'}
                                {building.type === BuildingID.WALL && '🧱'}
                                {building.type === BuildingID.STABLE && '🐎'}
                                {building.type === BuildingID.SMITHY && '⚒️'}
                                {building.type === BuildingID.ACADEMY && '📜'}
                           </div>
                        )}
                        <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-[10px] font-bold rounded px-1.5 border border-white z-10">
                            {building.level}
                        </div>
                    </>
                )}
                {building.type === BuildingID.EMPTY && (
                    <div className="absolute inset-0 flex items-center justify-center text-stone-400 font-bold text-xs opacity-50">
                        +
                    </div>
                )}
                
                {/* Training Indicator */}
                {(isBarracks || isStable) && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-red-700 text-white text-[8px] font-bold px-1.5 rounded-full border border-red-900 shadow animate-pulse z-20">
                        TRÉNOVAT
                    </div>
                )}
            </div>

            {/* Label below building */}
            {building.type !== BuildingID.EMPTY && (
                <div className="absolute -bottom-5 bg-black/60 text-white text-[9px] px-2 rounded-full whitespace-nowrap z-20">
                     {buildingStats?.name || building.type}
                </div>
            )}
            
            {building.isUnderConstruction && (
                 <div className="absolute inset-0 bg-yellow-400/30 flex items-center justify-center rounded-lg backdrop-blur-[1px] border border-yellow-500 z-30">
                    <span className="text-xs font-bold">🔨</span>
                 </div>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default TownView;