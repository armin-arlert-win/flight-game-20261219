// Keyboard and mouse input. Arrows (and A/D) fly the plane, W/S and
// Shift/Ctrl work the throttle, Space flares the landing, P pauses,
// R restarts, Enter or a click confirms on the menu screens.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const PITCH_KEYS = { ArrowUp: -1, ArrowDown: 1 };
const BANK_KEYS = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clicked = false;

  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onClick() {
    clicked = true;
  }
  function onBlur() {
    keys.clear();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onClick);

  /** The stick and throttle as the physics step reads them, this frame. */
  function controls() {
    let pitch = 0;
    let bank = 0;
    for (const code of keys) {
      if (code in PITCH_KEYS) pitch += PITCH_KEYS[code];
      if (code in BANK_KEYS) bank += BANK_KEYS[code];
    }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      bank: Math.max(-1, Math.min(1, bank)),
      throttleUp: keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
      throttleDown: keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight'),
      brake: keys.has('Space'),
    };
  }

  /** One-shot actions since the last call (confirm, pause, restart, click). */
  function takeActions() {
    const taken = actions | (clicked ? ACTION_CONFIRM : 0);
    actions = 0;
    clicked = false;
    return taken;
  }

  return { controls, takeActions };
}
