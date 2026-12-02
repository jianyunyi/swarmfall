// Screenshot runs use ordinary controls, normal spawn timing, and wave-one starts.
import { createWorld } from './world.js';
import { createRng, hashSeed } from './rng.js';
import { CONFIG } from './config.js';

export const PHOTO_STEP = 1 / 120;
export const UPGRADE_PRIORITY = ['nova', 'twinLanterns', 'quickWick', 'wideBeam', 'spareLantern'];

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function velocity(moth, wave) {
  const scale = Math.min(CONFIG.WAVE_SPEED_SCALE_CAP, 1.12 ** (wave - 1)) * (wave === 1 ? 0.85 : 1);
  return moth.type === 'mite' || moth.mode === 'dive' ? moth.vy
    : CONFIG.ENEMIES[moth.type].speed * scale * (moth.mode === 'telegraph' ? 0.45 : 1);
}

export function photoControls(world, scenario, options = {}) {
  const redY = CONFIG.EMBER_Y - CONFIG.RED_ZONE_HEIGHT;
  const lateFarmY = scenario === 'splitter' ? 505 : 550;
  const farmY = world.wave >= 7 ? options.lateFarmY ?? options.farmY ?? lateFarmY : options.farmY ?? 505;
  // Only the red-zone run concedes the first two authored arrivals. They still
  // have to fly the entire field and cross the line; no lives are assigned here.
  const threats = world.moths.filter((moth) => !(scenario === 'redzone' && world.wave === 1 && moth.id <= 2)).map((moth) => {
    const vy = velocity(moth, world.wave);
    const flight = Math.max(0, (CONFIG.WARDEN_Y - 19 - moth.y) / (820 + vy));
    let x = moth.x;
    if (moth.mode === 'dive') x += moth.vx * flight;
    else if (moth.type === 'drifter') x = moth.baseX + Math.sin((moth.age + flight) * 2.7 + moth.phase) * moth.sway;
    else if (moth.type === 'mite') x += moth.vx * flight;
    const travel = Math.abs(x - world.warden.x) / 520;
    const deadline = (CONFIG.EMBER_Y - moth.r - moth.y) / vy;
    return { moth, x: clamp(x, 30, 930), vy, deadline, urgency: deadline - travel - moth.hp * 0.14 };
  }).sort((a, b) => a.urgency - b.urgency);
  const memory = options.memory ?? {};
  // Commit to an intercept instead of oscillating between opposite lanes.
  let target = threats.find((t) => t.moth.id === memory.targetId) ?? threats[0];
  if (threats[0] && target && threats[0].deadline < target.deadline - 0.8 && threats[0].urgency < 0.5) target = threats[0];
  memory.targetId = target?.moth.id;
  const pressed = new Set();
  // Reserve the earned Nova for an imminent breach or a hot cannon stall.
  if (world.upgrades.nova && world.time >= world.novaReadyAt &&
      threats.some((t) => t.moth.y >= CONFIG.HEIGHT * 0.8 && (t.urgency < 0.7 || world.overheatUntil > world.time))) pressed.add('KeyE');
  const x = target?.x ?? CONFIG.WIDTH / 2;
  const aligned = Math.abs(x - world.warden.x) < (options.aim ?? 16);
  const shouldFarm = target && target.moth.y + target.vy * Math.max(0, (CONFIG.WARDEN_Y - 19 - target.moth.y) / (820 + target.vy)) >= Math.max(redY, farmY);
  const fire = Boolean(target && aligned && (shouldFarm || target.urgency < (options.panic ?? 0.65)));
  return { mouseSteering: true, mouseMoved: true, mouse: { x, y: 0, down: false }, keys: new Set(), pressed, fire };
}

export function photoState(world, tick, seed, scenario) {
  return {
    scenario, seed: String(seed), tick, wave: world.wave, score: world.score,
    combo: world.combo, multiplier: world.multiplier, lives: world.lives,
    alive: Object.fromEntries(Object.keys(CONFIG.ENEMIES).map((type) => [type, world.moths.filter((m) => m.type === type).length])),
    bolts: world.bolts.length, bursts: world.killFlashes.length,
    splits: world.splitEffects.length, heat: world.dangerStreak,
    overheated: world.overheatUntil > world.time, muzzle: world.warden.muzzleFlash,
    breaches: world.stats.breaches, kills: world.stats.kills,
    shotsFired: world.stats.shotsFired, shotsHit: world.stats.shotsHit,
    upgrades: { ...world.upgrades }, gameOver: world.gameOver,
  };
}

export function runPhoto(scenario, seed, ticks = 120 * 600, options = {}, visit) {
  const world = createWorld(createRng(hashSeed(seed)));
  world.startWave(1);
  let tick = 0;
  options = { ...options, memory: {} };
  for (; tick < ticks && !world.gameOver; ) {
    const controls = photoControls(world, scenario, options);
    world.update(PHOTO_STEP, controls, null);
    tick += 1;
    if (world.waveCleared && !world.gameOver) {
      if (world.upgradeChoices) {
        // Selecting a card is a UI gesture: the regular loop pauses simulation
        // on this screen, so do not advance world time while deciding.
        const choice = UPGRADE_PRIORITY.find((name) => world.upgradeChoices.includes(name));
        world.chooseUpgrade(world.upgradeChoices.indexOf(choice));
      } else if (world.waveClearTimer <= 0) world.startWave(world.wave + 1);
    }
    if (visit?.(world, tick)) break;
  }
  return { world, state: photoState(world, tick, seed, scenario) };
}
