// Exercises combat mechanisms through deterministic, fixed-seed world updates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../game/src/rng.js';
import { createWorld } from '../game/src/world.js';

let volleyId = 0;

function makeWorld(seed = 17) {
  const world = createWorld(createRng(seed));
  world.startWave(1);
  return world;
}

function hitMoth(world, moth) {
  world.bolts.push({
    x: moth.x, y: moth.y, px: moth.x, py: moth.y,
    vx: 0, vy: 0, r: 4, volleyId: volleyId++, firedWave: world.wave,
  });
  world.update(0.001, { keys: new Set(), mouse: { x: world.warden.x, y: 0, down: false } });
}

test('danger-zone kill pays double and feeds the chain', () => {
  const world = makeWorld();
  for (let kill = 0; kill < 3; kill += 1) {
    const moth = world.addMoth('drifter', 480, 530, { phase: 0, sway: 0 });
    hitMoth(world, moth);
  }

  assert.equal(world.score, 400);
  assert.equal(world.combo, 3);
  assert.equal(world.multiplier, 2);
  assert.equal(world.dangerStreak, 3);
});

test('nearby score popups stack upward by at most three levels', () => {
  const world = makeWorld();
  for (let kill = 0; kill < 6; kill += 1) {
    hitMoth(world, world.addMoth('drifter', 480, 530, { phase: 0, sway: 0 }));
  }

  const popups = world.particles.filter((particle) => particle.text);
  assert.equal(popups.length, 6);
  assert.ok(popups.some((popup) => popup.y < 520));
  assert.ok(popups.every((popup) => popup.y >= 530 - 45.1));
});

test('splitter death spawns its mites', () => {
  const world = makeWorld();
  const splitter = world.addMoth('splitter', 430, 420, { phase: 0, sway: 0 });
  const splitterHits = splitter.hp;
  for (let hit = 0; hit < splitterHits; hit += 1) hitMoth(world, splitter);

  assert.equal(world.moths.some((moth) => moth.type === 'splitter'), false);
  assert.equal(world.moths.filter((moth) => moth.type === 'mite').length, 2);
});

test('combo resets when a moth breaches the line', () => {
  const world = makeWorld();
  for (let kill = 0; kill < 3; kill += 1) {
    hitMoth(world, world.addMoth('drifter', 480, 530, { phase: 0, sway: 0 }));
  }
  assert.equal(world.multiplier, 2);

  const breacher = world.addMoth('drifter', 480, 660, { phase: 0, sway: 0 });
  world.update(0.001, { keys: new Set(), mouse: { x: world.warden.x, y: 0, down: false } });

  assert.equal(world.moths.includes(breacher), false);
  assert.equal(world.combo, 0);
  assert.equal(world.comboTimer, 0);
  assert.equal(world.multiplier, 1);
});

test('bulwark death drops the overdrive pickup', () => {
  const world = makeWorld();
  const bulwark = world.addMoth('bulwark', 520, 400, { phase: 0, sway: 0 });
  const bulwarkHits = bulwark.hp;
  for (let hit = 0; hit < bulwarkHits; hit += 1) hitMoth(world, bulwark);

  assert.equal(world.sparks.filter((spark) => spark.kind === 'overdrive').length, 1);
});
