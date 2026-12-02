// Screenshot staging. `?shot=<name>&seed=7` runs a scripted pilot through
// the real world rules (same step() the game uses) until a named moment,
// then main.js renders that frame. Nothing here fakes state: every point,
// life and wave on screen was earned by the simulation.

import { CONFIG } from './config.js';
import { createWorld, startGame, step, dropPowerup } from './world.js';

const C = CONFIG;
const DT = 1 / 120;

function nearestEnemy(w) {
  const p = w.player;
  let best = null, bestD = Infinity;
  for (const e of w.enemies) {
    if (e.spawnT > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return { enemy: best, dist: bestD };
}

// A competent pilot: leads its shots, kites away from crowds, sidesteps
// telegraphed lunges, and detours for powerups.
export function autopilot(w) {
  const p = w.player;
  const { enemy: target } = nearestEnemy(w);
  let aimX = p.x + Math.cos(p.angle) * 200;
  let aimY = p.y + Math.sin(p.angle) * 200;
  if (target) {
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    const lead = dist / C.bulletSpeed;
    aimX = target.x + target.vx * lead;
    aimY = target.y + target.vy * lead;
  }

  let mx = 0, my = 0;
  for (const e of w.enemies) {
    if (e.spawnT > 0) continue;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 175) {
      const weight = (175 - d) / 175;
      mx += (dx / d) * weight * 2.1;
      my += (dy / d) * weight * 2.1;
    }
    // Sidestep a dasher that is about to lunge along our line.
    if (e.type === 'dasher' && e.state === 'telegraph') {
      const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
      let diff = Math.abs(toPlayer - e.angle) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 0.35 && d < 320) {
        mx += -Math.sin(e.angle) * 2.4;
        my += Math.cos(e.angle) * 2.4;
      }
    }
  }
  // Press the attack when the field is clear: close kills pay more.
  if (target) {
    const td = Math.hypot(target.x - p.x, target.y - p.y) || 1;
    if (td > 240) { mx += (target.x - p.x) / td * 0.9; my += (target.y - p.y) / td * 0.9; }
  }
  // Powerup detour
  let puBest = null, puD = 280;
  for (const pu of w.powerups) {
    const d = Math.hypot(pu.x - p.x, pu.y - p.y);
    if (d < puD) { puD = d; puBest = pu; }
  }
  if (puBest) {
    mx += (puBest.x - p.x) / (puD || 1) * 1.5;
    my += (puBest.y - p.y) / (puD || 1) * 1.5;
  }
  // Gentle centring + wall avoidance so the pilot never corners itself.
  mx += (C.width / 2 - p.x) / C.width * 0.55;
  my += (C.height / 2 - p.y) / C.height * 0.55;
  const m = C.wall + 70;
  if (p.x < m) mx += 1.2; if (p.x > C.width - m) mx -= 1.2;
  if (p.y < m) my += 1.2; if (p.y > C.height - m) my -= 1.2;

  return { mx, my, aimX, aimY, fire: !!target };
}

// A pilot with a death wish: flies straight at the nearest hunter, no fire.
function suicidal(w) {
  const p = w.player;
  const { enemy } = nearestEnemy(w);
  if (!enemy) return { mx: 0, my: 0, aimX: p.x + 100, aimY: p.y, fire: false };
  const d = Math.hypot(enemy.x - p.x, enemy.y - p.y) || 1;
  return {
    mx: (enemy.x - p.x) / d, my: (enemy.y - p.y) / d,
    aimX: enemy.x, aimY: enemy.y, fire: false,
  };
}

// Pure flight: run from the whole pack without firing, so the field
// stays crowded while the lantern pulls clear.
function fleeing(w) {
  const p = w.player;
  const { enemy } = nearestEnemy(w);
  if (!enemy) return { mx: 0, my: 0, aimX: p.x + 100, aimY: p.y, fire: false };
  let mx = 0, my = 0;
  for (const e of w.enemies) {
    if (e.spawnT > 0) continue;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 280) { mx += (dx / d) * (280 - d) / 280 * 2; my += (dy / d) * (280 - d) / 280 * 2; }
  }
  mx += (C.width / 2 - p.x) / C.width * 0.35;
  my += (C.height / 2 - p.y) / C.height * 0.35;
  return { mx, my, aimX: enemy.x, aimY: enemy.y, fire: false };
}

function run(w, pilot, until, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds / DT);
  let input = pilot(w);
  for (let i = 0; i < maxSteps; i++) {
    input = pilot(w);
    step(w, input, DT);
    if (until(w)) break;
  }
  return input;
}

function viewOf(w, input) {
  return { mouseX: input.aimX, mouseY: input.aimY };
}

const SHOTS = {
  // COVER: mid-wave action — score top, lives corner, wave number, combo
  // meter live, several hunter types on screen at once.
  arena(seed) {
    const w = startGame(createWorld(seed));
    const typesOnScreen = (s) => new Set(s.enemies.map((e) => e.type)).size;
    run(w, autopilot, (s) =>
      s.wave >= 3 && s.enemies.length >= 8 && typesOnScreen(s) >= 3 && s.combo >= 4 && !s.banner, 120);
    // Hold for a dasher's telegraph line if one is about to show — it is
    // the game's signature "readable threat" and belongs on the cover.
    let last = autopilot(w);
    for (let i = 0; i < 120 * 2; i++) {
      last = autopilot(w);
      step(w, last, DT);
      if (w.enemies.some((e) => e.type === 'dasher' && e.state === 'telegraph') && w.enemies.length >= 6) break;
    }
    return { world: w, view: viewOf(w, last) };
  },

  // A later, denser wave caught at the moment a powerup is claimed.
  wave(seed) {
    const w = startGame(createWorld(seed));
    run(w, autopilot, (s) => s.wave >= 5 && s.enemies.length >= 8, 180);
    const p = w.player;
    dropPowerup(w, 'rapid', p.x + 46, p.y - 10);
    let picked = false;
    let last = autopilot(w);
    for (let i = 0; i < 120 * 4 && !picked; i++) {
      last = autopilot(w);
      step(w, last, DT);
      if (w.events.some((e) => e.kind === 'powerup')) picked = true;
    }
    for (let i = 0; i < 10; i++) { last = autopilot(w); step(w, last, DT); }
    return { world: w, view: viewOf(w, last) };
  },

  // Last ship, shield just shattered, hunters closing in.
  danger(seed) {
    const w = startGame(createWorld(seed));
    run(w, autopilot, (s) => s.wave >= 4 && s.enemies.length >= 7, 120);
    run(w, suicidal, (s) => s.lives <= 1 || s.mode === 'gameover', 60);
    // Rebuild a crowded field, pick up a shield, then spend it: fly into
    // a hunter and catch the break with the pack still closing in.
    const p = w.player;
    dropPowerup(w, 'shield', p.x, p.y);
    run(w, autopilot, (s) => s.player.shield && s.enemies.length >= 6, 30);
    let broke = false;
    let last = suicidal(w);
    for (let i = 0; i < 120 * 20 && !broke; i++) {
      last = suicidal(w);
      step(w, last, DT);
      if (w.events.some((e) => e.kind === 'shieldbreak')) broke = true;
    }
    // Flight until the lantern is clear of the pack but the threat is
    // still close and the shield-break flash is still on screen.
    for (let i = 0; i < 120; i++) {
      last = fleeing(w);
      step(w, last, DT);
      const { dist } = nearestEnemy(w);
      if (i > 24 && dist > 90 && w.enemies.length >= 4) break;
    }
    return { world: w, view: viewOf(w, last) };
  },

  // The run ends the honest way: three ships spent, final score on screen.
  gameover(seed) {
    const w = startGame(createWorld(seed));
    run(w, autopilot, (s) => s.wave >= 4 && s.score > 4000, 150);
    run(w, suicidal, (s) => s.mode === 'gameover', 90);
    // Let the explosion settle; land on a frame where the retry prompt shows.
    let guard = 0;
    while (guard++ < 240) {
      step(w, { mx: 0, my: 0, aimX: C.width / 2, aimY: C.height / 2, fire: false }, DT);
      if (w.time > 0 && Math.floor(w.time * 1.6) % 2 === 0 && w.particles.length < 26) break;
    }
    return { world: w, view: { mouseX: C.width / 2, mouseY: C.height / 2 } };
  },
};

export function runShot(name, seed) {
  const fn = SHOTS[name];
  if (!fn) return null;
  return fn(seed);
}

export const SHOT_NAMES = Object.keys(SHOTS);
