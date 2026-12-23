import { equipped, forge, GEAR, hasFoundry, RECIPES } from '../sim/forge';
import { MAX_PLAYERS } from '../data/config';
import { CHUNK_KIND_COUNT, CHUNK_NAMES } from '../data/materials';
import { canAfford, type Cost } from '../sim/build';
import { construct, hire, HIRE, ORDER, PROJECTS } from '../sim/settlement';
import { EK, type World } from '../sim/world';
import type { GameOverlay } from './gameui';

const names = ['Pip', 'Fern', 'Bram', 'Ivy', 'Ash', 'Flint', 'Moss', 'Reed'];
const jobs = ['Control', 'Auto', 'Hold', 'Wood', 'Coal', 'Ore', 'Gold'];
const plans: [number, string, string][] = [
  [EK.DEPOT, 'Depot', 'Bank cargo nearby'],
  [EK.PUMP, 'Pump', 'Drain nearby water'],
  [EK.TOWER, 'Tower', 'Fire at exposed rivals'],
];

function costText(cost: Cost[]): string {
  return cost.map(c => c.n + ' ' + CHUNK_NAMES[c.kind].toLowerCase()).join(' + ');
}

export function crewPanel(ui: GameOverlay, w: World, you: number,
  resume: (player: number, message?: string) => void): void {
  const team = w.playerTeam[you];
  const e = w.ents;
  const stock = CHUNK_NAMES.map((n, k) => n + ' ' + w.stock[team * CHUNK_KIND_COUNT + k]).join(' · ');
  const card = ui.showBanner(`
    <div class="crewPanel">
      <div class="row"><h2>Crew</h2><button id="forgeTab">Forge</button><button class="primary" id="closeCrew">Resume</button></div>
      <p>${stock}</p>
      <div class="crewGrid">
        <section id="roster"></section>
        <section id="plans"><strong>Build at ${names[you]}’s feet</strong></section>
      </div>
      <section id="forgeList" hidden></section>
      <div role="status">Foundry · 4 wood via TOOL or key 4. Smelt one ore and one coal into metal.</div>
    </div>`);
  const message = card.querySelector<HTMLElement>('[role=status]')!;
  const list = card.querySelector<HTMLElement>('#forgeList')!;
  const grid = card.querySelector<HTMLElement>('.crewGrid')!;
  const tab = card.querySelector<HTMLButtonElement>('#forgeTab')!;
  const ready = hasFoundry(w, team);
  tab.onclick = () => {
    list.hidden = !list.hidden;
    grid.style.display = list.hidden ? '' : 'none';
    tab.textContent = list.hidden ? 'Forge' : 'Roster';
    message.textContent = list.hidden ? 'Choose a job or take control of a miner.'
      : ready ? 'Upgrades apply to the whole crew. Spending gold keeps your score.'
      : 'Build a foundry first. Select TOOL → Foundry or press 4, then build on flat ground for 4 wood.';
  };
  const gear: [number, string, string][] = [
    [GEAR.PICKS, 'Steel picks', 'Double digging power'],
    [GEAR.AIR, 'Air tanks', 'Twice as long underwater'],
    [GEAR.ARMOR, 'Armor', 'Reduce combat damage by a quarter'],
  ];
  for (const [bit, title, effect] of gear) {
    const button = document.createElement('button');
    const owned = equipped(w, team, bit);
    button.innerHTML = title + ' · ' + (owned ? 'Equipped' : costText(RECIPES[bit])) + '<small>' + effect + '</small>';
    button.disabled = owned || !ready || !canAfford(w, team, RECIPES[bit]);
    button.onclick = () => {
      if (forge(w, team, bit)) resume(you, title + ' equipped for the crew');
    };
    list.appendChild(button);
  }
  const roster = card.querySelector<HTMLElement>('#roster')!;
  const plansEl = card.querySelector<HTMLElement>('#plans')!;
  card.querySelector<HTMLButtonElement>('#closeCrew')!.onclick = () => resume(you);
  for (let p = 0; p < w.playerCount; p++) {
    if (w.playerTeam[p] !== team) continue;
    const id = w.playerEnt[p];
    const row = document.createElement('div');
    row.className = 'miner';
    const held = id >= 0 ? e.carry[id] : -1;
    const text = id < 0 ? 'Returning' : e.hp[id] + ' HP' + (held < 0 ? '' : ' · ' + CHUNK_NAMES[e.item[held]]);
    row.innerHTML = `<button>${names[p]}<small>${text}</small></button>`;
    const button = row.querySelector('button')!;
    if (p === you) {
      button.className = 'primary';
      button.disabled = true;
      row.insertAdjacentHTML('beforeend', '<strong>Playing</strong>');
    } else {
      button.disabled = id < 0;
      button.onclick = () => {
        w.isBot[you] = ORDER.HOLD;
        w.isBot[p] = ORDER.MANUAL;
        resume(p, names[p] + ' selected · ' + names[you] + ' holding');
      };
      const select = document.createElement('select');
      select.setAttribute('aria-label', names[p] + ' assignment');
      for (let j = 1; j < jobs.length; j++) select.add(new Option(jobs[j], String(j)));
      select.value = String(w.isBot[p]);
      select.onchange = () => {
        w.isBot[p] = Number(select.value);
        message.textContent = names[p] + ' · ' + jobs[w.isBot[p]];
      };
      row.appendChild(select);
    }
    roster.appendChild(row);
  }
  const recruit = document.createElement('button');
  recruit.textContent = w.playerCount >= MAX_PLAYERS ? 'Crew full' : 'Recruit · ' + costText(HIRE);
  recruit.disabled = w.playerCount >= MAX_PLAYERS || !canAfford(w, team, HIRE);
  recruit.onclick = () => {
    if (hire(w, team)) resume(you, names[w.playerCount - 1] + ' joined at the flag. Assign a job in Crew.');
  };
  roster.appendChild(recruit);
  roster.insertAdjacentHTML('beforeend', '<small>Tap a name to take control. Choose a job for each teammate.</small>');
  for (const [kind, title, tip] of plans) {
    const button = document.createElement('button');
    button.innerHTML = title + ' · ' + costText(PROJECTS[kind]) + '<small>' + tip + '</small>';
    button.disabled = !canAfford(w, team, PROJECTS[kind]) || w.playerEnt[you] < 0;
    button.onclick = () => {
      const error = construct(w, w.playerEnt[you], kind);
      if (error) message.textContent = error;
      else resume(you, title + ' built');
    };
    plansEl.appendChild(button);
  }
}
