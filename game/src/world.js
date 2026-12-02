// LUMEN DRIFT — the whole game as pure logic.
// No DOM, no canvas, no clock, no Math.random: state in, state out.
// render.js draws this state; sound.js listens to its events; the Node
// test-suite drives it directly. One rule to learn in ten seconds:
// shoot the shapes before they touch your lantern — close kills pay more.

import { CONFIG, ENEMIES, POWERUPS, POWERUP_WEIGHTS, waveMix } from './config.js';
import { makeRng } from './random.js';

const C = CONFIG;
const TAU = Math.PI * 2;

export function multiplierFor(combo) {
  return Math.min(C.maxMultiplier, 1 + Math.floor(combo / C.comboPerTier));
}

function causeText(type) {
  switch (type) {
    case 'dasher': return 'Lunged by a Dasher';
    case 'splitter': return 'Crushed by a Splitter';
    case 'shard': return 'Sliced by a Shard';
    case 'orbiter': return 'Struck by an Orbiter';
    default: return 'Ram by a Chaser';
  }
}

export function createWorld(seed = 7) {
  const w = {
    seed,
    rng: makeRng(seed),
    mode: 'title', // title | playing | paused | gameover
    time: 0,
    score: 0,
    lives: C.startLives,
    wave: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    player: null,
    bullets: [],
    enemies: [],
    particles: [],
    powerups: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    wavePhase: 'combat', // combat | clear
    phaseTimer: 0,
    banner: null, // { text, sub, t, total }
    shake: 0,
    flash: 0,
    deathCause: '',
    finalScore: 0,
    events: [],
    nextId: 1,
    stats: { shots: 0, hits: 0, grazes: 0, pointBlanks: 0, bombs: 0 },
  };
  w.player = freshPlayer(w);
  return w;
}

function freshPlayer(w) {
  return {
    x: C.width / 2, y: C.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, radius: C.playerRadius,
    alive: true, invuln: 0, fireCd: 0, rapidT: 0, shield: false,
    trailT: 0,
  };
}

export function startGame(w) {
  const seed = w.seed;
  const fresh = createWorld(seed);
  Object.assign(w, fresh);
  w.mode = 'playing';
  beginWave(w, 1);
  return w;
}

export function restart(w) {
  return startGame(w);
}

export function togglePause(w) {
  if (w.mode === 'playing') w.mode = 'paused';
  else if (w.mode === 'paused') w.mode = 'playing';
  return w.mode;
}

export function beginWave(w, n) {
  w.wave = n;
  w.wavePhase = 'combat';
  w.phaseTimer = 0;
  const count = C.waveBaseCount + C.waveCountPerWave * (n - 1);
  const mix = waveMix(n);
  w.spawnQueue = [];
  for (let i = 0; i < count; i++) w.spawnQueue.push(w.rng.weighted(mix));
  w.spawnTimer = 0.35; // first shape arrives quickly
  w.banner = { text: `WAVE ${n}`, sub: waveSubtitle(n), t: C.waveBannerTime, total: C.waveBannerTime };
  w.events.push({ kind: 'wave', wave: n });
}

function waveSubtitle(n) {
  if (n === 1) return 'Shoot the shapes. Close kills pay more.';
  if (n === 2) return 'Dashers flash before they lunge.';
  if (n === 3) return 'Splitters burst into shards.';
  if (n === 4) return 'Orbiters circle, then strike.';
  if (n % 5 === 0) return 'The dark thickens.';
  return 'Hold the light.';
}

function speedScale(w) {
  return Math.min(1.85, 1 + (w.wave - 1) * C.enemySpeedPerWave);
}

function spawnInterval(w) {
  return Math.max(C.spawnIntervalFloor, C.spawnIntervalStart - (w.wave - 1) * C.spawnIntervalDecay);
}

export function spawnEnemy(w, type, x, y) {
  const def = ENEMIES[type];
  const e = {
    id: w.nextId++,
    type, x, y, vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp, radius: def.radius,
    angle: 0, state: 'stalk', stateT: 0,
    grazed: false, flashT: 0, spawnT: 0.35,
    orbitDir: w.rng.chance(0.5) ? 1 : -1,
    orbitR: def.orbitRadius || 0,
    orbitA: w.rng.range(0, TAU),
    tightenT: 0, wobble: w.rng.range(0, TAU),
  };
  if (type === 'dasher') e.stateT = def.stalkTime * w.rng.range(0.7, 1.2);
  w.enemies.push(e);
  burst(w, x, y, def.color, 6, 60, 0.3);
  return e;
}

function spawnFromQueue(w) {
  const type = w.spawnQueue.shift();
  const p = w.player;
  // Try a few edge points, keep the one farthest from the player.
  let best = null, bestD = -1;
  for (let i = 0; i < 8; i++) {
    const side = w.rng.int(0, 3);
    const m = C.wall + 30;
    let x, y;
    if (side === 0) { x = w.rng.range(m, C.width - m); y = m; }
    else if (side === 1) { x = w.rng.range(m, C.width - m); y = C.height - m; }
    else if (side === 2) { x = m; y = w.rng.range(m, C.height - m); }
    else { x = C.width - m; y = w.rng.range(m, C.height - m); }
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > bestD) { bestD = d; best = { x, y }; }
    if (d >= C.spawnMinPlayerDist) break;
  }
  spawnEnemy(w, type, best.x, best.y);
}

export function dropPowerup(w, type, x, y) {
  const pu = {
    id: w.nextId++, type, x, y,
    vx: w.rng.range(-24, 24), vy: w.rng.range(-24, 24),
    life: C.powerupLife, bob: w.rng.range(0, TAU),
  };
  w.powerups.push(pu);
  return pu;
}

function rollDrop(w, e) {
  const chance = e.type === 'shard' ? C.shardDropChance : C.dropChance;
  if (!w.rng.chance(chance)) return;
  const weights = { ...POWERUP_WEIGHTS };
  if (w.lives >= C.maxLives) weights.life = 0;
  if (w.player.shield) weights.shield = Math.floor(weights.shield / 3);
  dropPowerup(w, w.rng.weighted(weights), e.x, e.y);
}

function burst(w, x, y, color, n, speed, life) {
  for (let i = 0; i < n; i++) {
    const a = w.rng.range(0, TAU);
    const s = speed * w.rng.range(0.25, 1);
    w.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * w.rng.range(0.5, 1.15), maxLife: life,
      size: w.rng.range(1.6, 3.6), color, drag: 2.6,
    });
  }
}

function floater(w, x, y, text, color, size = 17) {
  w.floaters.push({ x, y, text, color, size, life: 1.05, maxLife: 1.05 });
}

function addScore(w, pts, x, y, label, color) {
  w.score += pts;
  if (label) floater(w, x, y, label, color || '#ffffff');
}

function killEnemy(w, e, byBomb) {
  const def = ENEMIES[e.type];
  const p = w.player;
  w.kills++;
  burst(w, e.x, e.y, def.color, e.type === 'splitter' ? 22 : 14, 210, C.particleLife);
  if (byBomb) {
    addScore(w, C.bombPointsPerKill, e.x, e.y - 10, `+${C.bombPointsPerKill}`, '#ffb3ba');
  } else {
    w.combo++;
    w.comboTimer = C.comboWindow;
    if (w.combo > w.bestCombo) w.bestCombo = w.combo;
    const mult = multiplierFor(w.combo);
    let pts = def.score * mult;
    const dist = Math.hypot(e.x - p.x, e.y - p.y);
    const pointBlank = dist < C.pointBlankRange;
    if (pointBlank) {
      const bonus = Math.round(pts * C.pointBlankBonus);
      pts += bonus;
      w.stats.pointBlanks++;
      addScore(w, pts, e.x, e.y - 12, `POINT-BLANK +${pts}`, '#ffd60a');
    } else {
      addScore(w, pts, e.x, e.y - 12, `+${pts}`, '#ffffff');
    }
    if (mult > 1 && w.combo % C.comboPerTier === 0) {
      floater(w, p.x, p.y - 30, `COMBO x${mult}`, '#4cc9f0', 20);
    }
    rollDrop(w, e);
  }
  if (e.type === 'splitter') {
    for (let i = 0; i < def.shards; i++) {
      const a = (i / def.shards) * TAU + w.rng.range(-0.4, 0.4);
      const s = spawnEnemy(w, 'shard', e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10);
      s.spawnT = 0.12;
      s.vx = Math.cos(a) * 190;
      s.vy = Math.sin(a) * 190;
    }
  }
  w.events.push({ kind: 'kill', x: e.x, y: e.y, type: e.type });
  e.dead = true;
}

function playerDeath(w, killerType) {
  const p = w.player;
  w.lives--;
  w.deathCause = causeText(killerType);
  w.combo = 0;
  w.comboTimer = 0;
  w.shake = Math.max(w.shake, C.shakeOnDeath);
  w.flash = 1;
  burst(w, p.x, p.y, '#ffd60a', 34, 300, 0.8);
  burst(w, p.x, p.y, '#ffffff', 16, 180, 0.6);
  w.events.push({ kind: 'death', cause: w.deathCause, lives: w.lives });
  if (w.lives <= 0) {
    w.mode = 'gameover';
    w.finalScore = w.score;
    p.alive = false;
    w.events.push({ kind: 'gameover', score: w.score, wave: w.wave });
    return;
  }
  // Respawn at centre with breathing room: sweep nearby hunters away.
  p.x = C.width / 2; p.y = C.height / 2; p.vx = 0; p.vy = 0;
  p.invuln = C.respawnInvuln;
  p.rapidT = 0;
  for (const e of w.enemies) {
    if (Math.hypot(e.x - p.x, e.y - p.y) < C.deathClearRadius) {
      burst(w, e.x, e.y, ENEMIES[e.type].color, 8, 140, 0.4);
      e.dead = true;
    }
  }
  floater(w, p.x, p.y - 44, 'SHIP LOST', '#ff5964', 24);
}

function applyPowerup(w, pu) {
  const p = w.player;
  const def = POWERUPS[pu.type];
  w.events.push({ kind: 'powerup', type: pu.type, x: pu.x, y: pu.y });
  floater(w, p.x, p.y - 56, def.label, def.color, 21);
  burst(w, pu.x, pu.y, def.color, 12, 130, 0.45);
  if (pu.type === 'rapid') p.rapidT = C.rapidDuration;
  else if (pu.type === 'shield') p.shield = true;
  else if (pu.type === 'life') w.lives = Math.min(C.maxLives, w.lives + 1);
  else if (pu.type === 'bomb') {
    w.stats.bombs++;
    w.shake = Math.max(w.shake, C.shakeOnBomb);
    w.flash = Math.max(w.flash, 0.35);
    w.events.push({ kind: 'bomb', x: p.x, y: p.y });
    for (const e of [...w.enemies]) if (!e.dead && e.spawnT <= 0) killEnemy(w, e, true);
  }
}

// --- per-type steering -------------------------------------------------

function steerToward(e, tx, ty, speed, dt, turn = 7) {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const k = 1 - Math.exp(-turn * dt);
  e.vx += ((dx / d) * speed - e.vx) * k;
  e.vy += ((dy / d) * speed - e.vy) * k;
  e.angle = Math.atan2(e.vy, e.vx);
}

function updateEnemy(w, e, dt) {
  const def = ENEMIES[e.type];
  const p = w.player;
  const scale = speedScale(w);
  if (e.flashT > 0) e.flashT -= dt;
  if (e.spawnT > 0) { e.spawnT -= dt; return; }

  if (e.type === 'chaser') {
    steerToward(e, p.x, p.y, def.speed * scale, dt);
  } else if (e.type === 'shard') {
    const wob = Math.sin(w.time * 7 + e.wobble) * 26;
    const a = Math.atan2(p.y - e.y, p.x - e.x) + Math.PI / 2;
    steerToward(e, p.x + Math.cos(a) * wob, p.y + Math.sin(a) * wob, def.speed * scale, dt, 9);
  } else if (e.type === 'splitter') {
    steerToward(e, p.x, p.y, def.speed * scale, dt, 4);
    e.angle += dt * 1.4;
  } else if (e.type === 'dasher') {
    e.stateT -= dt;
    if (e.state === 'stalk') {
      steerToward(e, p.x, p.y, def.speed * scale, dt, 5);
      if (e.stateT <= 0) {
        e.state = 'telegraph';
        e.stateT = def.telegraphTime;
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx *= 0.15; e.vy *= 0.15;
        w.events.push({ kind: 'telegraph', x: e.x, y: e.y });
      }
    } else if (e.state === 'telegraph') {
      // Locked aim: the flash is the warning, the line is the promise.
      e.vx *= Math.exp(-8 * dt); e.vy *= Math.exp(-8 * dt);
      if (e.stateT <= 0) {
        e.state = 'lunge';
        e.stateT = def.lungeTime;
        e.vx = Math.cos(e.angle) * def.lungeSpeed * scale;
        e.vy = Math.sin(e.angle) * def.lungeSpeed * scale;
        w.events.push({ kind: 'lunge', x: e.x, y: e.y });
      }
    } else if (e.state === 'lunge') {
      if (e.stateT <= 0) { e.state = 'recover'; e.stateT = def.recoverTime; }
    } else { // recover
      steerToward(e, p.x, p.y, def.speed * 0.45 * scale, dt, 3);
      if (e.stateT <= 0) { e.state = 'stalk'; e.stateT = def.stalkTime * w.rng.range(0.8, 1.25); }
    }
  } else if (e.type === 'orbiter') {
    if (e.state === 'strike') {
      e.stateT -= dt;
      if (e.stateT <= 0) { e.state = 'stalk'; e.orbitR = def.orbitRadius; e.tightenT = 0; }
    } else {
      e.orbitA += e.orbitDir * def.orbitSpeed * dt * (def.orbitRadius / Math.max(60, e.orbitR));
      e.tightenT += dt;
      if (e.tightenT >= def.tightenEvery) {
        e.tightenT = 0;
        e.orbitR = Math.max(def.minOrbit, e.orbitR - def.tightenBy);
        if (e.orbitR <= def.minOrbit) {
          e.state = 'strike';
          e.stateT = 0.5;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.vx = Math.cos(a) * 330 * scale;
          e.vy = Math.sin(a) * 330 * scale;
          e.angle = a;
          w.events.push({ kind: 'lunge', x: e.x, y: e.y });
        }
      }
      if (e.state !== 'strike') {
        const tx = p.x + Math.cos(e.orbitA) * e.orbitR;
        const ty = p.y + Math.sin(e.orbitA) * e.orbitR;
        steerToward(e, tx, ty, def.speed * scale * 1.6, dt, 6);
      }
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  const m = C.wall + e.radius;
  e.x = Math.max(m, Math.min(C.width - m, e.x));
  e.y = Math.max(m, Math.min(C.height - m, e.y));
}

// --- main step -----------------------------------------------------------

export function step(w, input, dt) {
  w.events.length = 0;
  if (!(dt > 0)) return w;
  dt = Math.min(dt, 1 / 20);
  w.time += dt;

  // Ambient systems run in every mode so title/game-over screens breathe.
  updateParticles(w, dt);
  updateFloaters(w, dt);
  w.shake *= Math.exp(-6 * dt);
  if (w.shake < 0.05) w.shake = 0;
  w.flash = Math.max(0, w.flash - dt * 1.7);
  if (w.banner) { w.banner.t -= dt; if (w.banner.t <= 0) w.banner = null; }

  if (w.mode !== 'playing') return w;

  const p = w.player;

  // Combo decay
  if (w.comboTimer > 0) {
    w.comboTimer -= dt;
    if (w.comboTimer <= 0) w.combo = 0;
  }

  // Wave flow
  if (w.wavePhase === 'combat') {
    if (w.spawnQueue.length > 0) {
      w.spawnTimer -= dt;
      if (w.spawnTimer <= 0) {
        spawnFromQueue(w);
        w.spawnTimer = spawnInterval(w);
      }
    } else if (w.enemies.length === 0) {
      const bonus = C.waveClearBonusPerWave * w.wave;
      w.score += bonus;
      w.wavePhase = 'clear';
      w.phaseTimer = C.waveBannerTime;
      w.banner = { text: 'WAVE CLEAR', sub: `Bonus +${bonus}`, t: C.waveBannerTime, total: C.waveBannerTime };
      w.events.push({ kind: 'waveclear', wave: w.wave, bonus });
    }
  } else {
    w.phaseTimer -= dt;
    if (w.phaseTimer <= 0) beginWave(w, w.wave + 1);
  }

  // Player movement — velocity chases the input direction hard, so a key
  // press moves the ship in the same frame it is read.
  let mx = input.mx || 0, my = input.my || 0;
  const mlen = Math.hypot(mx, my);
  if (mlen > 1) { mx /= mlen; my /= mlen; }
  const k = 1 - Math.exp(-16 * dt);
  p.vx += (mx * C.playerSpeed - p.vx) * k;
  p.vy += (my * C.playerSpeed - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const pm = C.wall + p.radius;
  p.x = Math.max(pm, Math.min(C.width - pm, p.x));
  p.y = Math.max(pm, Math.min(C.height - pm, p.y));
  p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.rapidT > 0) p.rapidT -= dt;

  // Engine trail
  p.trailT -= dt;
  if (p.trailT <= 0 && mlen > 0.1) {
    p.trailT = 0.03;
    w.particles.push({
      x: p.x - Math.cos(p.angle) * 10, y: p.y - Math.sin(p.angle) * 10,
      vx: -p.vx * 0.25 + w.rng.range(-12, 12), vy: -p.vy * 0.25 + w.rng.range(-12, 12),
      life: 0.32, maxLife: 0.32, size: 2.4, color: '#ffb703', drag: 3,
    });
  }

  // Firing
  p.fireCd -= dt;
  if (input.fire && p.fireCd <= 0) {
    p.fireCd = p.rapidT > 0 ? C.rapidFireInterval : C.fireInterval;
    const nx = p.x + Math.cos(p.angle) * (p.radius + 6);
    const ny = p.y + Math.sin(p.angle) * (p.radius + 6);
    w.bullets.push({
      x: nx, y: ny,
      vx: Math.cos(p.angle) * C.bulletSpeed + p.vx * 0.25,
      vy: Math.sin(p.angle) * C.bulletSpeed + p.vy * 0.25,
      life: C.bulletLife,
    });
    w.stats.shots++;
    w.events.push({ kind: 'shoot', x: nx, y: ny });
  }

  // Bullets
  for (const b of w.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.x < C.wall || b.x > C.width - C.wall || b.y < C.wall || b.y > C.height - C.wall) {
      b.life = 0;
      burst(w, b.x, b.y, '#9bf6ff', 3, 70, 0.2);
    }
  }
  w.bullets = w.bullets.filter((b) => b.life > 0);

  // Enemies
  for (const e of w.enemies) updateEnemy(w, e, dt);
  separateEnemies(w);

  // Bullet vs enemy
  for (const b of w.bullets) {
    for (const e of w.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < e.radius + C.bulletRadius) {
        b.life = 0;
        w.stats.hits++;
        e.hp--;
        e.flashT = 0.09;
        e.vx += b.vx * 0.045;
        e.vy += b.vy * 0.045;
        burst(w, b.x, b.y, ENEMIES[e.type].color, 4, 120, 0.25);
        w.events.push({ kind: 'hit', x: b.x, y: b.y });
        if (e.hp <= 0) killEnemy(w, e, false);
        break;
      }
    }
  }
  w.bullets = w.bullets.filter((b) => b.life > 0);

  // Enemy vs player: graze first (near miss pays), then contact.
  if (p.alive) {
    for (const e of w.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const touch = e.radius + p.radius;
      if (d < touch) {
        if (p.invuln > 0) continue;
        if (p.shield) {
          p.shield = false;
          p.invuln = C.shieldInvuln;
          w.shake = Math.max(w.shake, C.shakeOnShieldBreak);
          w.flash = Math.max(w.flash, 0.3);
          burst(w, e.x, e.y, '#4cc9f0', 18, 220, 0.5);
          addScore(w, ENEMIES[e.type].score, e.x, e.y - 12, `+${ENEMIES[e.type].score}`, '#4cc9f0');
          w.kills++;
          e.dead = true;
          floater(w, p.x, p.y - 56, 'SHIELD DOWN', '#4cc9f0', 20);
          w.events.push({ kind: 'shieldbreak', x: p.x, y: p.y });
        } else {
          playerDeath(w, e.type);
          if (w.mode !== 'playing') break;
        }
      } else if (!e.grazed && d < C.grazeRange + e.radius && p.invuln <= 0) {
        e.grazed = true;
        w.stats.grazes++;
        const pts = C.grazePoints * multiplierFor(w.combo);
        addScore(w, pts, e.x, e.y - 16, `GRAZE +${pts}`, '#caf0f8');
        w.events.push({ kind: 'graze', x: e.x, y: e.y });
      }
    }
  }
  w.enemies = w.enemies.filter((e) => !e.dead);

  // Powerups
  for (const pu of w.powerups) {
    pu.life -= dt;
    pu.bob += dt * 3;
    pu.x += pu.vx * dt;
    pu.y += pu.vy * dt;
    pu.vx *= Math.exp(-1.2 * dt);
    pu.vy *= Math.exp(-1.2 * dt);
    const m = C.wall + 16;
    pu.x = Math.max(m, Math.min(C.width - m, pu.x));
    pu.y = Math.max(m, Math.min(C.height - m, pu.y));
    if (p.alive && Math.hypot(pu.x - p.x, pu.y - p.y) < C.pickupRadius) {
      pu.life = 0;
      applyPowerup(w, pu);
    }
  }
  w.powerups = w.powerups.filter((pu) => pu.life > 0);
  w.enemies = w.enemies.filter((e) => !e.dead);

  return w;
}

function separateEnemies(w) {
  const list = w.enemies;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
      }
    }
  }
}

function updateParticles(w, dt) {
  for (const pt of w.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    const d = Math.exp(-pt.drag * dt);
    pt.vx *= d; pt.vy *= d;
  }
  w.particles = w.particles.filter((pt) => pt.life > 0);
  if (w.particles.length > 420) w.particles.splice(0, w.particles.length - 420);
}

function updateFloaters(w, dt) {
  for (const f of w.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  w.floaters = w.floaters.filter((f) => f.life > 0);
}

// Small read-only summary for tests and the game-over screen.
export function summary(w) {
  return {
    mode: w.mode, score: w.score, lives: w.lives, wave: w.wave,
    kills: w.kills, bestCombo: w.bestCombo, combo: w.combo,
    multiplier: multiplierFor(w.combo), enemies: w.enemies.length,
    queued: w.spawnQueue.length, deathCause: w.deathCause,
    stats: { ...w.stats },
  };
}
