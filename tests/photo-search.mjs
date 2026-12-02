import { runPhoto, photoState } from '../game/src/photo.js';

const seeds = Number(process.argv[2] || 20);
const options = JSON.parse(process.argv[3] || '{}');
const scenario = process.argv[4] || 'chaos';
const results = [];
for (let seed = 1; seed <= seeds; seed++) {
  let best = null;
  let rank = -Infinity;
  const { state } = runPhoto(scenario, String(seed), 120 * 600, options, (w, tick) => {
    const eligible = scenario === 'chaos' ? w.wave >= 7 && w.wave <= 8
      : scenario === 'redzone' ? w.lives === 1 && w.stats.breaches >= 2 && w.moths.some(m => m.type === 'diver' && m.y > 470)
      : scenario === 'splitter' ? w.wave >= 3 && w.wave <= 6 && w.splitEffects.some(e => e.life < 0.3 && e.life > 0.15) && w.moths.some(m => m.type === 'mite')
      : w.gameOver && w.wave >= 7;
    if (eligible && !w.waveCleared && !w.bannerTimer) {
      const types = new Set(w.moths.map(m => m.type));
      let r = Math.min(w.score, 10000) / 1000 + w.multiplier * 3 + w.moths.length + types.size * 3 + w.killFlashes.length * 2 + (w.warden.muzzleFlash > 0 ? 2 : 0);
      if (scenario === 'chaos') {
        if (!['drifter', 'diver', 'splitter', 'bulwark'].every(t => types.has(t)) || w.warden.muzzleFlash < 0.02 || w.time < w.warden.invulnUntil || w.bolts.length < 3 || w.bolts.length > 4 || w.killFlashes.length < 2) return false;
        r += 12;
        const visible = w.moths.filter(m => m.y >= 120);
        r += new Set(visible.map(m => Math.floor(m.x / 320))).size * 4 + new Set(visible.map(m => Math.floor((m.y - 120) / 180))).size * 3;
      }
      if (scenario === 'redzone') r = w.multiplier * 15 + Math.min(w.score, 10000) / 1000 + Math.min(w.dangerStreak, 3) * 2 + (w.warden.muzzleFlash > 0 ? 10 : 0) + w.moths.length;
      if (scenario === 'splitter') r = w.moths.filter(m => m.type === 'mite').length * 10 + w.moths.length + types.size * 3 + w.splitEffects.length * 5;
      if (scenario === 'gameover') r = w.wave + Math.min(w.score, 100000) / 10000;
      if (r > rank) { rank = r; best = photoState(w, tick, seed, scenario); }
    }
    return scenario === 'chaos' ? w.wave > 8 : scenario === 'splitter' ? w.wave > 6 : false;
  });
  results.push({ options, rank, best, end: state });
}
console.log(JSON.stringify(results.sort((a,b) => b.rank - a.rank).slice(0, 8), null, 2));
