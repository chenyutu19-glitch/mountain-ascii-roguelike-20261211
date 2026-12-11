// World generation: a seeded mountain pass of nine connected regions (3x3),
// one quest per seed, a true clue, gear that gates danger, and a pass that
// changes on the way back once the quest is done.
import { makeRng, pick, randInt } from './rng.js';

export const W = 57;
export const H = 27;
export const REGION_NAMES = [
  'Trailhead', 'Pine Shelf', 'Goat Steps',
  'Mist Hollow', 'Old Shrine', 'Scree Field',
  'Frozen Tarn', 'Wind Gap', 'Summit Cairn',
];
const QUESTS = [
  { id: 'relic', title: 'Recover the Sun Relic', mark: '*', done: 'The Sun Relic is yours. Now get back down alive.' },
  { id: 'curse', title: 'Break the Cairn Curse', mark: '&', done: 'The curse breaks with a sound like ice. Now get back down alive.' },
  { id: 'beast', title: 'Drive out the Pass Beast', mark: 'B', done: 'The beast flees over the ridge. Now get back down alive.' },
];
const GEAR = [
  { id: 'rope', name: 'climbing rope', glyph: '/', use: 'climb scree and rockfalls' },
  { id: 'boots', name: 'spiked boots', glyph: ']', use: 'cross ice and floodwater safely' },
  { id: 'lantern', name: 'storm lantern', glyph: '(', use: 'see and fight in the mist' },
  { id: 'axe', name: 'ice axe', glyph: ')', use: 'strike harder (+2 damage)' },
];

export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / (W / 3)));
  const row = Math.min(2, Math.floor(y / (H / 3)));
  return row * 3 + col;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));
  const rooms = [];
  for (let r = 0; r < 9; r++) {
    const col = r % 3, row = Math.floor(r / 3);
    const rw = randInt(rng, 11, 15), rh = randInt(rng, 5, 7);
    const x0 = col * 19 + randInt(rng, 1, 18 - rw);
    const y0 = row * 9 + randInt(rng, 1, 8 - rh);
    rooms.push({ x0, y0, x1: x0 + rw - 1, y1: y0 + rh - 1, cx: x0 + (rw >> 1), cy: y0 + (rh >> 1) });
    for (let y = y0; y <= y0 + rh - 1; y++)
      for (let x = x0; x <= x0 + rw - 1; x++) grid[y][x] = '.';
  }
  // Connect neighbouring regions so all nine are reachable.
  const carve = (x0, y0, x1, y1) => {
    let x = x0, y = y0;
    while (x !== x1) { grid[y][x] = '.'; x += Math.sign(x1 - x); }
    while (y !== y1) { grid[y][x] = '.'; y += Math.sign(y1 - y); }
    grid[y][x] = '.';
  };
  for (let r = 0; r < 9; r++) {
    if (r % 3 < 2) carve(rooms[r].cx, rooms[r].cy, rooms[r + 1].cx, rooms[r + 1].cy);
    if (r < 6) carve(rooms[r].cx, rooms[r].cy, rooms[r + 3].cx, rooms[r + 3].cy);
  }
  // Terrain that gear gates: scree (rope), ice (boots), mist (lantern).
  const scatter = (region, glyph, n) => {
    const room = rooms[region];
    for (let i = 0; i < n; i++) {
      const x = randInt(rng, room.x0, room.x1), y = randInt(rng, room.y0, room.y1);
      if (grid[y][x] === '.') grid[y][x] = glyph;
    }
  };
  scatter(5, '^', 16); scatter(6, '~', 16); scatter(3, '%', 16); scatter(7, '^', 8);
  const quest = pick(rng, QUESTS);
  const questRoom = rooms[8];
  const free = (room) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = randInt(rng, room.x0, room.x1), y = randInt(rng, room.y0, room.y1);
      if (grid[y][x] === '.') return { x, y };
    }
    return { x: room.cx, y: room.cy };
  };
  const questPos = free(questRoom);
  grid[questPos.y][questPos.x] = quest.mark;
  const gearSpots = GEAR.map((g, i) => {
    const pos = free(rooms[[1, 2, 4, 6][i]]);
    grid[pos.y][pos.x] = g.glyph;
    return { ...g, ...pos, taken: false };
  });
  const clueRegion = REGION_NAMES[8];
  const clue = `A weathered sign tells the truth: "${quest.title} — it waits at the ${clueRegion}, ` +
    `past scree, ice and mist. Take gear before you climb."`;
  const foes = [];
  const foeKinds = [
    { glyph: 'g', name: 'scree goblin', hp: 6, dmg: 2 },
    { glyph: 'w', name: 'pass wolf', hp: 5, dmg: 3 },
    { glyph: 't', name: 'tarn troll', hp: 10, dmg: 3 },
  ];
  for (let r = 1; r < 9; r++) {
    const kind = foeKinds[r % 3];
    const pos = free(rooms[r]);
    foes.push({ ...kind, ...pos, maxHp: kind.hp, windup: false, alive: true });
  }
  return {
    seed, grid, rooms, quest, questPos, gearSpots, clue, foes,
    start: { x: rooms[0].cx, y: rooms[0].cy },
    changed: false,
  };
}

// After the quest, the pass changes: rockfall blocks the old corridor and
// meltwater floods the tarn path, so the way back is not the way up.
export function changePass(world) {
  world.changed = true;
  const rng = makeRng(world.seed * 7 + 1);
  let placed = 0;
  for (let y = 1; y < H - 1 && placed < 26; y++) {
    for (let x = 1; x < W - 1 && placed < 26; x++) {
      if (world.grid[y][x] === '.' && rng() < 0.06 && regionAt(x, y) !== 8 && regionAt(x, y) !== 0) {
        world.grid[y][x] = placed % 2 ? 'R' : '~';
        placed++;
      }
    }
  }
  return placed;
}
