import { 
  BuildingType, MapTile, Resources, UnitType, 
  TrainingQueueItem, Adventure, CombatReport, 
  User, Lobby, LobbyConfig, GameConfig, 
  GameState, BuildingID 
} from "../types";

const API_BASE = '/api';

// Helper pro hlavičky s tokenem
const getHeaders = () => {
    const token = localStorage.getItem("slavic_token");
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
};

export const fetchGameConfig = async (): Promise<GameConfig> => {
    try {
        const res = await fetch(`${API_BASE}/game/config`);
        return await res.json();
    } catch (e) {
        console.error("Failed to fetch config", e);
        return { unitStats: {}, buildingData: {} } as any;
    }
};

// --- AUTH ---

export const register = async (username: string, password: string): Promise<User | null> => {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    
    if (res.ok) {
        const data = await res.json();
        localStorage.setItem("slavic_token", data.access_token);
        // Dekódovat token pro ID nebo zavolat /me endpoint (zde zjednodušeně vrátíme objekt)
        return { id: "1", username }; // Frontend se obnoví a načte real state
    }
    return null;
};

export const login = async (username: string, password: string): Promise<User | null> => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    const res = await fetch(`${API_BASE}/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
    });

    if (res.ok) {
        const data = await res.json();
        localStorage.setItem("slavic_token", data.access_token);
        return { id: "1", username }; 
    }
    return null;
};

// --- GAME ACTIONS ---

export const getLobbies = async (): Promise<Lobby[]> => {
    return [{
        id: 'world-1', name: 'Slovanský Svět', host: 'Server', 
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
    // ID uživatele už není třeba v URL, backend si ho vezme z Tokenu
    try {
        const res = await fetch(`${API_BASE}/game/state`, {
            headers: getHeaders()
        });
        if (res.status === 401) {
            localStorage.removeItem("slavic_token");
            window.location.reload(); // Jednoduchý logout
            return null;
        }
        if (!res.ok) throw new Error("API Error");
        return await res.json();
    } catch (e) {
        return null;
    }
};

export const upgradeBuilding = async (buildingId: string, type: BuildingType, cost: Resources, timeSeconds: number) => {
    const res = await fetch(`${API_BASE}/buildings/upgrade`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ buildingId, type, cost, time: timeSeconds })
    });
    return await res.json();
};

export const addToTrainingQueue = async (unit: UnitType, amount: number) => {
    const res = await fetch(`${API_BASE}/training/train`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ unit, amount })
    });
    return await res.json();
};

export const fetchMapData = async (x: number, y: number, range: number = 3) => {
    const res = await fetch(`${API_BASE}/map?x=${x}&y=${y}&range=${range}`, {
        headers: getHeaders()
    });
    return await res.json();
};

export const scoutLocationAPI = async (x: number, y: number, context: string) => {
    const res = await fetch(`${API_BASE}/map/scout`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ x, y, context })
    });
    const data = await res.json();
    return data.report;
};

// Mocks
export const getAdventures = async (): Promise<Adventure[]> => {
    return [
        { id: '1', name: 'Temný Hvozd', difficulty: 'EASY', durationSeconds: 10, xpReward: 50 },
        { id: '2', name: 'Bažiny', difficulty: 'MEDIUM', durationSeconds: 30, xpReward: 150 }
    ];
};

export const startAdventure = async (advId: string) => {
    return { name: "Vojvoda", class: 'Velitel', level: 1, health: 90, status: 'ADVENTURE', xp: 0 } as any;
};

export const attackVillage = async (target: MapTile, troops: Record<string, number>) => {
    return { success: true, report: null, troops: troops, resources: {wood:0, clay:0, iron:0, crop:0} };
};
export const processGameEvents = async (currentResources: Resources) => await fetchGameState();