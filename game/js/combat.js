// Combat: ordinary encounters are a real tactical choice. Foes telegraph a
// heavy blow (windup); you may strike, brace (halve it), spend a turn using
// gear, or step away and let the blow whiff. Gear changes the maths.
export function playerDamage(hero) {
  return 3 + (hero.gear.includes('axe') ? 2 : 0);
}

export function strike(hero, foe, log) {
  const dmg = playerDamage(hero);
  foe.hp -= dmg;
  log.push(`You strike the ${foe.name} for ${dmg}. (${Math.max(0, foe.hp)}/${foe.maxHp} HP)`);
  if (foe.hp <= 0) {
    foe.alive = false;
    hero.kills++;
    log.push(`The ${foe.name} falls. The pass is quieter.`);
  }
}

export function foeTurn(hero, foe, log) {
  if (!foe.alive) return;
  const dist = Math.abs(foe.x - hero.x) + Math.abs(foe.y - hero.y);
  if (dist > 6) return;
  if (dist > 1) {
    // Step toward the hero; a winding-up foe holds its ground instead.
    if (!foe.windup) {
      if (foe.x !== hero.x) foe.x += Math.sign(hero.x - foe.x);
      else foe.y += Math.sign(hero.y - foe.y);
    }
    return;
  }
  if (!foe.windup) {
    foe.windup = true;
    log.push(`The ${foe.name} rears back — a heavy blow is coming. Brace (B), strike first, or step away!`);
    return;
  }
  foe.windup = false;
  let dmg = foe.dmg + 2;
  if (hero.bracing) {
    dmg = Math.ceil(dmg / 2);
    log.push(`You brace behind your pack. The blow lands for only ${dmg}.`);
  } else if (hero.gear.includes('lantern') && hero.onMist) {
    dmg = Math.max(1, dmg - 2);
    log.push(`Lantern-light spoils its aim. The blow lands for ${dmg}.`);
  } else {
    log.push(`The ${foe.name}'s heavy blow lands for ${dmg}!`);
  }
  hero.hp -= dmg;
}
