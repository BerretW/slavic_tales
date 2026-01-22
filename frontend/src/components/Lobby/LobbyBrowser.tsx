import React, { useState, useEffect } from 'react';
import { Lobby, LobbyConfig } from '../../types';
import { getLobbies, createLobby, joinLobby } from '../../services/api';

interface Props {
    onJoin: (lobby: Lobby) => void;
}

const LobbyBrowser: React.FC<Props> = ({ onJoin }) => {
    const [lobbies, setLobbies] = useState<Lobby[]>([]);
    const [showCreate, setShowCreate] = useState(false);
    const [loading, setLoading] = useState(false);

    // Create Form State
    const [newName, setNewName] = useState('');
    const [newPrivate, setNewPrivate] = useState(false);
    const [newPass, setNewPass] = useState('');
    const [newConfig, setNewConfig] = useState<LobbyConfig>({ speed: 1, resourceRate: 1, mapDensity: 'NORMAL' });

    // Join Private
    const [joinPass, setJoinPass] = useState('');
    const [selectedLobbyId, setSelectedLobbyId] = useState<string | null>(null);

    useEffect(() => {
        loadLobbies();
    }, []);

    const loadLobbies = async () => {
        setLoading(true);
        const list = await getLobbies();
        setLobbies(list);
        setLoading(false);
    };

    const handleCreate = async () => {
        if (!newName) return;
        const lobby = await createLobby(newName, newPrivate, newPass, newConfig);
        onJoin(lobby);
    };

    const handleJoin = async (lobby: Lobby) => {
        if (lobby.isPrivate) {
            setSelectedLobbyId(lobby.id);
            return;
        }
        const res = await joinLobby(lobby.id);
        if(res.success && res.lobby) onJoin(res.lobby);
    };

    const submitPrivateJoin = async () => {
        if(!selectedLobbyId) return;
        const res = await joinLobby(selectedLobbyId, joinPass);
        if(res.success && res.lobby) {
            onJoin(res.lobby);
        } else {
            alert(res.message || 'Chyba');
        }
    };

    return (
        <div className="min-h-screen bg-[#1a1a1a] p-4 text-[#e2e2e2] font-sans">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="flex justify-between items-end border-b border-[#5c4d3c] pb-4">
                    <div>
                        <h1 className="text-3xl game-font text-[#d4c5a7]">Výběr Světa</h1>
                        <p className="text-gray-400 text-sm">Připoj se k ostatním vládcům nebo vytvoř novou říši.</p>
                    </div>
                    <button onClick={() => setShowCreate(true)} className="btn-primary px-6 py-2 rounded font-bold">
                        + Založit Nový Svět
                    </button>
                </div>

                {loading ? <div className="text-center p-10">Načítání světů...</div> : (
                    <div className="grid gap-4">
                        {lobbies.map(l => (
                            <div key={l.id} className="parchment-box flex justify-between items-center p-4 hover:brightness-105 transition-all">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-lg text-[#3e2723]">{l.name}</h3>
                                        {l.isPrivate && <span className="text-xs bg-red-800 text-white px-1 rounded">🔒 Soukromé</span>}
                                        <span className="text-xs bg-blue-800 text-white px-1 rounded">{l.config.speed}x Rychlost</span>
                                    </div>
                                    <div className="text-sm text-gray-600 mt-1">
                                        Host: {l.host} | Stáří: {l.age} | Hráči: {l.playersCount}/{l.maxPlayers}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        Vesnice: {l.totalVillages} | Armády: {l.totalUnits}
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleJoin(l)}
                                    className="bg-[#5c4d3c] text-[#f3f0e6] px-4 py-2 rounded font-bold hover:bg-[#3e2723]"
                                >
                                    Připojit
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
                    <div className="parchment-box w-full max-w-lg">
                        <div className="parchment-header">
                            <span>Zakládání nového světa</span>
                            <button onClick={() => setShowCreate(false)}>✕</button>
                        </div>
                        <div className="parchment-content space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1">Název Světa</label>
                                <input className="w-full p-2 border border-gray-400" value={newName} onChange={e=>setNewName(e.target.value)} />
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-1">Rychlost Hry</label>
                                    <select 
                                        className="w-full p-2 border border-gray-400"
                                        value={newConfig.speed}
                                        onChange={e => setNewConfig({...newConfig, speed: Number(e.target.value)})}
                                    >
                                        <option value={1}>1x (Normal)</option>
                                        <option value={2}>2x (Rychlé)</option>
                                        <option value={5}>5x (Blitz)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-1">Bohatství Surovin</label>
                                    <select 
                                        className="w-full p-2 border border-gray-400"
                                        value={newConfig.resourceRate}
                                        onChange={e => setNewConfig({...newConfig, resourceRate: Number(e.target.value)})}
                                    >
                                        <option value={1}>Normální</option>
                                        <option value={2}>Bohaté (+100%)</option>
                                        <option value={0.5}>Chudé (-50%)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="border-t border-gray-400 pt-2">
                                <label className="flex items-center gap-2">
                                    <input type="checkbox" checked={newPrivate} onChange={e=>setNewPrivate(e.target.checked)} />
                                    <span className="font-bold text-sm">Soukromé Lobby (Heslo)</span>
                                </label>
                                {newPrivate && (
                                    <input 
                                        className="w-full p-2 border border-gray-400 mt-2" 
                                        placeholder="Heslo..."
                                        value={newPass} 
                                        onChange={e=>setNewPass(e.target.value)} 
                                    />
                                )}
                            </div>

                            <button onClick={handleCreate} className="w-full btn-primary py-2 mt-4 font-bold rounded">
                                VYTVOŘIT SVĚT
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Password Modal */}
            {selectedLobbyId && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
                    <div className="parchment-box w-full max-w-sm p-4">
                        <h3 className="font-bold mb-2">Zadej heslo lobby</h3>
                        <input className="w-full p-2 border border-gray-400 mb-2" type="password" value={joinPass} onChange={e=>setJoinPass(e.target.value)} />
                        <div className="flex gap-2">
                            <button onClick={submitPrivateJoin} className="flex-1 btn-primary py-1">Vstoupit</button>
                            <button onClick={() => setSelectedLobbyId(null)} className="flex-1 bg-gray-500 text-white py-1">Zrušit</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LobbyBrowser;