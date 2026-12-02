// LUMEN DRIFT — Canvas 2D drawing only. Reads world state, never changes it.
// HUD contract (the arcade basics, readable in a thumbnail):
//   SCORE big at top-centre, WAVE top-right, LIVES as ship icons in the
//   bottom-left corner, combo meter under the score.

import { CONFIG, ENEMIES, POWERUPS } from './config.js';
import { multiplierFor } from './world.js';

const C = CONFIG;
const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

// Fixed starfield (own tiny LCG so the sky never changes between frames).
const STARS = [];
{
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 130; i++) STARS.push({ x: rnd() * C.width, y: rnd() * C.height, r: rnd() * 1.6 + 0.4, tw: rnd() * 6.28 });
}

export function draw(ctx, w, view) {
  const { width: W, height: H } = C;
  ctx.save();
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);

  // Screen shake
  if (w.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 2 * w.shake, (Math.random() - 0.5) * 2 * w.shake);
  }

  drawBackdrop(ctx, w);
  drawArena(ctx, w);

  for (const pu of w.powerups) drawPowerup(ctx, pu, w.time);
  for (const b of w.bullets) drawBullet(ctx, b);
  for (const e of w.enemies) drawEnemy(ctx, e, w);
  if (w.player.alive && w.mode !== 'title') drawPlayer(ctx, w);
  drawParticles(ctx, w);
  drawFloaters(ctx, w);

  ctx.restore();

  // Death flash + last-life warning sit above the shake.
  if (w.flash > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.85);
    g.addColorStop(0, 'rgba(255,40,60,0)');
    g.addColorStop(1, `rgba(255,40,60,${(w.flash * 0.55).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (w.mode === 'playing' && w.lives === 1) {
    const pulse = 0.10 + 0.07 * Math.sin(w.time * 5);
    ctx.strokeStyle = `rgba(255,60,80,${pulse.toFixed(3)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  if (w.mode === 'title') drawTitle(ctx, w);
  else {
    drawHud(ctx, w);
    if (w.banner && w.mode === 'playing') drawBanner(ctx, w);
    if (w.mode === 'paused') drawPaused(ctx, w);
    if (w.mode === 'gameover') drawGameOver(ctx, w);
  }

  if (w.mode === 'playing' && view) drawCrosshair(ctx, view.mouseX, view.mouseY);
}

function drawBackdrop(ctx, w) {
  const { width: W, height: H } = C;
  const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 760);
  g.addColorStop(0, '#0b1026');
  g.addColorStop(1, '#04050c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    const a = 0.35 + 0.3 * Math.sin(w.time * 1.4 + s.tw);
    ctx.fillStyle = `rgba(180,210,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.2832);
    ctx.fill();
  }
  // Faint dot grid so movement reads against the dark.
  ctx.fillStyle = 'rgba(90,130,220,0.10)';
  for (let x = 66; x < W - 40; x += 54) {
    for (let y = 66; y < H - 40; y += 54) ctx.fillRect(x, y, 2, 2);
  }
}

function drawArena(ctx, w) {
  const m = C.wall;
  ctx.strokeStyle = 'rgba(76,201,240,0.85)';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#4cc9f0';
  ctx.shadowBlur = 12;
  ctx.strokeRect(m, m, C.width - 2 * m, C.height - 2 * m);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(76,201,240,0.18)';
  ctx.lineWidth = 9;
  ctx.strokeRect(m - 5, m - 5, C.width - 2 * m + 10, C.height - 2 * m + 10);
  // Corner rivets
  ctx.fillStyle = '#4cc9f0';
  for (const [x, y] of [[m, m], [C.width - m, m], [m, C.height - m], [C.width - m, C.height - m]]) {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.2832); ctx.fill();
  }
}

function drawPlayer(ctx, w) {
  const p = w.player;
  const blink = p.invuln > 0 && Math.floor(w.time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (blink) ctx.globalAlpha = 0.35;

  // Shield ring
  if (p.shield) {
    ctx.strokeStyle = 'rgba(76,201,240,0.9)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#4cc9f0';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 9 + Math.sin(w.time * 6) * 1.5, 0, 6.2832);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Lantern frame: a slowly turning diamond cage around a bright core.
  ctx.rotate(w.time * 1.6);
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2.6;
  ctx.shadowColor = '#ffb703';
  ctx.shadowBlur = 9;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.2832;
    const x = Math.cos(a) * (p.radius + 5), y = Math.sin(a) * (p.radius + 5);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.rotate(-w.time * 1.6);

  // Core
  const core = ctx.createRadialGradient(0, 0, 1, 0, 0, p.radius);
  core.addColorStop(0, '#fffbe6');
  core.addColorStop(0.55, '#ffd60a');
  core.addColorStop(1, '#ff8500');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius - 2, 0, 6.2832);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Aim nose
  ctx.rotate(p.angle);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.moveTo(p.radius + 8, 0);
  ctx.lineTo(p.radius - 2, -4.5);
  ctx.lineTo(p.radius - 2, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBullet(ctx, b) {
  const a = Math.atan2(b.vy, b.vx);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(a);
  ctx.fillStyle = '#caf0f8';
  ctx.shadowColor = '#4cc9f0';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(-8, -2.6, 16, 5.2, 2.6);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, w) {
  const def = ENEMIES[e.type];
  const materializing = e.spawnT > 0;
  const scale = materializing ? 1 - e.spawnT / 0.35 : 1;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (materializing) {
    ctx.globalAlpha = 0.35 + 0.65 * scale;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10 * (1 - scale), 0, 6.2832);
    ctx.stroke();
  }
  ctx.scale(Math.max(0.2, scale), Math.max(0.2, scale));

  const flashing = e.flashT > 0;
  const telegraphing = e.type === 'dasher' && e.state === 'telegraph';
  const body = flashing ? '#ffffff' : def.color;

  // Dasher telegraph: a dashed aim line so the lunge is never a surprise.
  if (telegraphing) {
    ctx.save();
    ctx.rotate(e.angle);
    ctx.strokeStyle = `rgba(255,159,28,${(0.45 + 0.4 * Math.sin(w.time * 30)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0);
    ctx.lineTo(230, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(e.angle);
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = def.color;
  ctx.shadowBlur = telegraphing ? 18 : 8;

  if (e.type === 'chaser') {
    ctx.beginPath();
    ctx.moveTo(e.radius + 3, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.85);
    ctx.lineTo(-e.radius * 0.45, 0);
    ctx.lineTo(-e.radius, e.radius * 0.85);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a0525';
    ctx.beginPath(); ctx.arc(2, 0, 3.4, 0, 6.2832); ctx.fill();
  } else if (e.type === 'dasher') {
    const blinkOn = telegraphing && Math.floor(w.time * 16) % 2 === 0;
    ctx.fillStyle = blinkOn ? '#ffffff' : body;
    ctx.beginPath();
    ctx.moveTo(e.radius + 6, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.7);
    ctx.lineTo(-e.radius * 0.3, 0);
    ctx.lineTo(-e.radius, e.radius * 0.7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1503';
    ctx.beginPath(); ctx.arc(3, 0, 3, 0, 6.2832); ctx.fill();
  } else if (e.type === 'splitter') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.2832;
      const x = Math.cos(a) * e.radius, y = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#06351c';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.42, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#b7ffd2';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.2832); ctx.fill();
  } else if (e.type === 'shard') {
    ctx.beginPath();
    ctx.moveTo(e.radius + 2, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.8);
    ctx.lineTo(-e.radius, e.radius * 0.8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (e.type === 'orbiter') {
    ctx.lineWidth = 4;
    ctx.strokeStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 2, 0, 6.2832);
    ctx.stroke();
    const sa = w.time * 5 + e.id;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(Math.cos(sa) * (e.radius - 2), Math.sin(sa) * (e.radius - 2), 4.4, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = '#170a33';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#e6dbff';
    ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, 6.2832); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();

  // HP pips for multi-hit hunters
  if (!materializing && e.maxHp > 1 && e.hp < e.maxHp) {
    ctx.save();
    ctx.translate(e.x, e.y - e.radius - 11);
    for (let i = 0; i < e.maxHp; i++) {
      ctx.fillStyle = i < e.hp ? def.color : 'rgba(255,255,255,0.18)';
      ctx.fillRect(-e.maxHp * 4 + i * 8, 0, 6, 3.4);
    }
    ctx.restore();
  }
}

function drawPowerup(ctx, pu, time) {
  const def = POWERUPS[pu.type];
  const fade = pu.life < 2 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 0.9) : 1;
  const bobY = Math.sin(pu.bob) * 3;
  ctx.save();
  ctx.translate(pu.x, pu.y + bobY);
  ctx.globalAlpha = fade;
  const pulse = 1 + Math.sin(time * 5 + pu.id) * 0.08;
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2;
  ctx.shadowColor = def.color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, 0, C.powerupRadius + 4, 0, 6.2832);
  ctx.stroke();
  ctx.fillStyle = 'rgba(5,10,24,0.92)';
  ctx.beginPath();
  ctx.roundRect(-C.powerupRadius, -C.powerupRadius, C.powerupRadius * 2, C.powerupRadius * 2, 5);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = def.color;
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.glyph, 0, 1);
  ctx.restore();
}

function drawParticles(ctx, w) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of w.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, 6.2832);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloaters(ctx, w) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of w.floaters) {
    const a = Math.min(1, f.life / (f.maxLife * 0.55));
    ctx.globalAlpha = a;
    ctx.font = `800 ${f.size}px ${FONT}`;
    ctx.fillStyle = f.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

function drawCrosshair(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(202,240,248,0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, 6.2832);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14, y); ctx.lineTo(x - 5, y);
  ctx.moveTo(x + 5, y); ctx.lineTo(x + 14, y);
  ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 5);
  ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 14);
  ctx.stroke();
  ctx.fillStyle = '#caf0f8';
  ctx.fillRect(x - 1, y - 1, 2, 2);
  ctx.restore();
}

// --- HUD & screens -------------------------------------------------------

function drawHud(ctx, w) {
  const { width: W, height: H } = C;
  ctx.save();
  ctx.textBaseline = 'middle';

  // SCORE — top centre, the biggest number on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(160,200,255,0.75)';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('SCORE', W / 2, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 42px ${FONT}`;
  ctx.shadowColor = 'rgba(76,201,240,0.55)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(w.score).padStart(6, '0'), W / 2, 76);
  ctx.shadowBlur = 0;

  // Combo meter under the score.
  const mult = multiplierFor(w.combo);
  if (w.combo > 0) {
    const frac = Math.max(0, w.comboTimer / C.comboWindow);
    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = mult >= 4 ? '#ffd60a' : '#4cc9f0';
    ctx.fillText(`COMBO x${mult}  ·  ${w.combo}`, W / 2, 110);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(W / 2 - 90, 124, 180, 6);
    ctx.fillStyle = mult >= 4 ? '#ffd60a' : '#4cc9f0';
    ctx.fillRect(W / 2 - 90, 124, 180 * frac, 6);
  }

  // WAVE — top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(160,200,255,0.75)';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('WAVE', W - 44, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 38px ${FONT}`;
  ctx.fillText(String(Math.max(1, w.wave)), W - 44, 76);
  const left = w.enemies.length + w.spawnQueue.length;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = 'rgba(200,220,255,0.65)';
  ctx.fillText(w.wavePhase === 'clear' ? 'CLEARED' : `${left} LEFT`, W - 44, 102);

  // Active effects — top left.
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${FONT}`;
  let ey = 44;
  if (w.player.rapidT > 0) {
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(`RAPID FIRE ${w.player.rapidT.toFixed(1)}s`, 44, ey);
    ey += 20;
  }
  if (w.player.shield) {
    ctx.fillStyle = '#4cc9f0';
    ctx.fillText('SHIELD READY', 44, ey);
    ey += 20;
  }
  ctx.fillStyle = 'rgba(200,220,255,0.5)';
  ctx.font = `600 12.5px ${FONT}`;
  ctx.fillText('P pause · M mute · R restart', 44, ey + 2);

  // LIVES — bottom-left corner, one lantern icon per ship.
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = 'rgba(160,200,255,0.75)';
  ctx.fillText('LIVES', 44, H - 62);
  for (let i = 0; i < Math.max(w.lives, 0); i++) {
    drawShipIcon(ctx, 58 + i * 32, H - 36);
  }
  if (w.lives === 1) {
    ctx.fillStyle = '#ff5964';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText('LAST SHIP', 44 + Math.max(1, w.lives) * 32 + 8, H - 36);
  }

  ctx.restore();
}

function drawShipIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, 6.2832);
  ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, w) {
  const b = w.banner;
  const age = b.total - b.t;
  const alpha = Math.min(1, age * 4) * Math.min(1, b.t * 2.2);
  const scale = 1 + Math.max(0, 0.25 - age) * 0.8;
  ctx.save();
  ctx.translate(C.width / 2, C.height * 0.34);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 58px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(76,201,240,0.8)';
  ctx.shadowBlur = 22;
  ctx.fillText(b.text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.92)';
  ctx.fillText(b.sub, 0, 44);
  ctx.restore();
}

function drawTitle(ctx, w) {
  const { width: W, height: H } = C;
  ctx.save();
  ctx.fillStyle = 'rgba(3,5,14,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Lantern emblem
  ctx.save();
  ctx.translate(W / 2, 128);
  ctx.rotate(w.time * 1.2);
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ffb703';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(22, 0); ctx.lineTo(0, 30); ctx.lineTo(-22, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.2832); ctx.fill();
  ctx.restore();

  ctx.font = `800 84px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(255,183,3,0.65)';
  ctx.shadowBlur = 26;
  ctx.fillText('LUMEN DRIFT', W / 2, 216);
  ctx.shadowBlur = 0;
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.92)';
  ctx.fillText('Pilot the last lantern. Shoot the shapes before they touch you.', W / 2, 262);
  ctx.fillText('Close kills and near misses pay bonus points — risk pays.', W / 2, 292);

  // Controls
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#caf0f8';
  const rows = [
    ['WASD / Arrows', 'Move'],
    ['Mouse', 'Aim'],
    ['Hold Mouse / Space', 'Fire'],
    ['P / Esc', 'Pause      M  Mute      R  Restart'],
  ];
  rows.forEach(([a, b], i) => {
    const y = 348 + i * 30;
    ctx.textAlign = 'right';
    ctx.fillText(a, W / 2 - 16, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(220,235,255,0.85)';
    ctx.fillText(b, W / 2 + 16, y);
    ctx.fillStyle = '#caf0f8';
  });

  // Hunter legend
  ctx.textAlign = 'center';
  const legend = [
    ['chaser', 'Chaser 100'], ['dasher', 'Dasher 150'], ['splitter', 'Splitter 200'],
    ['shard', 'Shard 50'], ['orbiter', 'Orbiter 175'],
  ];
  legend.forEach(([type, label], i) => {
    const x = W / 2 - 300 + i * 150;
    const y = 516;
    const fake = { type, x, y, radius: ENEMIES[type].radius, angle: -0.4, hp: 9, maxHp: 1, flashT: 0, spawnT: 0, state: 'stalk', id: i + 1 };
    drawEnemy(ctx, fake, w);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = 'rgba(220,235,255,0.88)';
    ctx.fillText(label, x, y + 34);
  });

  const blink = Math.floor(w.time * 1.6) % 2 === 0;
  if (blink) {
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('CLICK OR PRESS ENTER TO START', W / 2, 616);
  }
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = 'rgba(180,205,240,0.6)';
  ctx.fillText('3 ships · waves escalate · combo multiplier up to x8', W / 2, 654);
  ctx.restore();
}

function drawPaused(ctx, w) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,5,14,0.62)';
  ctx.fillRect(0, 0, C.width, C.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', C.width / 2, C.height / 2 - 24);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = 'rgba(200,225,255,0.9)';
  ctx.fillText('P / Esc to resume · R to restart', C.width / 2, C.height / 2 + 24);
  ctx.restore();
}

function drawGameOver(ctx, w) {
  const { width: W, height: H } = C;
  ctx.save();
  ctx.fillStyle = 'rgba(10,3,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `800 76px ${FONT}`;
  ctx.fillStyle = '#ff5964';
  ctx.shadowColor = 'rgba(255,89,100,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', W / 2, 168);
  ctx.shadowBlur = 0;

  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = 'rgba(230,215,225,0.9)';
  ctx.fillText(w.deathCause ? `Final blow: ${w.deathCause}` : 'The light went out.', W / 2, 220);

  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = 'rgba(160,200,255,0.8)';
  ctx.fillText('FINAL SCORE', W / 2, 278);
  ctx.font = `800 88px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(76,201,240,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText(String(w.finalScore).padStart(6, '0'), W / 2, 334);
  ctx.shadowBlur = 0;

  const stats = [
    ['WAVE REACHED', String(w.wave)],
    ['KILLS', String(w.kills)],
    ['BEST COMBO', `${w.bestCombo} (x${multiplierFor(w.bestCombo)})`],
    ['GRAZES', String(w.stats.grazes)],
    ['POINT-BLANKS', String(w.stats.pointBlanks)],
  ];
  stats.forEach(([label, value], i) => {
    const x = W / 2 - 360 + i * 180;
    ctx.font = `700 13.5px ${FONT}`;
    ctx.fillStyle = 'rgba(160,200,255,0.75)';
    ctx.fillText(label, x, 426);
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, x, 458);
  });

  const blink = Math.floor(w.time * 1.6) % 2 === 0;
  if (blink) {
    ctx.font = `800 25px ${FONT}`;
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('PRESS R OR CLICK TO RETRY', W / 2, 548);
  }
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = 'rgba(200,220,255,0.65)';
  ctx.fillText('Tip: point-blank kills pay +50% — brave flying scores.', W / 2, 592);
  ctx.restore();
}
