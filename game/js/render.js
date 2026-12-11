// Rendering: the ASCII map plus a panel that names the seed, region, quest,
// clue and gear, so the whole run reads at a glance (and in screenshots).
import { REGION_NAMES, regionAt } from './world.js';

const COLORS = {
  '@': '#ffd75f', '#': '#4a5a6a', '.': '#8fa3b8', '^': '#c9a86a', '~': '#6ab8d6',
  '%': '#b8a6d9', 'R': '#e06c75', '*': '#ffe27a', '&': '#ffe27a', 'B': '#e06c75',
  'g': '#98c379', 'w': '#d8e2ea', 't': '#e0a36c',
};

export function renderMap(world, hero) {
  const rows = world.grid.map((row) => row.slice());
  for (const foe of world.foes) if (foe.alive) rows[foe.y][foe.x] = foe.glyph;
  rows[hero.y][hero.x] = '@';
  return rows.map((row) => row.map((ch) => {
    const color = COLORS[ch] || '#f0c674';
    return `<span style="color:${color}">${ch}</span>`;
  }).join('')).join('\n');
}

export function renderPanel(state) {
  const { world, hero } = state;
  const region = regionAt(hero.x, hero.y);
  const gear = hero.gear.length
    ? world.gearSpots.filter((g) => hero.gear.includes(g.id))
        .map((g) => `${g.glyph} ${g.name} (${g.use})`).join('<br>')
    : 'none yet — gear gates the danger ahead';
  const questState = state.questDone
    ? '<span class="good">done — return to the Trailhead (region 1) alive</span>'
    : 'not yet — it waits at the Summit Cairn (region 9)';
  const hpClass = hero.hp <= 6 ? 'bad' : 'good';
  let html = `<b>Seed</b> ${world.seed} &nbsp; <b>Turn</b> ${state.turn}<br>` +
    `<b>Region</b> ${region + 1} of 9 — ${REGION_NAMES[region]}<br>` +
    `<b>Quest</b> ${world.quest.title}: ${questState}<br>` +
    `<b>Clue</b> ${world.clue}<br>` +
    `<b>HP</b> <span class="${hpClass}">${hero.hp}/${hero.maxHp}</span> &nbsp; <b>Kills</b> ${hero.kills}<br>` +
    `<b>Gear</b><br>${gear}<br>` +
    `<b>Legend</b> @ you · # rock · ^ scree (rope) · ~ ice/flood (boots) · % mist (lantern) · R rockfall<br>` +
    `g goblin · w wolf · t troll · ${world.quest.mark} quest`;
  if (world.changed) html += '<br><span class="bad">The pass has changed: rockfall (R) and meltwater (~) block the old way down.</span>';
  if (state.over) html += `<br><b>${state.over}</b>`;
  return html;
}
