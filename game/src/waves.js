// Wave composition is separate from the world so a seed can replay a watch.
import { CONFIG } from './config.js';
const normaliseWave = (n) => Math.max(1, Math.floor(Number(n) || 1));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Returns the authored enemy count for one endlessly escalating wave.
export function waveCount(n) {
  return Math.min(CONFIG.WAVE_ENEMY_COUNT_CAP, Math.round(8 * Math.pow(1.12, Math.min(CONFIG.WAVE_ESCALATION_CAP, normaliseWave(n) - 1))));
}

// Builds the seeded spawn schedule for one endless wave.
export function wavePlan(n, rng) {
  const wave = normaliseWave(n);
  const count = waveCount(wave);
  const speedScale = Math.min(CONFIG.WAVE_SPEED_SCALE_CAP, Math.pow(1.12, wave - 1));
  const interval = Math.max(0.27, 0.82 / Math.pow(1.055, wave - 1));
  const divers = wave >= 2 ? Math.max(2, Math.floor(count * Math.min(0.32, 0.2 + wave * 0.009))) : 0;
  const splitters = wave >= 3 ? Math.max(1, Math.floor(count * Math.min(0.2, 0.08 + wave * 0.01))) : 0;
  const bulwarks = wave >= 4 ? Math.max(wave >= 6 ? 2 : 1, Math.floor(count * Math.min(0.19, 0.07 + wave * 0.007))) : 0;
  const types = [
    ...Array(count - divers - splitters - bulwarks).fill('drifter'),
    ...Array(divers).fill('diver'),
    ...Array(splitters).fill('splitter'),
    ...Array(bulwarks).fill('bulwark'),
  ];

  // Shuffle the deck, not the finished schedule: timestamps stay ordered.
  for (let i = types.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    [types[i], types[j]] = [types[j], types[i]];
  }

  // A paired armoured formation is occasional, while the total stays fixed.
  let pairAt = -1;
  if (wave >= 6 && rng.next() < 0.65) {
    const first = types.indexOf('bulwark');
    types.splice(first, 1);
    types.splice(types.indexOf('bulwark'), 1);
    pairAt = rng.int(1, types.length - 1);
    types.splice(pairAt, 0, 'bulwark', 'bulwark');
  }

  const spawns = [];
  let at = 0;
  let streamX = rng.range(160, 800);
  let streamDirection = rng.sign();
  for (let i = 0; i < types.length; i += 1) {
    let x;
    if (wave >= 6) {
      // Short sweeping streams alternate with loose, full-width arrivals.
      if (i % 4 === 0) {
        streamX = rng.range(130, 830);
        streamDirection = rng.sign();
      }
      x = i % 4 === 3 ? rng.range(40, 920) : streamX + streamDirection * (i % 4) * 94;
    } else {
      // Jittered lanes introduce readable gaps without empty halves of sky.
      x = 90 + ((i * 3 + wave) % 7) * 130 + rng.range(-34, 34);
    }
    if (i === pairAt) x = rng.range(130, 740);
    if (i === pairAt + 1 && pairAt >= 0) {
      x = spawns[i - 1].x + 126;
      at = spawns[i - 1].at;
    }
    spawns.push({ type: types[i], at, x: clamp(x, 40, 920) });
    const jitter = wave === 1 ? rng.range(0.96, 1.12) : rng.range(0.76, 1.2);
    at += interval * jitter;
    if (wave >= 6 && i % 4 === 3) at += interval * 0.55;
  }
  return { spawns, interval, speedScale };
}
