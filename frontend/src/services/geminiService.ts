import { scoutLocationAPI } from './api';

export const scoutLocation = async (x: number, y: number, terrainType: string): Promise<string> => {
  return await scoutLocationAPI(x, y, terrainType);
};