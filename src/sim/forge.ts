import { CHUNK_KIND as K } from '../data/materials';
import { canAfford, payCost, type Cost } from './build';
import { EK, type World } from './world';

export const GEAR = { PICKS: 1, AIR: 2, ARMOR: 4 };
export const RECIPES: Record<number, Cost[]> = {
  [GEAR.PICKS]: [{kind: K.METAL, n: 2}],
  [GEAR.AIR]: [{kind: K.METAL, n: 1}, {kind: K.GOLD, n: 1}],
  [GEAR.ARMOR]: [{kind: K.METAL, n: 2}, {kind: K.GOLD, n: 2}],
};

// Flags survive miner deaths and are already hashed and saved. Their item
// byte holds permanent team upgrades. Banked score is distinct from stock.
export function equipped(w: World, team: number, bit: number): boolean {
  return (w.ents.item[w.teamFlag[team]] & bit) !== 0;
}

export function hasFoundry(w: World, team: number): boolean {
  for (let i = 0; i < w.entCount; i++) {
    if (w.ents.team[i] === team && w.ents.kind[i] === EK.FOUNDRY) return true;
  }
  return false;
}

export function forge(w: World, team: number, bit: number): boolean {
  const cost = RECIPES[bit];
  if (!cost || w.teamFlag[team] < 0 || !hasFoundry(w, team) || equipped(w, team, bit)
    || !canAfford(w, team, cost)) return false;
  payCost(w, team, cost);
  w.ents.item[w.teamFlag[team]] |= bit;
  return true;
}
