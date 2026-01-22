import { 
  BuildingType, MapTile, Resources, UnitType, 
  TrainingQueueItem, Adventure, CombatReport, 
  User, Lobby, LobbyConfig, GameConfig, 
  GameState, BuildingID 
} from "../types";

// Konstanty (musí odpovídat backendu pro optimistické UI update, pokud jsou potřeba)
// Ale primárně nyní spoléháme na data ze serveru.

const API_BASE = '/api'; // Nginx proxy to pošle na backend:8000

// Helper pro auth hlavičky nebo ID uživatele
const getUserId = () => localStorage.getItem("slavic_user_id");

// --- API IMPLEMENTACE ---

export const fetchGameConfig = async (): Promise<GameConfig> => {
    // V reálu by backend měl vrátit plný config.
    // Pro zachování kompatibility s existujícím UI kódem, pokud backend vrátí prázdné objekty,
    // musíme zde definovat fallbacky nebo zajistit, aby backend main.py vracel DATA.
    // Pro tento příklad předpokládáme, že backend vrací data, nebo si je frontend 'cachuje'.
    try {
        const res = await fetch(`${API_BASE}/game/config`);
        const data = await res.json();
        
        // Pokud je backend 'dumb' a vrací prázdno (jak je v main.py nyní pro stručnost),
        // měli bychom zde mít hardcodovaný fallback.
        // Pro stručnost odpovědi předpokládám, že si doplníš data do main.py nebo zde:
        if (Object.keys(data.unitStats).length === 0) {
            // FALLBACK DATA (zkráceno)
            return {
               unitStats: {
                   [UnitType.LEGIONNAIRE]: { attack: 30, defense: 50, speed: 6, carry: 40, cost: { wood: 90, clay: 80, iron: 60, crop: 40 }, trainTime: 8, requirements: [] },
                   // ... další jednotky
               },
               buildingData: {
                   [BuildingID.WOODCUTTER]: { name: "Dřevorubec", cost: { wood: 40, clay: 100, iron: 50, crop: 60 }, time: 5, maxLevel: 20, requirements: [], description: "" },
                   // ... další budovy
                   [BuildingID.EMPTY]: { name: "Parcela", cost: { wood:0, clay:0, iron:0, crop:0}, time:0, maxLevel:0, requirements: [], description: ""}
               }
            } as any;
        }
        return data;
    } catch (e) {
        console.error("Failed to fetch config", e);
        return { unitStats: {}, buildingData: {} } as GameConfig;
    }
};

export const login = async (username: string): Promise<User> => {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
    });
    const user = await res.json();
    localStorage.setItem("slavic_user_id", user.id);
    return user;
};

export const getLobbies = async (): Promise<Lobby[]> => {
    // Pro jednoduchost vracíme jeden fiktivní lobby, backend zatím lobby systém nemá
    return [{
        id: 'world-1', name: 'Slovanský Svět (Docker)', host: 'Server', 
        isPrivate: false, playersCount: 1, maxPlayers: 100, 
        createdAt: Date.now(), age: '1 den', totalVillages: 1, totalUnits: 0, 
        config: { speed: 1, resourceRate: 1, mapDensity: 'NORMAL' }
    }];
};

export const createLobby = async (name: string, isPrivate: boolean, pass: string | undefined, config: LobbyConfig) => {
    return (await getLobbies())[0];
};

export const joinLobby = async (lobbyId: string, password?: string) => {
    return { success: true, lobby: (await getLobbies())[0] };
};

export const fetchGameState = async (): Promise<GameState | null> => {
    const uid = getUserId();
    if (!uid) return null;
    
    try {
        const res = await fetch(`${API_BASE}/game/state?user_id=${uid}`);
        if (!res.ok) throw new Error("API Error");
        const data = await res.json();
        return data;
    } catch (e) {
        console.error("Fetch state error", e);
        return null;
    }
};

export const processGameEvents = async (currentResources: Resources) => {
    // Backend řeší čas, frontend jen polluje `fetchGameState`.
    // Takže zde jen zavoláme fetchGameState.
    return await fetchGameState();
};

export const upgradeBuilding = async (buildingId: string, type: BuildingType, cost: Resources, timeSeconds: number) => {
    const uid = getUserId();
    const res = await fetch(`${API_BASE}/buildings/upgrade?user_id=${uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buildingId, type, cost, time: timeSeconds })
    });
    const data = await res.json();
    return { success: true, ...data };
};

export const addToTrainingQueue = async (unit: UnitType, amount: number) => {
    const uid = getUserId();
    const res = await fetch(`${API_BASE}/training/train?user_id=${uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unit, amount })
    });
    const data = await res.json();
    return { success: true, ...data };
};

export const fetchMapData = async (x: number, y: number, range: number = 3) => {
    const res = await fetch(`${API_BASE}/map?x=${x}&y=${y}&range=${range}`);
    return await res.json();
};

// Scout přesunout na backend, abychom skryli API klíč
export const scoutLocationAPI = async (x: number, y: number, context: string) => {
    const res = await fetch(`${API_BASE}/map/scout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x, y, context })
    });
    const data = await res.json();
    return data.report;
};

// Placeholder funkce pro kompatibilitu
export const getAdventures = async (): Promise<Adventure[]> => {
    return [
        { id: '1', name: 'Temný Hvozd', difficulty: 'EASY', durationSeconds: 10, xpReward: 50 },
        { id: '2', name: 'Bažiny', difficulty: 'MEDIUM', durationSeconds: 30, xpReward: 150 }
    ];
};

export const startAdventure = async (advId: string) => {
    // Backend endpoint chybí v main.py pro stručnost, vracíme mock
    return { name: "Vojvoda", class: 'Velitel', level: 1, health: 90, status: 'ADVENTURE', xp: 0 } as any;
};

export const attackVillage = async (target: MapTile, troops: Record<string, number>) => {
    // Backend endpoint chybí v main.py pro stručnost
    return { success: true, report: null, troops: troops, resources: {wood:0, clay:0, iron:0, crop:0} };
};