// Browser entry point: wires input → world → render at a fixed 120 Hz
// simulation step, so play feels identical on any refresh rate.
// `?shot=<name>&seed=<n>` instead stages a screenshot moment (shots.js),
// renders one frame, and flags readiness for the capture tool.

import { CONFIG } from './config.js';
import { createWorld, startGame, restart, togglePause, step } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shotName = params.get('shot');

if (shotName) {
  const staged = runShot(shotName, seed);
  if (staged) {
    draw(ctx, staged.world, staged.view);
    window.__shotReady = true;
    window.__shotSummary = {
      mode: staged.world.mode, score: staged.world.score, lives: staged.world.lives,
      wave: staged.world.wave, kills: staged.world.kills, combo: staged.world.combo,
      enemies: staged.world.enemies.length,
    };
  }
} else {
  const world = createWorld(seed);
  const input = createInput(canvas, CONFIG);
  const sound = createSound();

  input.state.onAction = (action) => {
    sound.unlock();
    if (action === 'start' || action === 'click') {
      if (world.mode === 'title') startGame(world);
      else if (world.mode === 'gameover') restart(world);
    } else if (action === 'pause') {
      togglePause(world);
    } else if (action === 'restart') {
      if (world.mode !== 'title') restart(world);
    } else if (action === 'mute') {
      sound.toggleMute();
    }
  };

  const STEP = 1 / 120;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    // Headless and tab-switch timestamps can jitter backwards — clamp hard.
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.25) dt = 0.25;
    acc += dt;

    const inp = input.read();
    let guard = 0;
    while (acc >= STEP && guard++ < 40) {
      step(world, inp, STEP);
      acc -= STEP;
    }
    if (guard >= 40) acc = 0;
    sound.play(world.events);
    draw(ctx, world, { mouseX: input.state.mouseX, mouseY: input.state.mouseY });
  }
  requestAnimationFrame(frame);
}
