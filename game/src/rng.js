// Small deterministic random helpers used by the game simulation.
// Hashes arbitrary seed values into a stable unsigned integer.
export function hashSeed(value) {
  const text = String(value ?? '');
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Creates a reproducible random stream with labeled independent forks.
export function createRng(seed = Date.now()) {
  const rootSeed = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  let state = rootSeed;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    fork(label) {
      return createRng(hashSeed(`${rootSeed}:${String(label)}`));
    },
    range(min, max) {
      return min + (max - min) * next();
    },
    int(min, max) {
      return Math.floor(min + (max - min + 1) * next());
    },
    pick(array) {
      return array.length ? array[Math.floor(next() * array.length)] : undefined;
    },
    sign() {
      return next() < 0.5 ? -1 : 1;
    },
  };
}
