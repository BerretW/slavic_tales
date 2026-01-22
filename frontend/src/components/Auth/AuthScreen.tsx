import React, { useState } from 'react';
import { login, register } from '../../services/api';

interface Props {
    onLogin: (user: any) => void;
}

const AuthScreen: React.FC<Props> = ({ onLogin }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if(!username || !password) return;
        
        setIsLoading(true);
        setError(null);
        
        try {
            let user;
            if (isRegister) {
                user = await register(username, password);
            } else {
                user = await login(username, password);
            }
            
            if (user) {
                onLogin(user);
            } else {
                setError("Chyba přihlášení. Zkontroluj údaje.");
            }
        } catch (err) {
            setError("Došlo k chybě při komunikaci se serverem.");
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-black/80">
            <div className="parchment-box w-full max-w-md p-8 text-center shadow-2xl">
                <h1 className="text-4xl game-font mb-2 text-[#3e2723]">Slovanská Válka</h1>
                <h2 className="text-xl game-font mb-8 text-[#7f1d1d] font-bold">Ozvěny</h2>
                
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
                    <div>
                        <label className="block text-left text-xs font-bold mb-1 uppercase text-[#5c4d3c]">Tajné heslo</label>
                        <input 
                            type="password" 
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full p-3 bg-[#f3f0e6] border border-[#bda885] text-[#3e2723] font-bold outline-none focus:border-[#7f1d1d]"
                            placeholder="******"
                        />
                    </div>

                    {error && <div className="text-red-600 text-sm font-bold">{error}</div>}

                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full btn-primary py-3 text-lg font-bold rounded shadow-lg disabled:opacity-50"
                    >
                        {isLoading ? 'Zpracování...' : (isRegister ? 'Založit novou říši' : 'Vstoupit do hry')}
                    </button>
                </form>
                
                <div className="mt-4">
                    <button 
                        onClick={() => { setIsRegister(!isRegister); setError(null); }}
                        className="text-sm text-[#7f1d1d] underline hover:text-red-800 font-bold"
                    >
                        {isRegister ? 'Již máš účet? Přihlas se.' : 'Nový vládce? Zaregistruj se.'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AuthScreen;