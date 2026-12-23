import { afterEach, expect, it, vi } from 'vitest';
import { MODE, ROUND_TICKS } from '../src/data/config';
import { CHUNK_KIND } from '../src/data/materials';
import { loadIsland, saveIsland } from '../src/game/island';
import { canAfford, ELEVATOR_COST, FOUNDRY_COST, LORRY_COST } from '../src/sim/build';
import { stateHash } from '../src/sim/hash';
import { NEUTRAL } from '../src/sim/input';
import { startRound, tickWorld } from '../src/sim/sim';

afterEach(() => vi.unstubAllGlobals());

it('can build from the start and keeps playing past the clock and gold limit', () => {
  const { world } = startRound({ seed: 725, playerCount: 1, teamCount: 1, mode: MODE.ISLAND });
  for (const cost of [FOUNDRY_COST, ELEVATOR_COST, LORRY_COST]) {
    expect(canAfford(world, 0, cost)).toBe(true);
  }
  expect(world.stock[CHUNK_KIND.LOAM]).toBeGreaterThan(0);
  world.tick = ROUND_TICKS - 1;
  world.gold[0] = world.goldToWin;
  tickWorld(world, [NEUTRAL]);
  expect(world.phase).toBe(0);
});

it('restores a local island and protects the slot from competitive rounds', () => {
  let slot = '';
  vi.stubGlobal('localStorage', {
    setItem: (_key: string, value: string) => { slot = value; },
    getItem: () => slot,
  });
  const { world } = startRound({ seed: 7, playerCount: 1, teamCount: 1, mode: MODE.ISLAND });
  tickWorld(world, [NEUTRAL]);
  expect(saveIsland(world)).toBe(true);
  const hash = stateHash(world);
  world.mode = MODE.GOLD;
  expect(saveIsland(world)).toBe(false);
  expect(stateHash(loadIsland()!)).toBe(hash);
});
