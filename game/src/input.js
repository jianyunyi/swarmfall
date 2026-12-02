// Tracks keyboard ownership, canvas pointer intent, and focus-safe input state.
const BLOCKED_CODES = new Set([
  'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyR', 'KeyP', 'KeyM', 'KeyE',
]);
const MOVEMENT_CODES = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD']);

// Creates the input state and attaches browser input listeners to the canvas.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 480, y: 360, down: false, inside: false, moved: false };
  let attached = false;
  let movementOwner = 'pointer';

  function preventIfNeeded(event) {
    if (BLOCKED_CODES.has(event.code)) event.preventDefault();
  }

  function onKeyDown(event) {
    preventIfNeeded(event);
    if (MOVEMENT_CODES.has(event.code)) movementOwner = 'keyboard';
    if (!keys.has(event.code)) pressed.add(event.code);
    keys.add(event.code);
  }

  function onKeyUp(event) {
    preventIfNeeded(event);
    keys.delete(event.code);
  }

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    const width = canvas.width || 960;
    const height = canvas.height || 720;
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) * width / rect.width;
    const y = (event.clientY - rect.top) * height / rect.height;
    if (Math.abs(x - mouse.x) > 0.35 || Math.abs(y - mouse.y) > 0.35) mouse.moved = true;
    mouse.x = x;
    mouse.y = y;
    mouse.inside = event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (mouse.inside) movementOwner = 'pointer';
  }

  function onPointerMove(event) {
    updatePointer(event);
  }

  function onPointerDown(event) {
    updatePointer(event);
    movementOwner = 'pointer';
    mouse.down = true;
    if (canvas.setPointerCapture && event.pointerId !== undefined) {
      try { canvas.setPointerCapture(event.pointerId); } catch (_) { /* capture can be unavailable */ }
    }
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (mouse.down) updatePointer(event);
    mouse.down = false;
  }

  function clear() {
    keys.clear();
    pressed.clear();
    mouse.down = false;
    mouse.inside = false;
    mouse.moved = false;
  }

  function onWindowBlur() {
    clear();
  }

  function onVisibilityChange() {
    if (document.hidden) clear();
  }

  function attach() {
    if (attached) return;
    attached = true;
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: false });
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
  }

  function detach() {
    if (!attached) return;
    attached = false;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    clear();
  }

  function endFrame() {
    pressed.clear();
    mouse.moved = false;
  }

  return {
    keys, pressed, mouse, attach, detach, clear, endFrame,
    get movementOwner() { return movementOwner; },
  };
}
