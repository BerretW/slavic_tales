import { BuildingType } from './types';

export const INITIAL_RESOURCES = {
  wood: 800,
  clay: 800,
  iron: 800,
  crop: 800,
};

export const BASE_PRODUCTION = 20;
export const PRODUCTION_MULTIPLIER = 1.35;

// Base configuration for logic that might still need client-side defaults (e.g. initial render before API load)
// But broadly, these should now be fetched from API.
export const STORAGE_BASE_CAPACITY = 1000;
export const STORAGE_MULTIPLIER = 1.5;

export const getCostForLevel = (type: BuildingType, level: number, baseCosts: any) => {
  const base = baseCosts[type];
  if (!base) return { wood:0, clay:0, iron:0, crop:0, time:0 };
  
  const multiplier = Math.pow(1.3, level); 
  return {
    wood: Math.floor(base.wood * multiplier),
    clay: Math.floor(base.clay * multiplier),
    iron: Math.floor(base.iron * multiplier),
    crop: Math.floor(base.crop * multiplier),
    time: Math.floor(base.time * multiplier), 
  };
};

export const getProductionForLevel = (level: number, speedMultiplier: number = 1) => {
    if (level === 0) return 5 * speedMultiplier;
    return Math.floor(BASE_PRODUCTION * Math.pow(PRODUCTION_MULTIPLIER, level - 1) * speedMultiplier);
}