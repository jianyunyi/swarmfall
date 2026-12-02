// Frozen dossier replays must earn their state through the same browser policy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runPhoto, PHOTO_STEP } from '../game/src/photo.js';

const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url)));
const expected = [
  { tick: 24043, wave: 8, score: 32580, combo: 9, multiplier: 4, lives: 3,
    alive: { drifter: 6, diver: 1, splitter: 1, mite: 1, bulwark: 2 } },
  { tick: 22939, wave: 8, score: 33170, combo: 10, multiplier: 4, lives: 1,
    alive: { drifter: 2, diver: 1, splitter: 1, mite: 1, bulwark: 2 } },
  { tick: 13323, wave: 5, score: 10830, combo: 0, multiplier: 1, lives: 3,
    alive: { drifter: 6, diver: 1, splitter: 0, mite: 2, bulwark: 1 } },
  { tick: 29302, wave: 10, score: 55710, combo: 0, multiplier: 1, lives: 0,
    alive: { drifter: 3, diver: 1, splitter: 2, mite: 2, bulwark: 3 } },
];

assert.deepEqual(shots.map(s => s.name), ['1-chaos.jpg', '2-redzone.jpg', '3-splitter.jpg', '4-gameover.jpg']);

for (const [index, shot] of shots.entries()) {
  test(`earned replay: ${shot.name}`, () => {
    const params = new URLSearchParams(shot.query);
    const scenario = params.get('shot');
    const waves = new Set();
    const breaches = [];
    let previousBreaches = 0;
    let previousLives = 3;
    const { world, state } = runPhoto(scenario, params.get('seed'), Number(params.get('tick')) || undefined, {}, (w, tick) => {
      waves.add(w.wave);
      if (w.stats.breaches > previousBreaches) breaches.push({ tick, wave: w.wave, count: w.stats.breaches - previousBreaches });
      previousBreaches = w.stats.breaches;
      if (w.gameOver) assert.ok(previousLives > 0, 'loss must be a live-to-dead simulation transition');
      previousLives = w.lives;
    });
    const measured = Object.fromEntries(Object.keys(expected[index]).map(key => [key, state[key]]));
    assert.deepEqual(measured, expected[index]);
    assert.deepEqual([...waves], Array.from({ length: state.wave }, (_, i) => i + 1));
    assert.equal(state.gameOver, scenario === 'gameover');
    assert.ok(state.shotsFired > 0 && state.shotsHit > 0 && state.kills > 0);
    assert.ok(world.upgrades.nova, 'earned wave-two card must be used');

    if (scenario === 'chaos') {
      assert.equal(state.bolts, 4);
      assert.equal(state.bursts, 3);
      assert.ok(state.muzzle > 0.04 && world.time >= world.warden.invulnUntil);
      assert.ok(world.moths.some(m => m.y > 496));
      assert.ok(world.moths.some(m => m.y > 300 && m.y < 496));
      assert.ok(world.moths.some(m => m.y > 120 && m.y < 300));
    } else if (scenario === 'redzone') {
      assert.equal(state.breaches, 2);
      assert.deepEqual(breaches.map(b => b.wave), [1, 1]);
      assert.ok(state.heat >= 2 && state.muzzle > 0.04);
      assert.ok(world.moths.some(m => m.type === 'diver' && m.y >= 470));
    } else if (scenario === 'splitter') {
      assert.equal(world.splitEffects.length, 1);
      const effect = world.splitEffects[0];
      assert.ok(Math.abs((effect.maxLife - effect.life) - 16 * PHOTO_STEP) < 1e-9);
      assert.ok(world.moths.some(m => m.type === 'mite' && m.vx < 0));
      assert.ok(world.moths.some(m => m.type === 'mite' && m.vx > 0));
      assert.ok(world.particles.some(p => !p.text && !p.trail));
    } else {
      assert.equal(world.stats.kills, 149);
      assert.equal(world.stats.breaches, 3);
      assert.ok(world.novaReadyAt > 0 && world.upgrades.quickWick > 0);
    }
    console.log(JSON.stringify({ name: shot.name, ...state }));
  });
}
