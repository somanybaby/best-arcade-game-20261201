// Keyboard + mouse input. Translates raw events into the plain input
// object world.step consumes: { mx, my, aimX, aimY, fire }.
// Edge-triggered actions (pause, restart, mute, start) are reported
// through callbacks so main.js owns the state transitions.

export function createInput(canvas, logical) {
  const keys = new Set();
  const state = {
    mouseX: logical.width / 2,
    mouseY: logical.height / 2,
    mouseDown: false,
    onAction: null, // (action: 'start'|'pause'|'restart'|'mute') => void
  };

  function toLogical(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * logical.width,
      y: ((ev.clientY - r.top) / r.height) * logical.height,
    };
  }

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
    if (ev.repeat) return;
    keys.add(k);
    if (!state.onAction) return;
    if (k === 'enter') state.onAction('start');
    else if (k === 'p' || k === 'escape') state.onAction('pause');
    else if (k === 'r') state.onAction('restart');
    else if (k === 'm') state.onAction('mute');
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); state.mouseDown = false; });

  canvas.addEventListener('mousemove', (ev) => {
    const p = toLogical(ev);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (ev) => {
    const p = toLogical(ev);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseDown = true;
    if (state.onAction) state.onAction('click');
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  return {
    state,
    read() {
      let mx = 0, my = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      return {
        mx, my,
        aimX: state.mouseX,
        aimY: state.mouseY,
        fire: state.mouseDown || keys.has(' '),
      };
    },
  };
}
