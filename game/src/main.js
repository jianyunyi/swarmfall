import { createRng, hashSeed } from './rng.js';
import { createInput } from './input.js';
import { createAudio, bedStart, bedStop } from './audio.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';

const STEP = 1 / 120;
const SHOT_STEPS = 5.75 * 120;
const BEST_KEY = 'swarmfall.best.v1';

const canvas = document.querySelector('#game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('SWARMFALL needs the #game canvas.');
const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) throw new Error('Canvas 2D is unavailable.');

const input = createInput(canvas);
input.attach();
const audio = createAudio();
const renderer = createRenderer(ctx);
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const shotSeed = params.get('seed') ?? '7';
const fixedShot = ['title', 'play', 'wave', 'over'].includes(shotMode);

let best = 0;
if (!fixedShot) {
  try {
    best = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0);
  } catch (_) {
    // Local storage is optional for offline or privacy-restricted browsers.
  }
}

let rng = createRng(fixedShot ? hashSeed(shotSeed) : Date.now());
let world = createWorld(rng);
let screen = 'title';
let screenBeforePause = 'playing';
let bannerText = '';
let observedWave = 0;
let lastFrame = 0;
let accumulator = 0;
let lastPointerX = input.mouse.x;
let pointerMovedPending = false;
let mouseWasDown = false;
let audioUnlocked = false;
let gameOverRecorded = false;

function readUi(time = world.time) {
  return {
    screen,
    bannerText,
    time,
    best,
    muted: audio.isMuted(),
    attract: fixedShot,
  };
}

function paint(time = world.time) {
  renderer.draw(world, readUi(time));
}

function saveBestIfNeeded() {
  if (world.score <= best) return;
  best = world.score;
  if (fixedShot) return;
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch (_) {
    // A best score still lives for this page session when storage is unavailable.
  }
}

function startGame(firstWave = 1, seeded = false) {
  if (!seeded) rng = createRng(Date.now());
  world = createWorld(rng, { spawnIntervalScale: shotMode === 'play' ? 0.25 : shotMode === 'wave' ? 0.3 : 1 });
  world.startWave(firstWave);
  screen = 'banner';
  bedStart();
  bannerText = `WAVE ${firstWave}`;
  observedWave = firstWave;
  gameOverRecorded = false;
  accumulator = 0;
  lastFrame = 0;
}

function beginPauseToggle() {
  if (screen === 'paused') {
    screen = screenBeforePause;
    bedStart();
    return;
  }
  if (screen === 'playing' || screen === 'banner') {
    screenBeforePause = screen;
    screen = 'paused';
    bedStop();
  }
}

function handleWorldState() {
  if (world.gameOver) {
    if (!gameOverRecorded) {
      saveBestIfNeeded();
      gameOverRecorded = true;
    }
    screen = 'over';
    bedStop();
    return;
  }
  if (screen === 'paused' || screen === 'title' || screen === 'over') return;

  if (world.wave !== observedWave) {
    observedWave = world.wave;
    bannerText = `WAVE ${world.wave}`;
    screen = 'banner';
    return;
  }
  if (world.waveCleared) {
    if (world.waveClearTimer <= 0) {
      world.startWave(world.wave + 1);
      observedWave = world.wave;
      bannerText = `WAVE ${world.wave}`;
      screen = 'banner';
      return;
    }
    bannerText = 'SWARM CLEARED';
    screen = 'banner';
  } else if (world.bannerTimer > 0) {
    if (!bannerText.startsWith('WAVE')) bannerText = `WAVE ${world.wave}`;
    screen = 'banner';
  } else {
    bannerText = '';
    screen = 'playing';
  }
}

function processGestures() {
  const mousePressed = input.mouse.down && !mouseWasDown;
  mouseWasDown = input.mouse.down;
  const gesture = input.pressed.size > 0 || mousePressed;
  if (gesture && !audioUnlocked) {
    audio.unlock();
    audioUnlocked = true;
  }

  if (input.pressed.has('KeyR')) {
    startGame(1);
    return { mousePressed, restarted: true };
  }
  if (input.pressed.has('KeyM')) {
    audio.setMuted(!audio.isMuted());
  }
  if (input.pressed.has('KeyP')) beginPauseToggle();
  if (screen === 'title' && (input.pressed.has('Enter') || mousePressed)) {
    startGame(1);
    return { mousePressed, restarted: true };
  }
  return { mousePressed, restarted: false };
}

function regularFrame(timestamp) {
  const gestures = processGestures();
  const pointerX = input.mouse.x;
  if (Math.abs(pointerX - lastPointerX) > 0.35) pointerMovedPending = true;
  lastPointerX = pointerX;

  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min(0.25, Math.max(0, (timestamp - lastFrame) / 1000));
  lastFrame = timestamp;
  if (gestures.restarted) accumulator = 0;
  if (screen !== 'paused' && screen !== 'title' && screen !== 'over') accumulator += elapsed;

  while (accumulator >= STEP) {
    const mouseMoved = pointerMovedPending;
    const controls = {
      keys: input.keys,
      mouse: input.mouse,
      mouseMoved,
      fire: input.keys.has('Space') || input.mouse.down,
    };
    if (screen !== 'paused' && screen !== 'title' && screen !== 'over') {
      world.update(STEP, controls, audio);
      handleWorldState();
    }
    pointerMovedPending = false;
    accumulator -= STEP;
  }

  paint();
  input.endFrame();
  requestAnimationFrame(regularFrame);
}

function shotFrame() {
  const frameCount = shotMode === 'play' ? SHOT_STEPS : shotMode === 'wave' ? 6 * 120 : 0;
  if (shotMode === 'play' || shotMode === 'wave' || shotMode === 'over') {
    const startWave = shotMode === 'play' ? 2 : shotMode === 'wave' ? 5 : 3;
    startGame(startWave, true);
    const maxSteps = shotMode === 'over' ? 120 * 90 : frameCount;
    for (let step = 0; step < maxSteps; step += 1) {
      // Screenshot controls earn every score and breach through the normal simulation.
      const fire = shotMode === 'over' ? world.time < 6 : shotMode !== 'play' || world.time >= 5.4;
      const controls = world.autopilot(STEP, { fire });
      world.update(STEP, controls, null);
      handleWorldState();
      if (world.gameOver) break;
    }
    if (shotMode === 'over') screen = 'over';
    else if (screen === 'banner' && !world.waveCleared && world.bannerTimer <= 0) screen = 'playing';
  } else {
    screen = 'title';
  }

  // A few synchronized paints let the browser finish its initial canvas presentation.
  let paints = 0;
  const paintShot = () => {
    paint(world.time);
    paints += 1;
    if (paints < 3) requestAnimationFrame(paintShot);
  };
  requestAnimationFrame(paintShot);
}

if (fixedShot) {
  shotFrame();
} else {
  requestAnimationFrame(regularFrame);
}
