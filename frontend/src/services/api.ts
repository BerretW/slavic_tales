import { Building, BuildingType, MapTile, Resources, UnitType, Hero, TrainingQueueItem, Adventure, CombatReport, User, Lobby, LobbyConfig, MonsterType, TileBonus, GameConfig, UnitStats, BuildingStats, BuildingID } from "../types";
import { INITIAL_RESOURCES, getCostForLevel, getProductionForLevel, PRODUCTION_MULTIPLIER, BASE_PRODUCTION } from "../constants";

// --- CONFIGURATION ---
const USE_MOCK_API = true;

// --- MOCK DATABASE (THE BACKEND SOURCE OF TRUTH) ---

const DB_BUILDING_DATA: Record<string, BuildingStats> = {
  [BuildingID.EMPTY]: { 
      name: "Stavební parcela",
      cost: { wood: 0, clay: 0, iron: 0, crop: 0 }, time: 0, maxLevel: 0, requirements: [], description: "Prázdné místo připravené pro stavbu.",
      imageUrl: undefined // e.g. "/assets/buildings/empty_slot.png"
  },
  [BuildingID.WOODCUTTER]: { 
      name: "Dřevorubec",
      cost: { wood: 40, clay: 100, iron: 50, crop: 60 }, time: 5, maxLevel: 20, requirements: [], description: "Těží dřevo z okolních lesů.",
      imageUrl: undefined // e.g. "/assets/buildings/woodcutter.png"
  },
  [BuildingID.CLAY_PIT]: { 
      name: "Hliník",
      cost: { wood: 80, clay: 40, iron: 80, crop: 50 }, time: 5, maxLevel: 20, requirements: [], description: "Těží hlínu pro výrobu cihel." 
  },
  [BuildingID.IRON_MINE]: { 
      name: "Železný důl",
      cost: { wood: 100, clay: 80, iron: 30, crop: 60 }, time: 6, maxLevel: 20, requirements: [], description: "Horníci zde dolují železnou rudu." 
  },
  [BuildingID.CROPLAND]: { 
      name: "Obilné pole",
      cost: { wood: 70, clay: 90, iron: 70, crop: 20 }, time: 4, maxLevel: 20, requirements: [], description: "Pole poskytují obilí pro obživu populace." 
  },
  [BuildingID.MAIN_BUILDING]: { 
      name: "Tvrz",
      cost: { wood: 70, clay: 40, iron: 60, crop: 20 }, time: 10, maxLevel: 20, requirements: [], description: "Sídlo vládce. Zrychluje stavbu ostatních budov." 
  },
  [BuildingID.WAREHOUSE]: { 
      name: "Sklad",
      cost: { wood: 130, clay: 160, iron: 90, crop: 40 }, time: 15, maxLevel: 20, 
      requirements: [{ building: BuildingID.MAIN_BUILDING, level: 1 }], 
      description: "Uskladňuje dřevo, hlínu a železo." 
  },
  [BuildingID.GRANARY]: { 
      name: "Sýpka",
      cost: { wood: 80, clay: 100, iron: 70, crop: 20 }, time: 15, maxLevel: 20, 
      requirements: [{ building: BuildingID.MAIN_BUILDING, level: 1 }], 
      description: "Uskladňuje obilí a chrání ho před vlhkem." 
  },
  [BuildingID.BARRACKS]: { 
      name: "Cvičiště",
      cost: { wood: 210, clay: 140, iron: 260, crop: 120 }, time: 30, maxLevel: 20, 
      requirements: [{ building: BuildingID.MAIN_BUILDING, level: 3 }, { building: BuildingID.WAREHOUSE, level: 1 }], 
      description: "Zde se cvičí pěchota a základní jednotky." 
  },
  [BuildingID.WALL]: { 
      name: "Palisáda",
      cost: { wood: 50, clay: 100, iron: 50, crop: 50 }, time: 20, maxLevel: 20, 
      requirements: [], 
      description: "Chrání vesnici a zvyšuje obranu vojáků." 
  },
  [BuildingID.SMITHY]: { 
      name: "Kovárna",
      cost: { wood: 180, clay: 250, iron: 500, crop: 160 }, time: 40, maxLevel: 20, 
      requirements: [{ building: BuildingID.MAIN_BUILDING, level: 5 }, { building: BuildingID.BARRACKS, level: 3 }], 
      description: "Kováři zde vylepšují zbroje a zbraně." 
  },
  [BuildingID.ACADEMY]: { 
      name: "Akademie",
      cost: { wood: 240, clay: 380, iron: 200, crop: 100 }, time: 45, maxLevel: 20, 
      requirements: [{ building: BuildingID.MAIN_BUILDING, level: 5 }, { building: BuildingID.BARRACKS, level: 3 }], 
      description: "Místo pro výzkum nových technologií a jednotek." 
  },
  [BuildingID.STABLE]: { 
      name: "Stáje",
      cost: { wood: 460, clay: 250, iron: 300, crop: 140 }, time: 50, maxLevel: 20, 
      requirements: [{ building: BuildingID.SMITHY, level: 3 }, { building: BuildingID.ACADEMY, level: 5 }], 
      description: "Umožňuje výcvik jízdy a koní." 
  }
};

const DB_UNIT_DATA: Record<string, UnitStats> = {
  [UnitType.LEGIONNAIRE]: { 
    attack: 30, defense: 50, speed: 6, carry: 40,
    cost: { wood: 90, clay: 80, iron: 60, crop: 40 },
    trainTime: 8,
    requirements: [{ building: BuildingID.BARRACKS, level: 1 }],
    imageUrl: undefined // e.g. "/assets/units/legionnaire.png"
  },
  'Lukostřelec': { 
    attack: 60, defense: 40, speed: 7, carry: 30,
    cost: { wood: 150, clay: 100, iron: 80, crop: 50 },
    trainTime: 10,
    requirements: [{ building: BuildingID.BARRACKS, level: 3 }, { building: BuildingID.SMITHY, level: 1 }]
  },
  [UnitType.PRAETORIAN]: { 
    attack: 45, defense: 90, speed: 5, carry: 25,
    cost: { wood: 120, clay: 140, iron: 180, crop: 60 },
    trainTime: 12,
    requirements: [{ building: BuildingID.BARRACKS, level: 5 }, { building: BuildingID.ACADEMY, level: 5 }]
  },
  [UnitType.CAVALRY]: { 
    attack: 140, defense: 70, speed: 15, carry: 90,
    cost: { wood: 450, clay: 380, iron: 300, crop: 120 },
    trainTime: 35,
    requirements: [{ building: BuildingID.STABLE, level: 1 }, { building: BuildingID.STABLE, level: 5 }] 
  },
  [UnitType.WITCHER]: { 
    attack: 300, defense: 200, speed: 20, carry: 10,
    cost: { wood: 1000, clay: 1000, iron: 1000, crop: 1000 },
    trainTime: 100,
    requirements: [{ building: BuildingID.MAIN_BUILDING, level: 10 }, { building: BuildingID.ACADEMY, level: 10 }],
    imageUrl: undefined // e.g. "https://api.dicebear.com/7.x/avataaars/svg?seed=Geralt"
  }
};

const DB_ADVENTURES: Adventure[] = [
    { id: 'adv-1', name: 'Zatuchlá krypta', difficulty: 'EASY', durationSeconds: 10, xpReward: 50, imageUrl: undefined },
    { id: 'adv-2', name: 'Hnízdo Nekkerů', difficulty: 'MEDIUM', durationSeconds: 30, xpReward: 150 },
    { id: 'adv-3', name: 'Starý Les', difficulty: 'HARD', durationSeconds: 60, xpReward: 400 },
    { id: 'adv-4', name: 'Dračí Doupě', difficulty: 'HARD', durationSeconds: 120, xpReward: 1000 }, 
];

const DB_MONSTER_STATS: Record<MonsterType, { attack: number, defense: number }> = {
    [MonsterType.DROWNER]: { attack: 40, defense: 20 },
    [MonsterType.GHOUL]: { attack: 60, defense: 40 },
    [MonsterType.LESHEN]: { attack: 250, defense: 300 },
    [MonsterType.GRIFFIN]: { attack: 350, defense: 250 },
};

// --- STATE ---
let currentUser: User | null = null;
let currentLobby: Lobby | null = null;

let mockLobbies: Lobby[] = [
    {
        id: 'l-1', name: 'Země Vlků (CZ/SK)', host: 'Geralt', isPrivate: false, playersCount: 154, maxPlayers: 500,
        createdAt: Date.now() - 100000000, age: '3 dny', totalVillages: 210, totalUnits: 5400,
        config: { speed: 1, resourceRate: 1, mapDensity: 'NORMAL' }
    },
    {
        id: 'l-2', name: 'Speed Server 5x', host: 'Yennefer', isPrivate: false, playersCount: 42, maxPlayers: 100,
        createdAt: Date.now() - 5000000, age: '4 hodiny', totalVillages: 42, totalUnits: 1200,
        config: { speed: 5, resourceRate: 3, mapDensity: 'CROWDED' }
    },
];

let mockResources: Resources = { ...INITIAL_RESOURCES };
let mockTroops: Record<string, number> = {}; 
Object.keys(DB_UNIT_DATA).forEach(key => { mockTroops[key] = 0; });
mockTroops[UnitType.LEGIONNAIRE] = 10;

let mockHero: Hero = {
    name: "Vojvoda",
    class: 'Velitel',
    level: 1,
    health: 100,
    attack: 200,
    status: 'HOME',
    xp: 0,
    imageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=GeraltOfRivia" // Default placeholder
};

let mockTrainingQueue: TrainingQueueItem[] = [];
let mockReports: CombatReport[] = [];

// Initialize buildings using IDs instead of Enums
let mockBuildings: Building[] = (() => {
    const b: Building[] = [];
    let idCounter = 1;
    // Fields
    for(let i=0; i<4; i++) b.push({ id: `f-${idCounter++}`, type: BuildingID.WOODCUTTER, level: 1, slotIndex: i, isUnderConstruction: false });
    for(let i=0; i<4; i++) b.push({ id: `f-${idCounter++}`, type: BuildingID.CLAY_PIT, level: 1, slotIndex: i, isUnderConstruction: false });
    for(let i=0; i<4; i++) b.push({ id: `f-${idCounter++}`, type: BuildingID.IRON_MINE, level: 1, slotIndex: i, isUnderConstruction: false });
    for(let i=0; i<6; i++) b.push({ id: `f-${idCounter++}`, type: BuildingID.CROPLAND, level: 1, slotIndex: i, isUnderConstruction: false });
    
    // Town
    b.push({ id: `t-main`, type: BuildingID.MAIN_BUILDING, level: 1, slotIndex: 0, isUnderConstruction: false });
    
    // Empty slots
    for(let i=1; i<10; i++) b.push({ id: `t-${i}`, type: BuildingID.EMPTY, level: 0, slotIndex: i, isUnderConstruction: false });
    return b;
})();

// --- API FUNCTIONS ---

export const fetchGameConfig = async (): Promise<GameConfig | null> => {
    if (USE_MOCK_API) {
        return {
            unitStats: DB_UNIT_DATA,
            buildingData: DB_BUILDING_DATA
        };
    }
    return null;
};

export const login = async (username: string): Promise<User> => {
    if (USE_MOCK_API) {
        await new Promise(r => setTimeout(r, 600));
        currentUser = { id: `u-${Date.now()}`, username };
        return currentUser;
    }
    return { id: '0', username: 'Error' };
};

export const getLobbies = async (): Promise<Lobby[]> => {
    if (USE_MOCK_API) {
        await new Promise(r => setTimeout(r, 400));
        return mockLobbies;
    }
    return [];
};

export const createLobby = async (name: string, isPrivate: boolean, password: string | undefined, config: LobbyConfig): Promise<Lobby> => {
    if (USE_MOCK_API) {
        const newLobby: Lobby = {
            id: `l-${Date.now()}`,
            name,
            host: currentUser?.username || 'Unknown',
            isPrivate,
            password,
            playersCount: 1,
            maxPlayers: 100,
            createdAt: Date.now(),
            age: 'Nové',
            totalVillages: 1,
            totalUnits: 0,
            config
        };
        mockLobbies.push(newLobby);
        return newLobby;
    }
    return mockLobbies[0];
};

export const joinLobby = async (lobbyId: string, password?: string): Promise<{ success: boolean, lobby?: Lobby, message?: string }> => {
    if (USE_MOCK_API) {
        await new Promise(r => setTimeout(r, 500));
        const lobby = mockLobbies.find(l => l.id === lobbyId);
        if (!lobby) return { success: false, message: 'Lobby nenalezeno' };
        if (lobby.isPrivate && lobby.password !== password) return { success: false, message: 'Špatné heslo' };
        
        currentLobby = lobby;
        
        mockResources = { ...INITIAL_RESOURCES };
        mockTroops = {};
        Object.keys(DB_UNIT_DATA).forEach(key => { mockTroops[key] = 0; });
        mockTroops[UnitType.LEGIONNAIRE] = 5;

        return { success: true, lobby };
    }
    return { success: false };
};

export const fetchGameState = async () => {
    if (USE_MOCK_API) {
        const enrichedBuildings = mockBuildings.map(b => {
             const buildingData = DB_BUILDING_DATA[b.type];
             let nextLevelCost = undefined;
             
             if (b.type !== BuildingID.EMPTY && buildingData) {
                 const rawCost = getCostForLevel(b.type, b.level + 1, {[b.type]: buildingData.cost});
                 nextLevelCost = { ...rawCost, time: rawCost.time };
             }

             return {
                ...b,
                nextLevelCost,
                currentProduction: ([
                    BuildingID.WOODCUTTER, 
                    BuildingID.CLAY_PIT, 
                    BuildingID.IRON_MINE, 
                    BuildingID.CROPLAND
                ] as string[]).includes(b.type) ? getProductionForLevel(b.level, currentLobby?.config.resourceRate || 1) : undefined
             };
        });

        return {
            resources: mockResources,
            buildings: enrichedBuildings,
            troops: mockTroops,
            hero: mockHero,
            trainingQueue: mockTrainingQueue,
            reports: mockReports
        };
    }
    return null;
};

export const fetchMapData = async (x: number, y: number, range: number = 3) => {
    if (USE_MOCK_API) {
        const tiles: MapTile[] = [];
        for (let dy = range; dy >= -range; dy--) {
            for (let dx = -range; dx <= range; dx++) {
                const cx = x + dx;
                const cy = y + dy;
                const isCenter = cx === 0 && cy === 0;
                const seed = Math.abs(cx * 17 + cy * 23); 
                
                let type: any = 'NATURE';
                let details = undefined;
                let bonus: TileBonus | undefined = undefined;
                let monsters: { type: MonsterType, count: number }[] | undefined = undefined;
                let imageUrl: string | undefined = undefined;
                
                if (isCenter) {
                    type = 'MY_VILLAGE';
                    details = { name: 'Vlčí Hrádek', player: currentUser?.username || 'Player', population: 50, defenseLevel: 100 };
                } else if (seed % 15 === 0) {
                    type = 'ENEMY_VILLAGE';
                    details = { 
                        name: `Osada ${cx}|${cy}`, 
                        player: seed % 2 === 0 ? 'Nilfgaard' : 'Temerie', 
                        population: (seed * 10) % 200 + 20,
                        defenseLevel: (seed * 5) % 300 
                    };
                } else if (seed % 8 === 0) {
                    type = 'EXPANSION_SLOT';
                    const resType = ['wood', 'clay', 'iron', 'crop'][seed % 4] as any;
                    bonus = { resource: resType, amount: 0.25 };
                    const monsterCount = (seed % 5) + 3;
                    const monsterType = [MonsterType.DROWNER, MonsterType.GHOUL, MonsterType.LESHEN, MonsterType.GRIFFIN][seed % 4];
                    monsters = [{ type: monsterType, count: monsterCount }];
                    details = { name: `Divoké území (${resType})`, player: 'Monstra', population: 0 };
                }

                let terrain = 'Pláně';
                if (seed % 5 === 0) terrain = 'Temný hvozd';
                else if (seed % 5 === 1) terrain = 'Skalisté hory';
                else if (seed % 5 === 2) terrain = 'Bažiny';

                tiles.push({ x: cx, y: cy, type, terrain, details, bonus, monsters, imageUrl });
            }
        }
        return tiles;
    }
};

export const upgradeBuilding = async (buildingId: string, newType: BuildingType, cost: Resources, timeSeconds: number) => {
    if (USE_MOCK_API) {
        mockResources = {
            wood: mockResources.wood - cost.wood,
            clay: mockResources.clay - cost.clay,
            iron: mockResources.iron - cost.iron,
            crop: mockResources.crop - cost.crop
        };
        const now = Date.now();
        const speed = currentLobby?.config.speed || 1;
        const realTime = timeSeconds / speed;

        mockBuildings = mockBuildings.map(b => {
            if (b.id === buildingId) {
                return { ...b, type: newType, isUnderConstruction: true, finishTime: now + (realTime * 1000) };
            }
            return b;
        });
        return { success: true, resources: mockResources, buildings: mockBuildings }; 
    }
};

export const addToTrainingQueue = async (unitType: UnitType, amount: number) => {
    if (USE_MOCK_API) {
        const unitStats = DB_UNIT_DATA[unitType];
        if(!unitStats) throw new Error("Unknown unit");

        const cost = unitStats.cost;
        const totalCost = {
            wood: cost.wood * amount,
            clay: cost.clay * amount,
            iron: cost.iron * amount,
            crop: cost.crop * amount
        };

        mockResources = {
            wood: mockResources.wood - totalCost.wood,
            clay: mockResources.clay - totalCost.clay,
            iron: mockResources.iron - totalCost.iron,
            crop: mockResources.crop - totalCost.crop
        };

        const now = Date.now();
        const lastItem = mockTrainingQueue[mockTrainingQueue.length - 1];
        const startTime = lastItem ? lastItem.finishTime : now;
        const speed = currentLobby?.config.speed || 1;
        const duration = (unitStats.trainTime / speed) * amount * 1000;

        const queueItem: TrainingQueueItem = {
            id: `q-${Math.random()}`,
            unit: unitType,
            amount,
            startTime,
            finishTime: startTime + duration
        };

        mockTrainingQueue.push(queueItem);

        return { success: true, resources: mockResources, trainingQueue: mockTrainingQueue };
    }
};

export const getAdventures = async () => {
    return DB_ADVENTURES;
};

export const startAdventure = async (adventureId: string) => {
    if (USE_MOCK_API) {
        const adv = DB_ADVENTURES.find(a => a.id === adventureId);
        if (!adv) throw new Error("Adventure not found");

        mockHero.status = 'ADVENTURE';
        mockHero.adventureEndTime = Date.now() + (adv.durationSeconds * 1000);
        return mockHero;
    }
};

export const attackVillage = async (target: MapTile, troops: Record<UnitType, number>) => {
    if (USE_MOCK_API) {
        let totalAttack = 0;
        let totalDefense = 0;

        Object.entries(troops).forEach(([u, count]) => {
            const stats = DB_UNIT_DATA[u];
            if(stats) totalAttack += count * stats.attack;
        });

        if (target.type === 'ENEMY_VILLAGE') {
            totalDefense = target.details?.defenseLevel || 50;
        } else if (target.type === 'EXPANSION_SLOT' && target.monsters) {
            target.monsters.forEach(m => {
                totalDefense += m.count * DB_MONSTER_STATS[m.type].defense;
            });
        }

        let victory = false;
        let losses: Record<string, number> = { ...troops };
        let loot: Resources = { wood: 0, clay: 0, iron: 0, crop: 0 };
        let xp = 0;

        if (totalAttack > totalDefense) {
            victory = true;
            const ratio = totalDefense / Math.max(totalAttack, 1);
            const lossFactor = Math.min(0.8, ratio * 0.6);

            Object.keys(troops).forEach(k => {
                const u = k as UnitType;
                losses[u] = Math.floor((troops[u] || 0) * lossFactor);
            });

            if (target.type === 'ENEMY_VILLAGE') {
                const carryCap = Object.entries(troops).reduce((acc, [u, count]) => {
                    const stats = DB_UNIT_DATA[u];
                    const lost = losses[u as UnitType] || 0;
                    return acc + ((count - lost) * (stats?.carry || 0));
                }, 0);
                loot = { wood: carryCap/4, clay: carryCap/4, iron: carryCap/4, crop: carryCap/4 };
            } else if (target.type === 'EXPANSION_SLOT') {
                 xp = 500;
                 loot = { wood: 1000, clay: 1000, iron: 1000, crop: 1000 };
            }

            xp += Math.floor(totalDefense / 10);
        } else {
             losses = { ...troops };
        }

        Object.keys(troops).forEach(k => {
            mockTroops[k] = Math.max(0, (mockTroops[k] || 0) - (losses[k as UnitType] || 0));
        });
        
        mockResources.wood += loot.wood;
        mockResources.clay += loot.clay;
        mockResources.iron += loot.iron;
        mockResources.crop += loot.crop;
        
        if (victory) mockHero.xp += xp;

        const report: CombatReport = {
            id: `rep-${Date.now()}`,
            timestamp: Date.now(),
            type: target.type === 'EXPANSION_SLOT' ? 'EXPANSION' : 'ATTACK',
            title: victory ? `Vítězství: ${target.details?.name}` : `Porážka: ${target.details?.name}`,
            content: victory 
                ? `Tvé vojsko zmasakrovalo obránce. Území je vyčištěno.` 
                : `Monstra/Obránci byli příliš silní. Tvá armáda padla.`,
            losses: losses,
            loot: victory ? loot : undefined,
            xpGain: victory ? xp : 0,
            read: false
        };

        mockReports.unshift(report);

        return { success: true, report, troops: mockTroops, resources: mockResources };
    }
};

export const processGameEvents = async (currentResources: Resources) => {
    if (USE_MOCK_API) {
        mockResources = currentResources;
        const now = Date.now();
        let stateChanged = false;

        mockBuildings = mockBuildings.map(b => {
            if (b.isUnderConstruction && b.finishTime && now >= b.finishTime) {
                stateChanged = true;
                return { ...b, level: b.level + 1, isUnderConstruction: false, finishTime: undefined };
            }
            return b;
        });

        if (mockTrainingQueue.length > 0) {
            const firstItem = mockTrainingQueue[0];
            if (now >= firstItem.finishTime) {
                if (!mockTroops[firstItem.unit]) mockTroops[firstItem.unit] = 0;
                mockTroops[firstItem.unit] += firstItem.amount;
                mockTrainingQueue.shift();
                stateChanged = true;
            }
        }

        if (mockHero.status === 'ADVENTURE' && mockHero.adventureEndTime && now >= mockHero.adventureEndTime) {
             mockHero.status = 'HOME';
             mockHero.adventureEndTime = undefined;
             const damage = Math.floor(Math.random() * 20);
             mockHero.health = Math.max(0, mockHero.health - damage);
             mockHero.xp += 150;
             mockResources.wood += 200;
             mockReports.unshift({
                 id: `rep-${now}`, timestamp: now, type: 'ADVENTURE', title: 'Návrat',
                 content: 'Hrdina se vrátil s kořistí.', xpGain: 150, loot: {wood: 200, clay:0, iron:0, crop:0}, read: false
             });
             stateChanged = true;
        }

        if (stateChanged) {
            return await fetchGameState(); 
        }
        return null;
    }
    return null;
};