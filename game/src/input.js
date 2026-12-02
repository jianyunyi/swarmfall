const BLOCKED_CODES = new Set([
  'Space',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyR',
  'KeyP',
  'KeyM',
]);

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 480, y: 360, down: false };
  let attached = false;

  function preventIfNeeded(event) {
    if (BLOCKED_CODES.has(event.code)) event.preventDefault();
  }

  function onKeyDown(event) {
    preventIfNeeded(event);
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
    mouse.x = (event.clientX - rect.left) * width / rect.width;
    mouse.y = (event.clientY - rect.top) * height / rect.height;
  }

  function onPointerMove(event) {
    updatePointer(event);
  }

  function onPointerDown(event) {
    updatePointer(event);
    mouse.down = true;
    if (canvas.setPointerCapture && event.pointerId !== undefined) {
      try { canvas.setPointerCapture(event.pointerId); } catch (_) { /* no-op */ }
    }
    event.preventDefault();
  }

  function onPointerUp(event) {
    updatePointer(event);
    mouse.down = false;
  }

  function onWindowBlur() {
    keys.clear();
    mouse.down = false;
  }

  function attach() {
    if (attached) return;
    attached = true;
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: false });
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
  }

  function detach() {
    if (!attached) return;
    attached = false;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    keys.clear();
    pressed.clear();
    mouse.down = false;
  }

  function endFrame() {
    pressed.clear();
  }

  return { keys, pressed, mouse, attach, detach, endFrame };
}
