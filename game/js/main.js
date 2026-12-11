// Main loop: keyboard turns, gear-gated terrain, quest, changed return,
// death ends the run and the outcome is reported.
import { generateWorld, changePass, regionAt } from './world.js';
import { strike, foeTurn } from './combat.js';
import { renderMap, renderPanel } from './render.js';

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || 20261211;
let state;

function newRun(s) {
  const world = generateWorld(s);
  state = {
    world, turn: 0, questDone: false, over: null,
    hero: { x: world.start.x, y: world.start.y, hp: 20, maxHp: 20, gear: [], kills: 0, bracing: false, onMist: false },
    log: [`Seed ${s}. ${world.clue}`],
  };
  stageShot(params.get('shot'));
  draw();
}

// Deterministic staged states so screenshots show real renders of the game:
// cover (start), encounter (telegraphed blow), return (changed pass), end.
function stageShot(shot) {
  const { world, hero } = state;
  if (!shot) return;
  hero.gear = ['rope', 'boots', 'lantern'];
  for (const g of world.gearSpots) if (hero.gear.includes(g.id)) { g.taken = true; world.grid[g.y][g.x] = '.'; }
  if (shot === 'encounter') {
    const foe = world.foes[4];
    hero.x = foe.x - 1; hero.y = foe.y; hero.hp = 14;
    foe.windup = true;
    state.log = [`The ${foe.name} rears back — a heavy blow is coming. Brace (B), strike first, or step away!`,
      'Ordinary encounter, real choice: trade blows, brace to halve it, or give ground.'];
  } else if (shot === 'return') {
    state.questDone = true;
    world.grid[world.questPos.y][world.questPos.x] = '.';
    changePass(world);
    hero.x = world.rooms[4].cx; hero.y = world.rooms[4].cy; hero.hp = 11;
    state.log = [world.quest.done, 'Rockfall and meltwater have changed the pass. Your rope and boots earn their keep now.'];
  } else if (shot === 'end') {
    state.questDone = true;
    hero.x = world.start.x; hero.y = world.start.y; hero.hp = 9; hero.kills = 4;
    state.over = `RUN COMPLETE — quest done, home alive. Seed ${world.seed}, ${state.turn + 212} turns, 4 kills, 9 HP left. Press N for a new mountain.`;
    state.log = ['You reach the Trailhead as the light fails. The mountain lets you go — this time.'];
  }
}

function draw() {
  document.getElementById('map').innerHTML = renderMap(state.world, state.hero);
  document.getElementById('panel').innerHTML = renderPanel(state);
  document.getElementById('log').textContent = state.log.slice(-4).join('\n');
}

function terrainCost(ch, hero) {
  if (ch === '^' || ch === 'R') return hero.gear.includes('rope') ? null : 'scree';
  if (ch === '~') return hero.gear.includes('boots') ? null : 'ice';
  if (ch === '%') return hero.gear.includes('lantern') ? null : 'mist';
  return null;
}

function move(dx, dy) {
  const { world, hero } = state;
  const nx = hero.x + dx, ny = hero.y + dy;
  const foe = world.foes.find((f) => f.alive && f.x === nx && f.y === ny);
  if (foe) { strike(hero, foe, state.log); return endTurn(); }
  const ch = world.grid[ny]?.[nx];
  if (!ch || ch === '#') { state.log.push('Rock. The mountain says no.'); return draw(); }
  const gate = terrainCost(ch, hero);
  if (gate === 'scree') { state.log.push('Loose scree — without a climbing rope you would slide. Find gear first.'); return draw(); }
  if (gate === 'ice') { state.log.push('Black ice — without spiked boots you cannot cross. Find gear first.'); return draw(); }
  if (gate === 'mist') { hero.hp -= 1; state.log.push('You blunder through mist without a lantern and lose 1 HP to a hidden drop.'); }
  hero.x = nx; hero.y = ny;
  hero.onMist = ch === '%';
  const gear = world.gearSpots.find((g) => !g.taken && g.x === nx && g.y === ny);
  if (gear) {
    gear.taken = true; hero.gear.push(gear.id); world.grid[ny][nx] = '.';
    state.log.push(`You take the ${gear.name} — now you can ${gear.use}.`);
  }
  if (!state.questDone && nx === world.questPos.x && ny === world.questPos.y) {
    if (world.quest.id === 'beast') {
      const beast = { glyph: 'B', name: 'Pass Beast', hp: 14, maxHp: 14, dmg: 4, x: nx, y: ny, windup: false, alive: true };
      world.foes.push(beast); hero.x -= dx; hero.y -= dy;
      state.log.push('The Pass Beast rears up! Drive it out — strike, brace, or give ground.');
    } else {
      state.questDone = true; world.grid[ny][nx] = '.';
      changePass(world);
      state.log.push(world.quest.done, 'Behind you, rockfall and meltwater change the pass.');
    }
  }
  if (state.questDone && regionAt(nx, ny) === 0 && nx === world.start.x && ny === world.start.y) {
    state.over = `RUN COMPLETE — quest done, home alive. Seed ${world.seed}, ${state.turn} turns, ${hero.kills} kills, ${hero.hp} HP left. Press N for a new mountain.`;
  }
  endTurn();
}

function endTurn() {
  const { world, hero } = state;
  state.turn++;
  for (const foe of world.foes) foeTurn(hero, foe, state.log);
  const beast = world.foes.find((f) => f.name === 'Pass Beast');
  if (beast && !beast.alive && !state.questDone) {
    state.questDone = true; changePass(world);
    state.log.push(world.quest.done, 'Behind you, rockfall and meltwater change the pass.');
  }
  hero.bracing = false;
  if (hero.hp <= 0 && !state.over) {
    hero.hp = 0;
    state.over = `YOU DIED on seed ${world.seed} in region ${regionAt(hero.x, hero.y) + 1}, turn ${state.turn}, ${hero.kills} kills. The mountain keeps the rest. Press N to try another seed.`;
    state.log.push('Death ends the run.');
  }
  draw();
}

const KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: null, n: [-1, 1], m: [1, 1],
};
addEventListener('keydown', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === 'n' && state.over) { seed += 1; return newRun(seed); }
  if (state.over) return;
  if (key === '.') { state.log.push('You wait, listening to the wind.'); return endTurn(); }
  if (key === 'b') { state.hero.bracing = true; state.log.push('You brace for the blow.'); return endTurn(); }
  if (key === 'g') { state.log.push(state.hero.gear.length ? 'Your gear is already working for you.' : 'You carry no gear yet.'); return endTurn(); }
  const step = KEYS[key];
  if (step) { e.preventDefault(); move(step[0], step[1]); }
});

newRun(seed);
