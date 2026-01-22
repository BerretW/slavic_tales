import React from 'react';
import { CombatReport } from '../../types';

interface Props {
    reports: CombatReport[];
}

const ReportsView: React.FC<Props> = ({ reports }) => {
    return (
        <div className="w-full max-w-4xl mx-auto my-4 space-y-4">
            <h2 className="text-2xl game-font text-center text-[#5c4d3c] mb-6">Hlášení a Zprávy</h2>
            
            {reports.length === 0 ? (
                <div className="parchment-box p-8 text-center text-gray-500 italic">Žádná hlášení.</div>
            ) : (
                reports.map(report => (
                    <div key={report.id} className="parchment-box">
                        <div className={`parchment-header flex justify-between items-center ${report.type === 'ATTACK' && !report.title.includes('Vítězství') ? 'bg-red-200 text-red-900' : ''} ${report.type === 'ADVENTURE' ? 'bg-blue-100 text-blue-900' : ''}`}>
                             <span className="flex items-center gap-2">
                                {report.type === 'ATTACK' && '⚔️'}
                                {report.type === 'ADVENTURE' && '🗺️'}
                                {report.type === 'DEFENSE' && '🛡️'}
                                {report.title}
                             </span>
                             <span className="text-xs font-normal opacity-70">
                                 {new Date(report.timestamp).toLocaleString()}
                             </span>
                        </div>
                        <div className="parchment-content">
                            <p className="mb-2 italic">{report.content}</p>
                            
                            {/* Loot Section */}
                            {report.loot && (
                                <div className="flex gap-4 text-xs font-bold border-t border-[#bda885] pt-2 mt-2">
                                    <span className="text-amber-700">🌲 {report.loot.wood}</span>
                                    <span className="text-orange-700">🧱 {report.loot.clay}</span>
                                    <span className="text-slate-600">⛏️ {report.loot.iron}</span>
                                    <span className="text-yellow-600">🌾 {report.loot.crop}</span>
                                    {report.xpGain && <span className="text-blue-600 ml-auto">⭐ +{report.xpGain} XP</span>}
                                </div>
                            )}

                            {/* Losses Section */}
                            {report.losses && (
                                <div className="mt-2 bg-black/5 p-2 rounded text-xs">
                                    <h5 className="font-bold mb-1 text-red-800">Ztráty:</h5>
                                    <div className="flex gap-3">
                                        {Object.entries(report.losses).map(([unit, amount]) => (
                                            amount > 0 && <span key={unit} className="text-red-600">-{amount} {unit}</span>
                                        ))}
                                        {Object.values(report.losses).every(a => a === 0) && <span className="text-green-700">Žádné ztráty</span>}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))
            )}
        </div>
    );
};

export default ReportsView;