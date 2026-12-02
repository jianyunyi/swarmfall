// Owns deterministic combat, scoring, wave summaries, and run upgrades.
import { wavePlan, waveCount } from './waves.js';
import { createRng } from './rng.js';
import { CONFIG } from './config.js';

const { WIDTH, HEIGHT, WARDEN_Y, RAIL_Y, EMBER_Y } = CONFIG;
const RED_ZONE_Y = EMBER_Y - CONFIG.RED_ZONE_HEIGHT;
const FIRE_INTERVAL = CONFIG.FIRE_INTERVAL;
const KILL_SHAKE_CAP = 5;
const SCORE_POPUP_STACK_LIMIT = 4;
const SCORE_POPUP_STACK_STEP = 15;
const SCORE_POPUP_HEIGHT = 14;
const SCORE_POPUP_CHAR_WIDTH = 8.5;
const TYPE_DATA = Object.fromEntries(Object.entries(CONFIG.ENEMIES).map(([type, data]) => [type, {
  hp: data.hp, points: data.score, radius: data.radius, speed: data.speed, color: data.color,
}]));

function normalizeType(type) {
  const lower = String(type || 'drifter').toLowerCase();
  return TYPE_DATA[lower] ? lower : 'drifter';
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function moveToward(value, target, amount) {
  if (Math.abs(target - value) <= amount) return target;
  return value + Math.sign(target - value) * amount;
}

function scorePopupPosition(particles, x, y, text) {
  const width = text.length * SCORE_POPUP_CHAR_WIDTH;
  const activePopups = particles.filter((particle) => particle.text && particle.life > 0);
  const collides = (particle, candidateY) => {
    const otherWidth = particle.popupWidth || particle.text.length * SCORE_POPUP_CHAR_WIDTH;
    return Math.abs(particle.x - x) < (width + otherWidth) / 2 &&
      Math.abs(particle.y - candidateY) < SCORE_POPUP_HEIGHT;
  };
  const collisionsByLevel = [];
  for (let level = 0; level < SCORE_POPUP_STACK_LIMIT; level += 1) {
    const candidateY = y - level * SCORE_POPUP_STACK_STEP;
    const collisions = activePopups.filter((particle) => collides(particle, candidateY));
    if (collisions.length === 0) return { y: candidateY, width };
    collisionsByLevel.push(collisions);
  }

  let oldest;
  let oldestLevel = 0;
  for (let level = 0; level < collisionsByLevel.length; level += 1) {
    for (const particle of collisionsByLevel[level]) {
      if (!oldest || particle.life < oldest.life) {
        oldest = particle;
        oldestLevel = level;
      }
    }
  }
  if (oldest) {
    oldest.expiring = true;
    oldest.life = Math.min(oldest.life, 0.12);
  }
  return { y: y - oldestLevel * SCORE_POPUP_STACK_STEP, width };
}

// Creates a complete run with independently seeded cosmetic and upgrade randomness.
export function createWorld(rng, { spawnIntervalScale = 1, cosmeticRng } = {}) {
  if (!rng || typeof rng.next !== 'function') throw new TypeError('createWorld requires a seeded rng');
  const effectsRng = cosmeticRng || rng.fork?.('cosmetic') || createRng(0xC05E71C);
  if (typeof effectsRng.next !== 'function') throw new TypeError('cosmeticRng must provide next()');
  const upgradeRng = rng.fork?.('upgrades') || createRng(0xA61D3);

  const world = {
    score: 0,
    lives: 3,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    dangerStreak: 0,
    overheatUntil: 0,
    overdriveUntil: 0,
    novaReadyAt: 0,
    upgrades: { twinLanterns: 0, quickWick: 0, wideBeam: false, nova: false },
    upgradeChoices: null,
    lastUpgrade: null,
    splitterHitstopUntil: 0,
    time: 0,
    moths: [],
    bolts: [],
    particles: [],
    killFlashes: [],
    hitRings: [],
    splitEffects: [],
    sparks: [],
    warden: { x: WIDTH / 2, y: WARDEN_Y, invulnUntil: 0, recoil: 0, muzzleFlash: 0, overheatUntil: 0, overdriveUntil: 0 },
    breachFlash: 0,
    shake: 0,
    message: '',
    messageTimer: 0,
    bannerTimer: 0,
    tripleUntil: 0,
    gameOver: false,
    waveElapsed: 0,
    waveClearTimer: 0,
    waveCleared: false,
    waveTransition: false,
    stats: { kills: 0, breaches: 0, shotsFired: 0, shotsHit: 0 },
    waveStats: { shotsFired: 0, shotsHit: 0, kills: 0, maxCombo: 0 },
    waveSummary: null,
  };

  let plan = { spawns: [], interval: 1, speedScale: 1 };
  let spawnIndex = 0;
  let nextShotAt = 0;
  let volleyId = 0;
  let entityId = 1;
  let lastMouseX = WIDTH / 2;
  let overSoundPlayed = false;
  let hitVolleys = new Set();

  function sound(audio, name) {
    if (audio && typeof audio[name] === 'function') audio[name]();
  }

  function emit(events, type, detail = {}) {
    if (!events) return;
    const event = { ...detail, type, time: world.time };
    if (typeof events === 'function') events(event);
    else if (Array.isArray(events)) events.push(event);
    else if (typeof events[type] === 'function') events[type](event);
  }

  function updateMultiplier() {
    world.multiplier = Math.min(CONFIG.COMBO_MAX, 1 + Math.floor(world.combo / CONFIG.COMBO_KILLS_PER_MULTIPLIER));
  }

  function eligibleUpgrades() {
    const pool = ['nova'];
    if (world.upgrades.twinLanterns < CONFIG.TWIN_LANTERN_MAX_STREAMS - 1) pool.push('twinLanterns');
    if (world.upgrades.quickWick < CONFIG.QUICK_WICK_MAX_RATE_BONUS / CONFIG.QUICK_WICK_RATE_PER_LEVEL) pool.push('quickWick');
    if (!world.upgrades.wideBeam) pool.push('wideBeam');
    if (world.lives < CONFIG.MAX_LIVES) pool.push('spareLantern');
    return pool;
  }

  function rollUpgradeChoices() {
    const pool = eligibleUpgrades();
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const other = upgradeRng.int(0, index);
      [pool[index], pool[other]] = [pool[other], pool[index]];
    }
    return pool.slice(0, 3);
  }

  function burst(x, y, color, count = 12, size = 4, speed = 130) {
    for (let index = 0; index < count; index += 1) {
      const angle = effectsRng.range(0, Math.PI * 2);
      const velocity = effectsRng.range(speed * 0.35, speed);
      const life = effectsRng.range(0.22, 0.68);
      world.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: life,
        size: effectsRng.range(size * 0.55, size * 1.35),
        color,
      });
    }
  }

  function addHitRing(x, y, { radius = 5, growth = 76, life = 0.24, color = '#FFE0A0', lineWidth = 1.6 } = {}) {
    world.hitRings.push({ x, y, radius, growth, life, maxLife: life, color, lineWidth });
  }

  function addKillShake(impulse) {
    if (world.shake < KILL_SHAKE_CAP) {
      world.shake = Math.min(KILL_SHAKE_CAP, world.shake + impulse);
    }
  }

  function addMoth(type, x, y, options = {}) {
    const kind = normalizeType(type);
    const data = TYPE_DATA[kind];
    const phase = options.phase ?? rng.range(0, Math.PI * 2);
    const moth = {
      id: entityId++,
      type: kind,
      x: clamp(x, 24, WIDTH - 24),
      y,
      baseX: clamp(x, 24, WIDTH - 24),
      vx: options.vx ?? 0,
      vy: options.vy ?? data.speed * plan.speedScale,
      r: data.radius,
      hp: options.hp ?? data.hp,
      maxHp: options.maxHp ?? data.hp,
      age: 0,
      phase,
      hitFlash: 0,
      mode: kind === 'diver' ? 'fall' : 'fall',
      modeTimer: kind === 'diver' ? rng.range(0.7, 1.3) : 0,
      targetX: x,
      turnTimer: rng.range(0.12, 0.34),
      sway: options.sway ?? rng.range(18, 42),
      trailTimer: 0,
    };
    if (kind === 'mite') {
      moth.vx = options.vx ?? rng.range(-70, 70);
      moth.vy = options.vy ?? rng.range(135, 190) * plan.speedScale;
      moth.r = 8;
    }
    world.moths.push(moth);
    return moth;
  }

  function grantSpark() {
    world.tripleUntil = world.time + 8;
    world.message = 'TRIPLE SPARK';
    world.messageTimer = 1.05;
    burst(world.warden.x, RAIL_Y - 14, '#FFB347', 18, 4, 155);
    sound(currentAudio, 'spark');
    emit(currentEvents, 'spark', { x: world.warden.x });
  }

  function grantOverdrive() {
    world.overdriveUntil = Math.max(world.time, world.overdriveUntil) + 5;
    world.warden.overdriveUntil = world.overdriveUntil;
    world.message = 'OVERDRIVE';
    world.messageTimer = 1.05;
    burst(world.warden.x, RAIL_Y - 14, '#FFF0BC', 16, 4, 150);
    sound(currentAudio, 'spark');
    emit(currentEvents, 'overdrive', { x: world.warden.x });
  }

  // Call startWave for the first wave and after the UI's two-second clear banner.
  world.startWave = function startWave(number) {
    const n = Math.max(1, Math.floor(number));
    world.wave = n;
    plan = wavePlan(n, rng) || { spawns: [], interval: 1, speedScale: 1 };
    plan.spawns = Array.isArray(plan.spawns) ? plan.spawns : [];
    plan.interval = Math.max(0.05, Number(plan.interval) || 1);
    plan.speedScale = Math.max(0.1, Number(plan.speedScale) || 1);
    if (n === 1) plan.speedScale *= 0.85;
    if (spawnIntervalScale !== 1) {
      const scale = Math.max(0.05, Number(spawnIntervalScale) || 1);
      plan.spawns = plan.spawns.map((spawn) => ({ ...spawn, at: spawn.at * scale }));
      plan.interval *= scale;
    }
    spawnIndex = 0;
    world.waveElapsed = 0;
    world.waveStats = { shotsFired: 0, shotsHit: 0, kills: 0, maxCombo: world.combo };
    world.waveSummary = null;
    hitVolleys = new Set();
    world.waveClearTimer = 0;
    world.waveCleared = false;
    world.waveTransition = true;
    world.bannerTimer = 2;
    world.message = `WAVE ${n}`;
    world.messageTimer = 2;
    return world;
  };

  function damageWarden(reason, x, y, audio, events) {
    // A Diver collision grants a two-second shield. A line breach always costs
    // a life so that a crossing can never be hidden by the Warden's shield.
    if (reason !== 'line' && world.time < world.warden.invulnUntil) return false;
    world.lives = Math.max(0, world.lives - 1);
    if (reason === 'line') {
      if (CONFIG.OVERHEAT_CLEAR_ON_BREACH) world.dangerStreak = 0;
      world.combo = 0;
      world.comboTimer = 0;
      updateMultiplier();
    }
    world.warden.invulnUntil = world.time + 2;
    world.breachFlash = 0.5;
    world.shake = Math.max(world.shake, 10);
    world.stats.breaches += reason === 'line' ? 1 : 0;
    burst(x, y, reason === 'line' ? '#FF7847' : '#39D0D8', 22, 5, 190);
    sound(audio, reason === 'line' ? 'breach' : 'boom');
    emit(events, reason === 'line' ? 'breach' : 'wardenHit', { reason, x, y, lives: world.lives });
    if (world.lives <= 0) {
      world.gameOver = true;
      world.message = 'THE LINE HAS FALLEN';
      world.messageTimer = 4;
      if (!overSoundPlayed) {
        sound(audio, 'over');
        overSoundPlayed = true;
      }
      emit(events, 'gameOver', { score: world.score, wave: world.wave });
    }
    return true;
  }

  function fireBolts(audio, events) {
    const triple = world.time < world.tripleUntil;
    const offsets = triple ? [-15, 0, 15] : [0];
    if (world.upgrades.twinLanterns > 0) {
      if (!triple && world.upgrades.twinLanterns === 1) offsets.splice(0, offsets.length, -9, 9);
      else if (!triple && world.upgrades.twinLanterns >= 2) offsets.splice(0, offsets.length, -16, 0, 16);
      else {
        const sideStreams = world.upgrades.twinLanterns === 1 ? [25] : [-25, 25];
        offsets.push(...sideStreams);
        offsets.sort((a, b) => a - b);
      }
    }
    const shotVolley = volleyId++;
    for (const offset of offsets) {
      const x = clamp(world.warden.x + offset, 8, WIDTH - 8);
      const angle = triple && [-15, 0, 15].includes(offset) ? Math.sign(offset) * 0.09 : 0;
      world.bolts.push({
        x, y: WARDEN_Y - 19, px: x, py: WARDEN_Y - 19,
        vx: Math.sin(angle) * 820, vy: -Math.cos(angle) * 820,
        r: world.upgrades.wideBeam ? 7 : 4,
        piercesRemaining: world.upgrades.wideBeam ? 1 : 0,
        volleyId: shotVolley,
        firedWave: world.wave,
      });
    }
    world.warden.recoil = 0.18;
    world.warden.muzzleFlash = 0.085;
    world.stats.shotsFired += 1;
    world.waveStats.shotsFired += 1;
    const rate = 1 + world.upgrades.quickWick * CONFIG.QUICK_WICK_RATE_PER_LEVEL;
    nextShotAt = world.time + FIRE_INTERVAL / (rate * (world.overdriveUntil > world.time ? 2 : 1));
    sound(audio, 'shoot');
    emit(events, 'shot', { x: world.warden.x, triple });
  }

  function killMoth(moth, audio, events) {
    const index = world.moths.indexOf(moth);
    if (index < 0) return;
    world.moths.splice(index, 1);
    world.stats.kills += 1;
    world.waveStats.kills += 1;
    const redZone = moth.y >= RED_ZONE_Y;
    if (redZone) {
      world.dangerStreak += 1;
      world.combo += 1;
      world.comboTimer = CONFIG.COMBO_WINDOW_SECONDS;
      world.waveStats.maxCombo = Math.max(world.waveStats.maxCombo, world.combo);
      updateMultiplier();
      if (world.dangerStreak === CONFIG.OVERHEAT_KILLS && world.overheatUntil <= world.time) {
        world.overheatUntil = world.time + CONFIG.OVERHEAT_SECONDS;
        world.warden.overheatUntil = world.overheatUntil;
        sound(audio, 'overheat');
      }
    } else {
      if (CONFIG.OVERHEAT_CLEAR_ON_NORMAL_KILL) world.dangerStreak = 0;
    }
    const base = TYPE_DATA[moth.type].points;
    const points = Math.round(base * (redZone ? CONFIG.DANGER_MULT : 1) * world.multiplier);
    world.score += points;
    if (moth.type === 'bulwark') {
      burst(moth.x, moth.y, '#E4DFFF', 10, 5.5, 220);
      burst(moth.x, moth.y, TYPE_DATA[moth.type].color, 2, 4, 165);
      addHitRing(moth.x, moth.y, { radius: 12, growth: 190, life: 0.42, color: '#E5D9EE', lineWidth: 3 });
      addKillShake(3.8);
      sound(audio, 'armorCrack');
    } else {
      burst(moth.x, moth.y, TYPE_DATA[moth.type].color, 10, 4, 155);
      sound(audio, 'lightKill');
    }
    world.killFlashes ||= [];
    world.killFlashes.push({ x: moth.x, y: moth.y, life: 0.15, maxLife: 0.15, color: TYPE_DATA[moth.type].color });
    const scoreLabel = redZone ? ' · DANGER ×2' : '';
    const popupText = `+${points}${scoreLabel}`;
    const popup = scorePopupPosition(world.particles, moth.x, moth.y, popupText);
    world.particles.push({
      x: moth.x,
      y: popup.y,
      vx: 0,
      vy: -30,
      life: 1.05,
      maxLife: 1.05,
      color: redZone ? '#FFE0A0' : '#F6EDD8',
      text: popupText,
      popupWidth: popup.width,
    });
    emit(events, 'kill', { enemyType: moth.type, x: moth.x, y: moth.y, redZone, points, score: world.score });

    if (moth.type === 'splitter') {
      world.splitterHitstopUntil = Math.max(world.splitterHitstopUntil, world.time + 0.04);
      addMoth('mite', moth.x - 12, moth.y, { vx: -90, vy: 170 });
      addMoth('mite', moth.x + 12, moth.y, { vx: 90, vy: 170 });
      burst(moth.x, moth.y, '#F6EDD8', 2, 3, 125);
      world.splitEffects.push({ x: moth.x, y: moth.y, life: 0.34, maxLife: 0.34, distance: 0 });
    }
    if (moth.type === 'bulwark') {
      world.sparks.push({ x: moth.x, y: moth.y, age: 0, phase: 0, vx: 0, vy: 82, kind: 'overdrive' });
      emit(events, 'overdriveDrop', { x: moth.x, y: moth.y });
    } else if (rng.next() < 0.08) {
      world.sparks.push({
        x: moth.x,
        y: moth.y,
        age: 0,
        phase: rng.range(0, Math.PI * 2),
        vx: rng.range(-28, 28),
        vy: rng.range(70, 108),
      });
      emit(events, 'sparkDrop', { x: moth.x, y: moth.y });
    }
  }

  function hitMoth(moth, audio, events) {
    moth.hp -= 1;
    moth.hitFlash = 0.16;
    addHitRing(moth.x, moth.y, {
      radius: moth.type === 'bulwark' ? 7 : 4,
      growth: moth.type === 'bulwark' ? 54 : 72,
      life: 0.22,
      color: moth.type === 'bulwark' ? '#E4DFFF' : '#FFE0A0',
    });
    burst(moth.x, moth.y, moth.type === 'bulwark' ? '#F6EDD8' : '#FFB347', 5, 2.4, 75);
    sound(audio, 'hit');
    emit(events, 'hit', { enemyType: moth.type, hp: moth.hp, x: moth.x, y: moth.y });
    if (moth.hp <= 0) killMoth(moth, audio, events);
  }

  function updateMoth(moth, dt) {
    moth.age += dt;
    moth.trailTimer -= dt;
    moth.hitFlash = Math.max(0, moth.hitFlash - dt);
    const speed = TYPE_DATA[moth.type].speed * plan.speedScale;
    if (moth.type === 'drifter') {
      moth.y += speed * dt;
      moth.x = clamp(moth.baseX + Math.sin(moth.age * 2.7 + moth.phase) * moth.sway, 20, WIDTH - 20);
    } else if (moth.type === 'diver') {
      if (moth.mode === 'fall') {
        moth.y += speed * dt;
        moth.x = clamp(moth.baseX + Math.sin(moth.age * 1.9 + moth.phase) * 9, 20, WIDTH - 20);
        moth.modeTimer -= dt;
        if (moth.modeTimer <= 0) {
          moth.mode = 'telegraph';
          moth.modeTimer = 0.62;
        }
      } else if (moth.mode === 'telegraph') {
        moth.y += speed * 0.45 * dt;
        moth.modeTimer -= dt;
        if (moth.modeTimer <= 0) {
          moth.mode = 'dive';
          moth.targetX = world.warden.x;
          moth.vy = 250 * plan.speedScale;
          moth.vx = clamp((moth.targetX - moth.x) * 1.6, -260, 260);
          moth.modeTimer = 1.1;
        }
      } else {
        moth.x = clamp(moth.x + moth.vx * dt, 14, WIDTH - 14);
        moth.y += moth.vy * dt;
        moth.modeTimer -= dt;
        moth.vx = moveToward(moth.vx, clamp((moth.targetX - moth.x) * 1.5, -300, 300), 120 * dt);
      }
    } else if (moth.type === 'mite') {
      moth.turnTimer -= dt;
      if (moth.turnTimer <= 0) {
        moth.turnTimer = rng.range(0.12, 0.3);
        moth.vx = clamp(moth.vx + rng.range(-110, 110), -190, 190);
      }
      moth.x = clamp(moth.x + moth.vx * dt, 10, WIDTH - 10);
      if (moth.x <= 10 || moth.x >= WIDTH - 10) moth.vx *= -0.75;
      moth.y += moth.vy * dt;
    } else {
      const sway = moth.type === 'splitter' ? 10 : 5;
      moth.y += speed * dt;
      moth.x = clamp(moth.baseX + Math.sin(moth.age * 1.2 + moth.phase) * sway, 24, WIDTH - 24);
    }
    if (moth.trailTimer <= 0) {
      moth.trailTimer = 0.06;
      const life = effectsRng.range(0.32, 0.42);
      world.particles.push({ x: moth.x, y: moth.y + 5, px: moth.x, py: moth.y - 10, vx: 0, vy: 0, life, maxLife: life, size: effectsRng.range(1.2, 2.1), color: '#FF9A55', trail: true });
    }
  }

  function update(dt, input = {}, audio, events) {
    const step = Math.max(0, Math.min(0.1, Number(dt) || 0));
    if (step === 0) return world;
    world.time += step;
    world.breachFlash = Math.max(0, world.breachFlash - step);
    world.shake = Math.max(0, world.shake - 28 * step);
    world.warden.recoil = Math.max(0, world.warden.recoil - step);
    world.warden.muzzleFlash = Math.max(0, world.warden.muzzleFlash - step);
    world.messageTimer = Math.max(0, world.messageTimer - step);
    if (world.messageTimer === 0 && world.waveClearTimer === 0) world.message = '';
    currentAudio = audio;
    currentEvents = events;

    if (world.comboTimer > 0) {
      world.comboTimer = Math.max(0, world.comboTimer - step);
      if (world.comboTimer === 0) {
        world.combo = 0;
        updateMultiplier();
      }
    }

    const mouse = input.mouse || { x: world.warden.x, y: 0, down: false };
    const mouseX = Number.isFinite(mouse.x) ? mouse.x : world.warden.x;
    const mouseSteered = Boolean(input.autopilot || (input.mouseSteering === true) ||
      (input.mouseSteering === undefined && (input.mouseMoved || Math.abs(mouseX - lastMouseX) > 0.01)));
    lastMouseX = mouseX;
    if (mouseSteered) {
      world.warden.x = moveToward(world.warden.x, clamp(mouseX, 30, 930), 520 * step);
    } else {
      const keys = input.keys || new Set();
      const left = keys.has?.('ArrowLeft') || keys.has?.('KeyA') || input.left;
      const right = keys.has?.('ArrowRight') || keys.has?.('KeyD') || input.right;
      world.warden.x = clamp(world.warden.x + ((right ? 1 : 0) - (left ? 1 : 0)) * 520 * step, 30, 930);
    }

    if (world.gameOver) {
      updateParticles(step);
      return world;
    }

    // Wave banners pause incoming spawns for two seconds; the world clock still advances.
    let activeStep = step;
    if (world.bannerTimer > 0) {
      const bannerStep = Math.min(world.bannerTimer, activeStep);
      world.bannerTimer = Math.max(0, world.bannerTimer - bannerStep);
      activeStep -= bannerStep;
      if (world.bannerTimer === 0) {
        world.waveTransition = false;
        sound(audio, 'wave');
        emit(events, 'waveStart', { wave: world.wave });
      }
    }

    if (activeStep > 0 && !world.waveCleared) {
      world.waveElapsed += activeStep;
      while (spawnIndex < plan.spawns.length && Number(plan.spawns[spawnIndex].at) <= world.waveElapsed) {
        const spawn = plan.spawns[spawnIndex++];
        addMoth(spawn.type, clamp(Number(spawn.x) || rng.range(40, 920), 40, 920), -24);
      }
    }

    const keys = input.keys || new Set();
    if (input.pressed?.has?.('KeyE')) world.activateNova(audio, events);
    const firing = Boolean(input.fire || keys.has?.('Space') || mouse.down);
    if (firing && world.overheatUntil <= world.time && world.time + 1e-9 >= nextShotAt) fireBolts(audio, events);

    for (const moth of [...world.moths]) updateMoth(moth, step);

    // Bolts travel upward and are consumed by the first body they touch.
    for (let boltIndex = world.bolts.length - 1; boltIndex >= 0; boltIndex -= 1) {
      const bolt = world.bolts[boltIndex];
      bolt.px = bolt.x;
      bolt.py = bolt.y;
      bolt.x += bolt.vx * step;
      bolt.y += bolt.vy * step;
      if (bolt.y < -12 || bolt.x < -12 || bolt.x > WIDTH + 12) {
        world.bolts.splice(boltIndex, 1);
        continue;
      }
      let struck = false;
      for (const moth of [...world.moths]) {
        const dx = bolt.x - moth.x;
        const dy = bolt.y - moth.y;
        const radius = moth.r + bolt.r;
        if (dx * dx + dy * dy <= radius * radius) {
          if (bolt.firedWave === world.wave && !hitVolleys.has(bolt.volleyId)) {
            hitVolleys.add(bolt.volleyId);
            world.stats.shotsHit += 1;
            world.waveStats.shotsHit += 1;
          }
          const canPierce = bolt.piercesRemaining > 0;
          if (canPierce) bolt.piercesRemaining -= 1;
          else world.bolts.splice(boltIndex, 1);
          hitMoth(moth, audio, events);
          struck = true;
          if (!canPierce) break;
        }
      }
      if (struck) continue;
      for (let sparkIndex = world.sparks.length - 1; sparkIndex >= 0; sparkIndex -= 1) {
        const spark = world.sparks[sparkIndex];
        const dx = bolt.x - spark.x;
        const dy = bolt.y - spark.y;
        if (dx * dx + dy * dy <= 16 * 16) {
          world.bolts.splice(boltIndex, 1);
          world.sparks.splice(sparkIndex, 1);
          if (spark.kind === 'overdrive') grantOverdrive(); else grantSpark();
          struck = true;
          break;
        }
      }
    }

    for (const spark of [...world.sparks]) {
      spark.age += step;
      spark.x = clamp(spark.x + (spark.vx + Math.sin(spark.age * 4 + spark.phase) * 16) * step, 12, WIDTH - 12);
      spark.y += spark.vy * step;
      if (spark.y >= RAIL_Y) {
        world.sparks.splice(world.sparks.indexOf(spark), 1);
        if (spark.kind === 'overdrive') grantOverdrive(); else grantSpark();
      } else if (spark.age > 12) {
        world.sparks.splice(world.sparks.indexOf(spark), 1);
      }
    }

    for (const moth of [...world.moths]) {
      // A Diver is a direct threat to the Warden before it can cross the line.
      if (moth.type === 'diver' && moth.mode === 'dive' && Math.abs(moth.x - world.warden.x) < moth.r + 19 && Math.abs(moth.y - WARDEN_Y) < moth.r + 16) {
        world.moths.splice(world.moths.indexOf(moth), 1);
        burst(moth.x, moth.y, '#39D0D8', 18, 4, 165);
        damageWarden('diver', moth.x, moth.y, audio, events);
        continue;
      }
      if (moth.y + moth.r >= EMBER_Y) {
        world.moths.splice(world.moths.indexOf(moth), 1);
        burst(moth.x, EMBER_Y, '#FF7847', 20, 4.5, 175);
        damageWarden('line', moth.x, EMBER_Y, audio, events);
      }
    }

    updateParticles(step);
    world.bolts = world.bolts.filter((bolt) => bolt.y > -20);

    if (activeStep > 0 && !world.waveCleared && spawnIndex >= plan.spawns.length && world.moths.length === 0) {
      world.waveCleared = true;
      world.waveClearTimer = CONFIG.WAVE_SUMMARY_SECONDS;
      const accuracy = world.waveStats.shotsFired
        ? world.waveStats.shotsHit / world.waveStats.shotsFired
        : 0;
      const baseBonus = 100 * world.wave;
      const accuracyBonus = accuracy >= 0.8 ? Math.round((baseBonus * 0.5) / 10) * 10 : 0;
      const bonus = baseBonus + accuracyBonus;
      world.score += bonus;
      world.waveSummary = {
        wave: world.wave,
        bonus,
        accuracy: Math.round(accuracy * 100),
        maxCombo: world.waveStats.maxCombo,
        score: world.score,
        timer: CONFIG.WAVE_SUMMARY_SECONDS,
      };
      world.message = 'SWARM CLEARED';
      world.messageTimer = CONFIG.WAVE_SUMMARY_SECONDS;
      if (CONFIG.UPGRADE_WAVES.includes(world.wave)) world.upgradeChoices = rollUpgradeChoices();
      emit(events, 'waveClear', { wave: world.wave });
    } else if (world.waveCleared && !world.gameOver) {
      world.waveClearTimer = Math.max(0, world.waveClearTimer - step);
      // The main loop owns the clear banner and starts the next wave afterward.
    }
    return world;
  }

  function updateParticles(dt) {
    for (const particle of world.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.max(0, 1 - 1.8 * dt);
      particle.vy += 45 * dt;
    }
    world.particles = world.particles.filter((particle) => particle.life > 0);
    for (const flash of world.killFlashes || []) flash.life -= dt;
    world.killFlashes = (world.killFlashes || []).filter((flash) => flash.life > 0);
    for (const ring of world.hitRings) {
      ring.life -= dt;
      ring.radius += ring.growth * dt;
    }
    world.hitRings = world.hitRings.filter((ring) => ring.life > 0);
    for (const effect of world.splitEffects) {
      effect.life -= dt;
      effect.distance += 132 * dt;
    }
    world.splitEffects = world.splitEffects.filter((effect) => effect.life > 0);
  }

  // Produces an input-shaped control object for deterministic attract and screenshot runs.
  // Pass it to update() on the same simulation step; firing is enabled only when aligned.
  world.autopilot = function autopilot(dt, options = {}) {
    const active = world.moths.filter((moth) => moth.y < EMBER_Y);
    let target = WIDTH / 2;
    if (active.length) {
      active.sort((a, b) => b.y - a.y);
      const threat = active[0];
      target = threat.mode === 'dive' ? threat.targetX : threat.x;
      target = clamp(target, 30, 930);
    }
    const alignment = Math.abs(world.warden.x - target) <= 32;
    const shouldFire = options.fire !== false && active.length > 0 && alignment;
    return {
      autopilot: true,
      mouseMoved: true,
      mouse: { x: target, y: 0, down: false },
      keys: new Set(),
      fire: shouldFire,
    };
  };

  // Adds a moth using the same constructor as seeded wave spawns.
  world.addMoth = addMoth;

  // Applies the chosen card and closes the choice screen.
  world.chooseUpgrade = function chooseUpgrade(index) {
    if (!Array.isArray(world.upgradeChoices)) return false;
    const choice = world.upgradeChoices[index];
    if (!choice) return false;
    if (choice === 'twinLanterns') world.upgrades.twinLanterns = Math.min(CONFIG.TWIN_LANTERN_MAX_STREAMS - 1, world.upgrades.twinLanterns + 1);
    else if (choice === 'quickWick') world.upgrades.quickWick = Math.min(CONFIG.QUICK_WICK_MAX_RATE_BONUS / CONFIG.QUICK_WICK_RATE_PER_LEVEL, world.upgrades.quickWick + 1);
    else if (choice === 'wideBeam') world.upgrades.wideBeam = true;
    else if (choice === 'spareLantern') world.lives = Math.min(CONFIG.MAX_LIVES, world.lives + 1);
    else if (choice === 'nova') {
      world.upgrades.nova = true;
      world.novaReadyAt = world.time;
    }
    world.lastUpgrade = choice;
    world.upgradeChoices = null;
    emit(currentEvents, 'upgrade', { upgrade: choice });
    return true;
  };

  // Clears moths in the bottom fifth of the field when the Nova ability is ready.
  world.activateNova = function activateNova(audio, events) {
    if (!world.upgrades.nova || world.time < world.novaReadyAt) return false;
    world.novaReadyAt = world.time + CONFIG.NOVA_COOLDOWN_SECONDS;
    let target = world.moths.find((moth) => moth.y >= HEIGHT * 0.8);
    while (target) {
      killMoth(target, audio, events);
      target = world.moths.find((moth) => moth.y >= HEIGHT * 0.8);
    }
    emit(events, 'nova', { readyAt: world.novaReadyAt });
    sound(audio, 'spark');
    return true;
  };

  // Useful to scripted demos that need a visible loss without fabricating internal state.
  world.letBreach = function letBreach(x = world.warden.x) {
    world.moths.push({
      id: entityId++, type: 'drifter', x, y: EMBER_Y - 12, baseX: x, vx: 0, vy: 30,
      r: 17, hp: 1, maxHp: 1, age: 0, phase: 0, hitFlash: 0, mode: 'fall', modeTimer: 0,
      targetX: x, turnTimer: 1, sway: 0,
    });
  };

  // Keep optional callbacks scoped to the current update, avoiding ambient event state.
  let currentAudio;
  let currentEvents;
  world.update = update;
  world.waveCount = waveCount;
  world.constants = { width: WIDTH, height: HEIGHT, wardenY: WARDEN_Y, railY: RAIL_Y, emberY: EMBER_Y, redZoneY: RED_ZONE_Y };
  return world;
}
