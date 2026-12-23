import { expect, it } from 'vitest';
import * as Fx from '../src/fx/fx';
import { MODE } from '../src/data/config';
import { CHUNK_KIND as K, MAT } from '../src/data/materials';
import { placeFoundry } from '../src/sim/build';
import { hurt } from '../src/sim/explode';
import { equipped, forge, GEAR } from '../src/sim/forge';
import { at, setCell } from '../src/sim/grid';
import { stateHash } from '../src/sim/hash';
import { BTN, NEUTRAL, TOOL } from '../src/sim/input';
import { construct, hire, ORDER, stepBuilding } from '../src/sim/settlement';
import { startRound, tickWorld } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/snapshot';
import { addStock, EK, spawn } from '../src/sim/world';

function camp() {
  const {world: w} = startRound({seed: 725, playerCount: 1, teamCount: 1, mode: MODE.ISLAND});
  for (let t = 0; t < 16; t++) tickWorld(w, [NEUTRAL]);
  const id = w.playerEnt[0];
  return { w, id, e: w.ents, x: Fx.floor(w.ents.x[id]), y: Fx.floor(w.ents.y[id]) };
}

it('builds after landing and preserves forged equipment and crew orders through a save', () => {
  const {w,id,e} = camp();
  expect(forge(w, 0, GEAR.PICKS)).toBe(false);
  expect(placeFoundry(w,id)).toBe(true);
  expect(forge(w, 0, GEAR.PICKS)).toBe(true);
  expect(forge(w, 0, GEAR.PICKS)).toBe(false);
  expect(w.stock[K.METAL]).toBe(2);
  addStock(w, 0, K.GOLD, 2);
  expect(forge(w, 0, GEAR.ARMOR)).toBe(true);
  hurt(w,id,40,0);
  expect(e.hp[id]).toBe(70);
  expect(hire(w,0)).toBe(true);
  tickWorld(w,[NEUTRAL]);
  expect(w.playerEnt[1]).toBeGreaterThan(-1);
  w.isBot[1] = ORDER.ORE;
  const copy = deserialize(serialize(w));
  expect(equipped(copy,0,GEAR.PICKS)).toBe(true);
  expect(copy.isBot[1]).toBe(ORDER.ORE);
  for (let i=0; i<100; i++) {
    tickWorld(w,[NEUTRAL]);
    tickWorld(copy,[NEUTRAL]);
  }
  expect(stateHash(copy)).toBe(stateHash(w));
});

it('pumps water and loses the machine if the footing is dug away', () => {
  const {w,id,e,x,y} = camp();
  expect(construct(w,id,EK.PUMP)).toBe('');
  const pump = e.kind.indexOf(EK.PUMP);
  setCell(w,x+4,y,MAT.WATER);
  stepBuilding(w,pump);
  expect(at(w,x+4,y)).toBe(MAT.SKY);
  setCell(w,x,y+6,MAT.SKY);
  stepBuilding(w,pump);
  expect(e.kind[pump]).toBe(EK.NONE);
});

it('blocks tower shots with rock and hits a rival in the open', () => {
  const {w,id,e,x,y} = camp();
  expect(construct(w,id,EK.TOWER)).toBe('');
  const tower = e.kind.indexOf(EK.TOWER);
  expect(hire(w,0)).toBe(true);
  tickWorld(w,[NEUTRAL]);
  const target = w.playerEnt[1];
  e.team[target] = 1;
  e.x[target] = Fx.of(x+16);
  e.y[target] = Fx.of(y-11);
  setCell(w,x+6,y-11,MAT.ROCK);
  e.timer[tower] = 0;
  stepBuilding(w,tower);
  expect(e.hp[target]).toBe(100);
  setCell(w,x+6,y-11,MAT.SKY);
  e.timer[tower] = 0;
  stepBuilding(w,tower);
  expect(e.hp[target]).toBe(75);
});

it('banks gold at a remote depot even outside the flag ring', () => {
  const {w,id,e,x,y} = camp();
  expect(construct(w,id,EK.DEPOT)).toBe('');
  e.x[w.teamFlag[0]] = Fx.of(x+130);
  const gold = spawn(w,EK.ITEM);
  e.item[gold]=K.GOLD;
  e.x[gold]=Fx.of(x);
  e.y[gold]=Fx.of(y);
  tickWorld(w,[NEUTRAL]);
  expect(w.gold[0]).toBe(1);
});

it('throws one live charge on a held throw input', () => {
  const {w,e} = camp();
  const cmd = [{...NEUTRAL, sel:TOOL.DYNAMITE, buttons:BTN.THROW}];
  tickWorld(w,cmd);
  expect(Math.abs(e.vx[e.kind.indexOf(EK.DYNAMITE)])).toBeGreaterThan(Fx.of(1));
  tickWorld(w,cmd);
  expect(w.stock[K.COAL]).toBe(2);
});
