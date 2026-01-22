export enum ResourceType {
  WOOD = 'Dřevo',
  CLAY = 'Hlína',
  IRON = 'Železo',
  CROP = 'Obilí'
}

// Logic IDs for buildings (used for code references, not display)
export const BuildingID = {
  EMPTY: 'empty',
  WOODCUTTER: 'woodcutter',
  CLAY_PIT: 'clay_pit',
  IRON_MINE: 'iron_mine',
  CROPLAND: 'cropland',
  MAIN_BUILDING: 'main_building',
  WAREHOUSE: 'warehouse',
  GRANARY: 'granary',
  BARRACKS: 'barracks',
  WALL: 'wall',
  STABLE: 'stable',
  ACADEMY: 'academy',
  SMITHY: 'smithy'
} as const;

export type BuildingType = string; // Dynamic string from backend

// Slavic / Witcher Themed Units
export enum UnitType {
  LEGIONNAIRE = 'Domobrana',   // Basic infantry
  PRAETORIAN = 'Štítonoše',    // Defensive
  CAVALRY = 'Těžká jízda',     // Heavy Cavalry
  WITCHER = 'Zaklínač'         // Special unit
}

export enum MonsterType {
  DROWNER = 'Utopenec',
  GHOUL = 'Ghúl',
  LESHEN = 'Lešij',
  GRIFFIN = 'Gryf'
}

export interface Resources {
  wood: number;
  clay: number;
  iron: number;
  crop: number;
}

export interface Requirement {
  building: BuildingType;
  level: number;
}

export interface UnitStats {
  attack: number;
  defense: number;
  speed: number;
  carry: number;
  cost: Resources;
  trainTime: number; 
  requirements: Requirement[];
  imageUrl?: string; // Optional asset
}

export interface BuildingStats {
  name: string; 
  cost: Resources;
  time: number;
  description: string;
  requirements: Requirement[];
  maxLevel: number;
  imageUrl?: string; // Optional asset
}

export interface Hero {
  name: string;
  class: 'Velitel' | 'Druid' | 'Vědmák';
  level: number;
  health: number;
  attack: number;
  status: 'HOME' | 'ADVENTURE' | 'DEAD' | 'MARCHING';
  xp: number;
  adventureEndTime?: number;
  imageUrl?: string; // Optional asset
}

export interface Adventure {
  id: string;
  name: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  durationSeconds: number;
  xpReward: number;
  imageUrl?: string; // Optional background for adventure
}

export interface TrainingQueueItem {
  id: string;
  unit: UnitType;
  amount: number;
  startTime: number;
  finishTime: number;
}

export interface CombatReport {
  id: string;
  timestamp: number;
  type: 'ATTACK' | 'DEFENSE' | 'ADVENTURE' | 'EXPANSION';
  title: string;
  content: string;
  loot?: Resources;
  losses?: Record<string, number>;
  xpGain?: number;
  read: boolean;
}

export interface Building {
  id: string;
  type: BuildingType;
  level: number;
  slotIndex: number; 
  isUnderConstruction: boolean;
  finishTime?: number;
  // Server-side calculated fields (Frontend shouldn't calculate costs)
  nextLevelCost?: Resources & { time: number };
  currentProduction?: number;
}

export interface GameState {
  resources: Resources;
  capacity: { warehouse: number; granary: number };
  buildings: Building[];
  troops: Record<string, number>;
  hero: Hero;
  trainingQueue: TrainingQueueItem[];
  reports: CombatReport[];
  lastTick: number;
}

export type TileType = 'MY_VILLAGE' | 'ENEMY_VILLAGE' | 'NATURE' | 'EXPANSION_SLOT';

export interface TileBonus {
  resource: 'wood' | 'clay' | 'iron' | 'crop';
  amount: number; // e.g., 0.25 for +25%
}

export interface MapTile {
  x: number;
  y: number;
  type: TileType;
  terrain: string;
  imageUrl?: string; // Optional tile texture
  bonus?: TileBonus;
  monsters?: { type: MonsterType; count: number; imageUrl?: string }[];
  details?: {
    name: string;
    player: string;
    population: number;
    alliance?: string;
    defenseLevel?: number;
    annexedBy?: string; // Player ID who owns this expansion
  };
}

export type ViewMode = 'FIELDS' | 'TOWN' | 'MAP' | 'REPORTS' | 'ADVENTURES';

// --- AUTH & LOBBY TYPES ---

export interface User {
  id: string;
  username: string;
}

export interface LobbyConfig {
  speed: number; // 1x, 2x, 5x
  resourceRate: number; // 1x, 2x
  mapDensity: 'SPARSE' | 'NORMAL' | 'CROWDED';
}

export interface Lobby {
  id: string;
  name: string;
  host: string;
  isPrivate: boolean;
  password?: string;
  playersCount: number;
  maxPlayers: number;
  createdAt: number;
  age: string; // e.g. "2 dny"
  totalVillages: number;
  totalUnits: number;
  config: LobbyConfig;
}

// --- API DEFINITIONS ---
export interface GameConfig {
  unitStats: Record<string, UnitStats>;
  buildingData: Record<BuildingType, BuildingStats>;
}