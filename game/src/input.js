// input.js — keyboard and mouse input for Ember Clash.
// One job: track which keys are held, which were just pressed this frame, and
// where the mouse clicked on the canvas. The game reads intents, never raw keys.

// Player 1: A/D move, W jump, S block, F jab, G heavy, H kick, R special.
// Player 2: arrows move/jump/block, comma jab, period heavy, slash kick, M special.
export const KEYS = {
  p1: {
    left: ['KeyA'],
    right: ['KeyD'],
    jump: ['KeyW'],
    block: ['KeyS'],
    jab: ['KeyF'],
    heavy: ['KeyG'],
    kick: ['KeyH'],
    special: ['KeyR'],
  },
  p2: {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    jump: ['ArrowUp'],
    block: ['ArrowDown'],
    jab: ['Comma'],
    heavy: ['Period'],
    kick: ['Slash'],
    special: ['KeyM'],
  },
};

const CONFIRM_KEYS = ['Enter', 'Space'];

export function createInput(canvas) {
  const input = {
    held: new Set(),
    pressed: new Set(), // keys pressed since the last frame was consumed
    click: null, // { x, y } in canvas coordinates, consumed by the game
    canvas,
  };

  function onKeyDown(event) {
    // Arrow keys and space scroll the page; the game owns them.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.held.add(event.code);
  }
  function onKeyUp(event) {
    input.held.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }
  function onBlur() {
    input.held.clear();
    input.pressed.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  input.destroy = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousedown', onMouseDown);
  };
  return input;
}

function anyHeld(input, codes) {
  for (const code of codes) if (input.held.has(code)) return true;
  return false;
}

function anyPressed(input, codes) {
  for (const code of codes) if (input.pressed.has(code)) return true;
  return false;
}

// The movement intent for one player this frame: -1 left, +1 right, jump, block.
export function playerIntent(input, side) {
  const map = KEYS[side];
  const left = anyHeld(input, map.left);
  const right = anyHeld(input, map.right);
  return {
    move: (right ? 1 : 0) - (left ? 1 : 0),
    jump: anyPressed(input, map.jump),
    block: anyHeld(input, map.block),
  };
}

// Which attack, if any, this player pressed this frame. Special first so it wins ties.
export function playerAttackPressed(input, side) {
  const map = KEYS[side];
  if (anyPressed(input, map.special)) return 'special';
  if (anyPressed(input, map.jab)) return 'jab';
  if (anyPressed(input, map.heavy)) return 'heavy';
  if (anyPressed(input, map.kick)) return 'kick';
  return null;
}

// Enter / Space / click anywhere: confirm on menus and the winner screen.
export function confirmPressed(input) {
  for (const code of CONFIRM_KEYS) if (input.pressed.has(code)) return true;
  return false;
}

// Did the click land inside this canvas rectangle? Consumes the click.
export function clickedRect(input, x, y, w, h) {
  if (!input.click) return false;
  const c = input.click;
  if (c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h) {
    input.click = null;
    return true;
  }
  return false;
}

// Is the mouse hovering this canvas rectangle (for button highlights)?
export function hoverRect(input, x, y, w, h, mouse) {
  if (!mouse) return false;
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}

// End of frame: forget one-frame presses and the click.
export function endFrame(input) {
  input.pressed.clear();
  input.click = null;
}
