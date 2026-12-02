// Synthesized WebAudio sound — no audio files. Each world event maps to a
// tiny oscillator/noise recipe. The context is created lazily on the first
// user gesture (browser autoplay rules) and M toggles mute.

export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastShoot = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    return true;
  }

  function tone({ freq = 440, end = null, type = 'square', dur = 0.1, vol = 0.5, delay = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.25, vol = 0.5, freq = 1200, delay = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    play(events) {
      if (!ctx || muted || !events.length) return;
      for (const ev of events) {
        switch (ev.kind) {
          case 'shoot': {
            const now = ctx.currentTime;
            if (now - lastShoot < 0.045) break;
            lastShoot = now;
            tone({ freq: 880, end: 320, type: 'square', dur: 0.07, vol: 0.16 });
            break;
          }
          case 'hit':
            tone({ freq: 220, end: 140, type: 'triangle', dur: 0.05, vol: 0.2 });
            break;
          case 'kill':
            noise({ dur: 0.18, vol: 0.32, freq: 1600 });
            tone({ freq: 520, end: 90, type: 'sawtooth', dur: 0.16, vol: 0.22 });
            break;
          case 'graze':
            tone({ freq: 1320, end: 1760, type: 'sine', dur: 0.09, vol: 0.2 });
            break;
          case 'telegraph':
            tone({ freq: 980, type: 'square', dur: 0.06, vol: 0.1 });
            tone({ freq: 980, type: 'square', dur: 0.06, vol: 0.1, delay: 0.1 });
            break;
          case 'lunge':
            tone({ freq: 300, end: 900, type: 'sawtooth', dur: 0.14, vol: 0.14 });
            break;
          case 'powerup':
            tone({ freq: 660, type: 'sine', dur: 0.09, vol: 0.3 });
            tone({ freq: 990, type: 'sine', dur: 0.12, vol: 0.3, delay: 0.07 });
            break;
          case 'shieldbreak':
            noise({ dur: 0.22, vol: 0.4, freq: 2400 });
            tone({ freq: 1400, end: 300, type: 'triangle', dur: 0.2, vol: 0.3 });
            break;
          case 'bomb':
            noise({ dur: 0.55, vol: 0.6, freq: 900 });
            tone({ freq: 120, end: 40, type: 'sine', dur: 0.5, vol: 0.55 });
            break;
          case 'death':
            noise({ dur: 0.5, vol: 0.55, freq: 1100 });
            tone({ freq: 400, end: 50, type: 'sawtooth', dur: 0.45, vol: 0.35 });
            break;
          case 'wave':
            tone({ freq: 440, type: 'triangle', dur: 0.12, vol: 0.3 });
            tone({ freq: 660, type: 'triangle', dur: 0.16, vol: 0.3, delay: 0.1 });
            break;
          case 'waveclear':
            [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.14, vol: 0.28, delay: i * 0.09 }));
            break;
          case 'gameover':
            [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.3, delay: i * 0.22 }));
            break;
        }
      }
    },
  };
}
