import { MODE, MAX_PLAYERS } from '../data/config';
import { serialize, deserialize } from '../sim/snapshot';
import type { World } from '../sim/world';

const key = 'undermine.island.v1';

export function islandSave(): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function saveIsland(world: World): boolean {
  if (world.mode !== MODE.ISLAND) return false;
  try {
    const bytes = serialize(world);
    let data = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      data += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    localStorage.setItem(key, btoa(data));
    return true;
  } catch {
    return false;
  }
}

export function loadIsland(): World | undefined {
  const data = islandSave();
  if (!data) return;
  const w = deserialize(Uint8Array.from(atob(data), c => c.charCodeAt(0)));
  if (w.mode !== MODE.ISLAND || w.playerCount < 1 || w.playerCount > MAX_PLAYERS || w.teamCount !== 1) {
    throw new Error('Invalid island');
  }
  return w;
}
