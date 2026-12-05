// Keyboard and mouse, read as intentions: a thrust vector, a boost flag, and
// one-shot action presses the game loop consumes (scan, land, dock, chart).

export const ACTION_SCAN = 'scan';
export const ACTION_LAND = 'land';
export const ACTION_DOCK = 'dock';
export const ACTION_CHART = 'chart';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const pressedKeys = new Set();
  const mouse = { x: 640, y: 360, down: false };

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) {
      pressedKeys.add(key);
      if (key === 'e') pressed.add(ACTION_SCAN);
      if (key === 'f') pressed.add(ACTION_LAND);
      if (key === 'r') pressed.add(ACTION_DOCK);
      if (key === 'm' || key === 'tab') pressed.add(ACTION_CHART);
      if (key === 'p' || key === 'escape') pressed.add(ACTION_PAUSE);
      if (key === 'enter' || key === ' ') pressed.add(ACTION_CONFIRM);
    }
    keys.add(key);
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
  }

  function onMouseDown(event) {
    mouse.down = true;
    pressed.add(ACTION_CONFIRM);
    onMouseMove(event);
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function thrustVector(shipScreenX, shipScreenY) {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0 && mouse.down) {
      const dx = mouse.x - shipScreenX;
      const dy = mouse.y - shipScreenY;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        x = dx / len;
        y = dy / len;
      }
    }
    return { x, y };
  }

  function boosting() {
    return keys.has('shift');
  }

  function take(action) {
    if (!pressed.has(action)) return false;
    pressed.delete(action);
    return true;
  }

  function takeKey(key) {
    if (!pressedKeys.has(key)) return false;
    pressedKeys.delete(key);
    return true;
  }

  // Drop every one-shot press still queued. The game loop calls this on
  // each screen change so input meant for one screen (a mouse click while
  // flying, a dock digit pressed mid-flight) can never fire on the next.
  // Held keys and mouse state are untouched: thrust and boost carry over.
  function flush() {
    pressed.clear();
    pressedKeys.clear();
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
  }

  return { thrustVector, boosting, take, takeKey, flush, dispose, mouse };
}
