import React from 'react';
import { Resources, Hero } from '../../types';

interface Props {
  resources: Resources;
  capacity: { warehouse: number; granary: number };
  production: Resources;
  hero?: Hero | null;
}

const ResourceHeader: React.FC<Props> = ({ resources, capacity, production, hero }) => {
  const renderRes = (label: string, value: number, max: number, prod: number, colorClass: string, iconSymbol: string) => {
    const percentage = Math.min((value / max) * 100, 100);
    
    return (
      <div className="flex items-center gap-2 px-3 py-1 min-w-[120px]">
        {/* Circle Icon Placeholder */}
        <div className={`w-8 h-8 rounded-full border-2 border-[#bda885] flex items-center justify-center text-white shadow-md ${colorClass} z-10 relative`}>
          <span className="text-sm drop-shadow-md">{iconSymbol}</span>
        </div>
        
        <div className="flex flex-col flex-1">
            <div className="flex gap-2 text-sm font-bold text-[#5c4d3c] leading-tight shadow-white drop-shadow-sm">
                <span>{Math.floor(value)}</span>
                <span className="text-xs text-[#8c7b60]">/{max}</span>
            </div>
            
            {/* Thin Bar */}
            <div className="w-24 h-1.5 bg-[#dcdcdc] rounded-full border border-[#bda885] overflow-hidden mt-0.5">
                <div 
                    className={`h-full ${colorClass}`} 
                    style={{ width: `${percentage}%` }}
                ></div>
            </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full bg-[#f3f0e6] border-b-4 border-[#d4c5a7] shadow-lg sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex flex-wrap justify-center md:justify-between items-center px-4 py-2">
          
        {/* Avatar / Profile Placeholder */}
        <div className="hidden md:flex items-center gap-2 border-r border-[#d4c5a7] pr-4 mr-4">
             <div className="w-12 h-12 rounded-full bg-stone-300 border-2 border-[#bda885] overflow-hidden">
                {hero?.imageUrl ? (
                    <img src={hero.imageUrl} alt="Hero" className="w-full h-full object-cover" />
                ) : (
                    <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" alt="Hero" className="w-full h-full object-cover" />
                )}
             </div>
        </div>

        {/* Resources */}
        <div className="flex flex-wrap justify-center bg-[#e6dec8]/50 rounded-full px-4 py-1 border border-[#fff]/50 shadow-inner">
            {renderRes('Dřevo', resources.wood, capacity.warehouse, production.wood, 'bg-amber-700', '🌲')}
            {renderRes('Hlína', resources.clay, capacity.warehouse, production.clay, 'bg-orange-700', '🧱')}
            {renderRes('Železo', resources.iron, capacity.warehouse, production.iron, 'bg-slate-500', '⛏️')}
            {renderRes('Obilí', resources.crop, capacity.granary, production.crop, 'bg-yellow-500', '🌾')}
        </div>

        {/* Gold Placeholder */}
        <div className="hidden md:flex items-center gap-2 border-l border-[#d4c5a7] pl-4 ml-4">
            <div className="w-8 h-8 rounded-full bg-yellow-400 border-2 border-yellow-600 flex items-center justify-center text-yellow-900 font-bold shadow-sm">
                T
            </div>
            <span className="font-bold text-[#5c4d3c]">29</span>
        </div>
      </div>
    </div>
  );
};

export default ResourceHeader;