import React, { useState } from 'react';
import { login } from '../../services/api';

interface Props {
    onLogin: (user: any) => void;
}

const AuthScreen: React.FC<Props> = ({ onLogin }) => {
    const [username, setUsername] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if(!username) return;
        setIsLoading(true);
        const user = await login(username);
        setIsLoading(false);
        onLogin(user);
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-black/80">
            <div className="parchment-box w-full max-w-md p-8 text-center shadow-2xl">
                <h1 className="text-4xl game-font mb-2 text-[#3e2723]">Slovanská Válka</h1>
                <h2 className="text-xl game-font mb-8 text-[#7f1d1d] font-bold">Ozvěny</h2>
                
                <div className="mb-6">
                    <p className="text-sm italic mb-4">"Svět se mění, slunce zapadá a monstra vylézají ze stínů. Kdo ochrání tvou vesnici?"</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-left text-xs font-bold mb-1 uppercase text-[#5c4d3c]">Jméno Vládce</label>
                        <input 
                            type="text" 
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full p-3 bg-[#f3f0e6] border border-[#bda885] text-[#3e2723] font-bold outline-none focus:border-[#7f1d1d]"
                            placeholder="Zadej své jméno..."
                        />
                    </div>
                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full btn-primary py-3 text-lg font-bold rounded shadow-lg disabled:opacity-50"
                    >
                        {isLoading ? 'Vstupuji do světa...' : 'Vstoupit do hry'}
                    </button>
                </form>
                
                <div className="mt-8 text-xs text-gray-500">
                    <p>Verze 0.9.1 (Beta)</p>
                </div>
            </div>
        </div>
    );
};

export default AuthScreen;