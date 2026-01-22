import React from 'react';
import { Building, BuildingID, GameConfig } from '../../types';

interface Props {
  buildings: Building[];
  onSlotClick: (building: Building) => void;
  gameConfig: GameConfig;
}

const FieldsView: React.FC<Props> = ({ buildings, onSlotClick, gameConfig }) => {
  const fields = buildings.filter(b => 
    ([BuildingID.WOODCUTTER, BuildingID.CLAY_PIT, BuildingID.IRON_MINE, BuildingID.CROPLAND] as string[]).includes(b.type)
  );

  // Define relative positions (%) for 18 fields
  const positions = [
    { t: 15, l: 40 }, { t: 15, l: 60 }, // Top ring
    { t: 30, l: 25 }, { t: 30, l: 75 },
    { t: 50, l: 15 }, { t: 50, l: 85 }, // Wide sides
    { t: 70, l: 25 }, { t: 70, l: 75 },
    { t: 85, l: 40 }, { t: 85, l: 60 }, // Bottom ring
    { t: 28, l: 50 }, 
    { t: 38, l: 35 }, { t: 38, l: 65 },
    { t: 62, l: 35 }, { t: 62, l: 65 },
    { t: 72, l: 50 },
    { t: 50, l: 5 }, { t: 50, l: 95 }
  ];

  const getFieldColor = (type: string) => {
    switch (type) {
      case BuildingID.WOODCUTTER: return 'bg-[#2d4a22] border-[#1a2e12]'; // Dark Forest Green
      case BuildingID.CLAY_PIT: return 'bg-[#8c4b28] border-[#592e16]'; // Brick Red
      case BuildingID.IRON_MINE: return 'bg-[#5c6b73] border-[#384146]'; // Iron Grey
      case BuildingID.CROPLAND: return 'bg-[#dcb13c] border-[#b08d2f]'; // Wheat Gold
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="relative w-full aspect-[4/3] md:aspect-square max-w-[700px] mx-auto my-4 select-none">
      
      {/* Background Graphic Placeholder (Snowy Map) */}
      <div className="absolute inset-0 rounded-full border-4 border-[#fff]/30 bg-white/20 backdrop-blur-sm shadow-xl overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,_transparent_40%,_#bfdbfe_100%)] opacity-60"></div>
      </div>

      {fields.map((field, index) => {
        const pos = positions[index % positions.length];
        const stats = gameConfig?.buildingData[field.type];
        
        return (
            <button
                key={field.id}
                onClick={() => onSlotClick(field)}
                style={{ top: `${pos.t}%`, left: `${pos.l}%` }}
                className={`
                    game-slot absolute transform -translate-x-1/2 -translate-y-1/2
                    w-12 h-12 md:w-16 md:h-16 lg:w-20 lg:h-20
                    rounded-full border-4 shadow-lg flex flex-col items-center justify-center
                    ${stats?.imageUrl ? 'border-stone-500 bg-black' : getFieldColor(field.type)}
                    text-white overflow-hidden
                    ${field.isUnderConstruction ? 'opacity-70 animate-pulse' : ''}
                `}
            >
                {stats?.imageUrl ? (
                     <img src={stats.imageUrl} alt={stats.name} className="w-full h-full object-cover" />
                ) : (
                    <>
                        <div className="absolute inset-1 rounded-full border border-white/20 bg-gradient-to-br from-white/20 to-black/10"></div>
                        <div className="text-lg md:text-2xl drop-shadow-md z-10">
                            {field.type === BuildingID.WOODCUTTER && '🌲'}
                            {field.type === BuildingID.CLAY_PIT && '🧱'}
                            {field.type === BuildingID.IRON_MINE && '⛏️'}
                            {field.type === BuildingID.CROPLAND && '🌾'}
                        </div>
                    </>
                )}
                
                {/* Level Badge */}
                <div className="absolute -top-1 -right-1 bg-[#1a1a1a] text-[#f3f0e6] text-[10px] md:text-xs font-bold rounded-full w-5 h-5 md:w-6 md:h-6 flex items-center justify-center border border-[#bda885] z-10">
                    {field.level}
                </div>

                {field.isUnderConstruction && (
                    <div className="absolute -bottom-2 bg-yellow-500 text-black text-[9px] px-1 rounded border border-black z-20">
                       ⏱️
                    </div>
                )}
            </button>
        );
      })}

      {/* Center Village Link */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-0">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-[#bda885] bg-white/40 shadow-inner flex items-center justify-center">
             <span className="text-xs font-bold text-[#333] bg-white/80 px-2 rounded">Vesnice</span>
          </div>
      </div>
    </div>
  );
};

export default FieldsView;