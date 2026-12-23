import * as Fx from '../fx/fx';
import { CLONK_H, FLAG_RADIUS, GRID_H, MAX_PLAYERS } from '../data/config';
import { CHUNK_KIND as K, MAT, SOLID } from '../data/materials';
import { canAfford, payCost, type Cost } from './build';
import { hurt, wreck } from './explode';
import { at, setCell } from './grid';
import { EK, EV, pushEvent, spawn, type World } from './world';

// The existing per-player controller byte is included in snapshots and hashes.
export const ORDER = { MANUAL: 0, AUTO: 1, HOLD: 2, WOOD: 3, COAL: 4, ORE: 5, GOLD: 6 };
export const TARGET = [0, 0, 0, MAT.WOOD, MAT.COAL, MAT.ORE, MAT.GOLD];
export const HIRE = [{ kind: K.WOOD, n: 2 }];
export const PROJECTS: Record<number, Cost[]> = {
  [EK.DEPOT]: [{kind: K.WOOD, n: 3}],
  [EK.PUMP]: [{kind: K.METAL, n: 1}, {kind: K.WOOD, n: 1}],
  [EK.TOWER]: [{kind: K.METAL, n: 2}, {kind: K.WOOD, n: 2}],
};

export function hire(w: World, team: number): boolean {
  if (w.playerCount >= MAX_PLAYERS || !canAfford(w, team, HIRE)) return false;
  const p = w.playerCount++;
  payCost(w, team, HIRE);
  w.playerTeam[p] = team;
  w.playerEnt[p] = -1;
  w.respawn[p] = 0;
  w.isBot[p] = ORDER.HOLD;
  return true;
}

export function nearestBank(w: World, team: number, x: number, y: number): number {
  const e = w.ents;
  let bank = w.teamFlag[team];
  let best = bank < 0 ? 65535 : Fx.ilen(x - Fx.floor(e.x[bank]), y - Fx.floor(e.y[bank]));
  if (best <= FLAG_RADIUS) return bank;
  for (let i = 0; i < w.entCount; i++) {
    if (e.kind[i] !== EK.DEPOT || e.team[i] !== team) continue;
    const d = Fx.ilen(x - Fx.floor(e.x[i]), y - Fx.floor(e.y[i]));
    if (d < best) { best = d; bank = i; }
  }
  return bank;
}

export function construct(w: World, miner: number, kind: number): string {
  const e = w.ents;
  if (miner < 0 || e.kind[miner] !== EK.CLONK || !PROJECTS[kind]) return 'Choose a living miner.';
  const team = e.team[miner];
  if (!canAfford(w, team, PROJECTS[kind])) return 'Bank more materials first.';
  const x = Fx.floor(e.x[miner]);
  const y = Fx.floor(e.y[miner]) + (CLONK_H >> 1);
  if (!SOLID[at(w, x, y + 1)]) return 'Stand on solid ground.';
  for (let i = 0; i < w.entCount; i++) {
    if (e.kind[i] !== EK.FOUNDRY && !PROJECTS[e.kind[i]]) continue;
    if (Math.abs(x - Fx.floor(e.x[i])) < 19 && Math.abs(y - Fx.floor(e.y[i])) < 19)
      return 'Move away from the other building.';
  }
  for (let dx = -5; dx <= 5; dx++) {
    for (let dy = 0; dy < (kind === EK.TOWER ? 20 : 10); dy++) {
      if (SOLID[at(w, x + dx, y - dy)]) return 'Clear more room here.';
    }
  }
  const i = spawn(w, kind);
  if (i < 0) return 'Too many objects on the island.';
  payCost(w, team, PROJECTS[kind]);
  e.x[i] = Fx.of(x);
  e.y[i] = Fx.of(y);
  e.team[i] = team;
  pushEvent(w, EV.BUILD, x, y, kind, team);
  return '';
}

export function stepBuilding(w: World, i: number): void {
  const e = w.ents;
  const x = Fx.floor(e.x[i]);
  const y = Fx.floor(e.y[i]);
  if (!SOLID[at(w, x, y + 1)]) { wreck(w, i); return; }
  if (e.kind[i] === EK.DEPOT) return;
  if (e.timer[i] > 0) { e.timer[i]--; return; }
  if (e.kind[i] === EK.PUMP) {
    // Drain the sump from the bottom. Flowing water keeps feeding the intake.
    e.timer[i] = 2;
    let budget = 32;
    e.aux[i] = 0;
    for (let row = Math.min(GRID_H - 1, y + 12); row >= y - 10; row--) {
      for (let col = x - 16; col <= x + 16; col++) {
        if (at(w, col, row) !== MAT.WATER) continue;
        setCell(w, col, row, MAT.SKY);
        e.aux[i] = 1;
        if (--budget === 0) return;
      }
    }
    return;
  }
  // Fire from the battlement. Walls and hills block the shot.
  e.timer[i] = 5;
  const top = y - 16;
  let target = -1;
  let best = 111;
  for (let p = 0; p < w.playerCount; p++) {
    const id = w.playerEnt[p];
    if (id < 0 || e.team[id] === e.team[i]) continue;
    const dx = Fx.floor(e.x[id]) - x;
    const dy = Fx.floor(e.y[id]) - top;
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (d >= best) continue;
    let clear = true;
    for (let j = 1; j < d; j++) {
      if (SOLID[at(w, x + Fx.idiv(dx * j, d), top + Fx.idiv(dy * j, d))]) {
        clear = false;
        break;
      }
    }
    if (clear) { best = d; target = id; }
  }
  if (target < 0) return;
  e.timer[i] = 44;
  e.aux[i] = Fx.floor(e.x[target]);
  e.aux2[i] = Fx.floor(e.y[target]);
  e.facing[i] = e.aux[i] < x ? -1 : 1;
  hurt(w, target, 25, e.team[i]);
  pushEvent(w, EV.HIT, e.aux[i], e.aux2[i], 25, e.team[i]);
}
