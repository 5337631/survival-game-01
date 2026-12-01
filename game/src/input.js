// Keyboard and mouse input for Emberfall Vale. The game reads this module's
// live state each frame; nothing here knows about rules, only about keys,
// clicks and where the pointer sits over the canvas.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // a fresh click this frame; the loop consumes it
    clickX: 0,
    clickY: 0,
    pressed: new Set(), // keys pressed since last frame; the loop consumes them
  };

  const keyName = (event) => event.key.length === 1 ? event.key.toLowerCase() : event.key;

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });
  canvas.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** True while any of the given keys is held down. */
export function keyHeld(input, ...keys) {
  return keys.some((key) => input.keys.has(key));
}

/** True if the key was pressed since the last frame; consumes it. */
export function keyPressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

/** Consume the frame's click, if any, and return its canvas position. */
export function takeClick(input) {
  if (!input.clicked) return null;
  input.clicked = false;
  return { x: input.clickX, y: input.clickY };
}

/** Drop any clicks and key presses queued while a menu was open. */
export function clearTransientInput(input) {
  input.clicked = false;
  input.pressed.clear();
}
