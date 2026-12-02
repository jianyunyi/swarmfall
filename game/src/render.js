// Draws the complete arcade scene and every canvas-based screen.
import { CONFIG } from './config.js';

const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;
const RAIL_Y = CONFIG.RAIL_Y;
const EMBER_Y = CONFIG.EMBER_Y;
const RED_TOP = EMBER_Y - CONFIG.RED_ZONE_HEIGHT;
const C = {
  night: '#0B1026', horizon: '#141B3D', ember: '#FFB347', hot: '#FF7847',
  moth: '#FF4D8D', diver: '#39D0D8', splitter: '#35D07F', bulwark: '#C7B9D8', cream: '#F6EDD8',
};

// Fixed coordinates keep the sky still and every screenshot reproducible.
const STARS = Array.from({ length: 88 }, (_, i) => ({
  x: (i * 197 + 37) % W,
  y: (i * 83 + 19) % 470,
  r: i % 13 === 0 ? 1.7 : (i % 4 === 0 ? 1.15 : 0.65),
  a: 0.18 + ((i * 17) % 63) / 100,
  phase: (i * 0.73) % (Math.PI * 2),
}));

function roundedRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, color, blur = 16) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function clearGlow(ctx) {
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
}

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#070B1B');
  sky.addColorStop(0.58, '#0A0F24');
  sky.addColorStop(1, '#101633');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const haze = ctx.createRadialGradient(495, 350, 35, 495, 350, 470);
  haze.addColorStop(0, 'rgba(50,62,112,0.19)');
  haze.addColorStop(1, 'rgba(11,16,38,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, 640);

  for (const star of STARS) {
    const twinkle = 0.78 + 0.22 * Math.sin(time * 1.3 + star.phase);
    ctx.globalAlpha = star.a * twinkle;
    ctx.fillStyle = iColor(star);
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
    if (star.r > 1.5) {
      ctx.globalAlpha *= 0.52;
      ctx.fillRect(star.x - 4, star.y - 0.4, 8, 0.8);
      ctx.fillRect(star.x - 0.4, star.y - 4, 0.8, 8);
    }
  }
  ctx.globalAlpha = 1;

  // Layered distant rooftops with warm windows.
  ctx.fillStyle = '#111832';
  ctx.beginPath();
  ctx.moveTo(0, 518);
  const roofA = [0, 536, 54, 536, 54, 500, 74, 500, 74, 517, 101, 517, 101, 481, 128, 481, 128, 516, 156, 516, 156, 489, 182, 489, 182, 522, 222, 522, 222, 493, 247, 493, 247, 516, 279, 516, 279, 477, 308, 477, 308, 514, 336, 514, 336, 494, 365, 494, 365, 526, 405, 526, 405, 501, 439, 501, 439, 527, 487, 527, 487, 492, 517, 492, 517, 519, 557, 519, 557, 484, 583, 484, 583, 514, 615, 514, 615, 493, 648, 493, 648, 525, 684, 525, 684, 481, 715, 481, 715, 513, 751, 513, 751, 490, 779, 490, 779, 519, 814, 519, 814, 477, 843, 477, 843, 515, 880, 515, 880, 493, 910, 493, 910, 521, 960, 521];
  for (let i = 0; i < roofA.length; i += 2) ctx.lineTo(roofA[i], roofA[i + 1]);
  ctx.lineTo(W, 575); ctx.lineTo(0, 575); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#171E40';
  ctx.beginPath();
  ctx.moveTo(0, 563);
  const roofB = [0, 580, 66, 580, 66, 546, 88, 546, 88, 575, 122, 575, 122, 540, 151, 540, 151, 571, 193, 571, 193, 548, 226, 548, 226, 576, 263, 576, 263, 535, 292, 535, 292, 571, 331, 571, 331, 547, 369, 547, 369, 579, 416, 579, 416, 542, 447, 542, 447, 572, 488, 572, 488, 544, 519, 544, 519, 577, 558, 577, 558, 535, 588, 535, 588, 570, 622, 570, 622, 549, 665, 549, 665, 581, 700, 581, 700, 541, 730, 541, 730, 573, 772, 573, 772, 543, 803, 543, 803, 579, 843, 579, 843, 537, 874, 537, 874, 571, 912, 571, 912, 547, 940, 547, 940, 577, 960, 577];
  for (let i = 0; i < roofB.length; i += 2) ctx.lineTo(roofB[i], roofB[i + 1]);
  ctx.lineTo(W, 622); ctx.lineTo(0, 622); ctx.closePath(); ctx.fill();

  for (let i = 0; i < 37; i += 1) {
    const x = 16 + ((i * 139) % 930);
    const y = 548 + ((i * 23) % 57);
    ctx.globalAlpha = 0.24 + ((i * 7) % 5) * 0.07;
    ctx.fillStyle = i % 4 === 0 ? C.hot : C.ember;
    ctx.fillRect(x, y, i % 3 === 0 ? 3 : 2, 5 + (i % 4));
  }
  ctx.globalAlpha = 1;
  const skylineMist = ctx.createLinearGradient(0, 470, 0, 620);
  skylineMist.addColorStop(0, 'rgba(20,27,61,0)');
  skylineMist.addColorStop(1, 'rgba(8,12,29,0.68)');
  ctx.fillStyle = skylineMist;
  ctx.fillRect(0, 470, W, 150);
}

function iColor(star) {
  return star.r > 1.5 ? '#FFE3AA' : '#CFD8FF';
}

function drawDangerZone(ctx, time) {
  ctx.save();
  const pulse = 0.78 + 0.22 * Math.sin(time * 3.1);
  const danger = ctx.createLinearGradient(0, RED_TOP, 0, EMBER_Y);
  danger.addColorStop(0, `rgba(255,120,71,${0.025 * pulse})`);
  danger.addColorStop(0.48, `rgba(255,102,57,${0.075 * pulse})`);
  danger.addColorStop(1, `rgba(255,126,48,${0.18 * pulse})`);
  ctx.fillStyle = danger;
  ctx.fillRect(0, RED_TOP, W, EMBER_Y - RED_TOP);

  ctx.save();
  ctx.setLineDash([7, 11]);
  ctx.lineDashOffset = -time * 15;
  ctx.strokeStyle = 'rgba(255,179,71,0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, RED_TOP + 0.5);
  ctx.lineTo(W, RED_TOP + 0.5);
  ctx.stroke();
  ctx.restore();

  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.letterSpacing = '0.18em';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,179,71,0.72)';
  ctx.fillText(`DANGER ZONE · KILLS ×${CONFIG.DANGER_MULT}`, 20, RED_TOP + 18);
  ctx.fillStyle = 'rgba(255,120,71,0.78)';
  ctx.fillText('LETHAL EMBER LINE', 20, EMBER_Y + 18);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawRail(ctx, time) {
  const flicker = 0.78 + Math.sin(time * 17) * 0.08 + Math.sin(time * 6.4) * 0.06;
  ctx.save();
  ctx.globalAlpha = flicker;
  glow(ctx, C.hot, 18);
  ctx.fillStyle = 'rgba(255,120,71,0.23)';
  ctx.fillRect(0, RAIL_Y - 7, W, 15);
  clearGlow(ctx);
  const rail = ctx.createLinearGradient(0, 0, W, 0);
  rail.addColorStop(0, '#A94C46');
  rail.addColorStop(0.18, C.ember);
  rail.addColorStop(0.5, '#FFE5A1');
  rail.addColorStop(0.82, C.ember);
  rail.addColorStop(1, '#A94C46');
  ctx.fillStyle = rail;
  ctx.fillRect(0, RAIL_Y - 1, W, 3);
  ctx.fillStyle = 'rgba(255,179,71,0.4)';
  ctx.fillRect(0, RAIL_Y + 3, W, 1);
  ctx.restore();
}

function mothColor(type) {
  if (type === 'diver') return C.diver;
  if (type === 'bulwark') return C.bulwark;
  if (type === 'splitter') return C.splitter;
  if (type === 'mite') return C.moth;
  return C.moth;
}

function fillWing(ctx, redZone) {
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = redZone ? 'rgba(255,88,78,0.95)' : 'rgba(255,229,210,0.58)';
  ctx.lineWidth = redZone ? 1.8 : 1;
  if (redZone) {
    glow(ctx, '#FF4E46', 5);
  }
  ctx.stroke();
  clearGlow(ctx);
  ctx.restore();
}

function drawMoth(ctx, moth, time) {
  const type = moth.type || 'drifter';
  const x = moth.x || 0;
  const y = moth.y || 0;
  const r = Math.max(3, moth.r || (type === 'bulwark' ? 29 : type === 'splitter' ? 23 : type === 'mite' ? 7 : 15));
  const flap = Math.sin((moth.age || time) * (type === 'mite' ? 19 : 10) + (moth.phase || 0)) * 0.18;
  const base = mothColor(type);
  const hit = (moth.hitFlash || 0) > 0;
  const body = hit ? C.cream : base;
  const redZone = y >= RED_TOP;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(type === 'diver' ? -0.1 : Math.sin((moth.phase || 0) + time * 0.5) * 0.035);
  glow(ctx, base, type === 'bulwark' ? 9 : type === 'mite' ? 3 : 5);

  if (type === 'drifter') {
    // Two soft crescent wings cradle the single luminous body.
    ctx.fillStyle = hit ? '#FFF4E0' : '#C82D72';
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.08);
    ctx.quadraticCurveTo(-r * (1.22 + flap), -r * 1.12, -r * 1.45, -r * 0.12);
    ctx.quadraticCurveTo(-r * 1.22, r * 0.86, -r * 0.22, r * 0.48);
    ctx.closePath(); fillWing(ctx, redZone);
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.08);
    ctx.quadraticCurveTo(r * (1.22 + flap), -r * 1.12, r * 1.45, -r * 0.12);
    ctx.quadraticCurveTo(r * 1.22, r * 0.86, r * 0.22, r * 0.48);
    ctx.closePath(); fillWing(ctx, redZone);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.43, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE8C8';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.12, r * 0.18, r * 0.27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = Math.max(1, r * 0.075);
    ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.45); ctx.quadraticCurveTo(-r * 0.55, -r * 1.1, -r * 0.78, -r * 0.86); ctx.moveTo(r * 0.1, -r * 0.45); ctx.quadraticCurveTo(r * 0.55, -r * 1.1, r * 0.78, -r * 0.86); ctx.stroke();
  } else if (type === 'diver') {
    ctx.fillStyle = hit ? '#FFF4E0' : '#1E9CA9';
    ctx.beginPath(); ctx.moveTo(0, r * 1.52); ctx.lineTo(-r * 1.45, -r * 0.04); ctx.quadraticCurveTo(-r * 0.72, -r * 0.08, -r * 0.2, -r * 0.65); ctx.lineTo(0, -r * 0.39); ctx.lineTo(r * 0.2, -r * 0.65); ctx.quadraticCurveTo(r * 0.72, -r * 0.08, r * 1.45, -r * 0.04); ctx.closePath(); fillWing(ctx, redZone);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(0, r * 1.42); ctx.quadraticCurveTo(-r * 0.36, r * 0.28, -r * 0.25, -r * 0.62); ctx.quadraticCurveTo(0, -r, r * 0.25, -r * 0.62); ctx.quadraticCurveTo(r * 0.36, r * 0.28, 0, r * 1.42); ctx.fill();
    ctx.fillStyle = '#E9FFFF'; ctx.fillRect(-r * 0.1, -r * 0.38, r * 0.2, r * 0.25);
    if (moth.mode === 'telegraph') {
      const pulse = 0.55 + 0.45 * Math.sin(time * 20 + (moth.phase || 0));
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#C9FFFF'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * (1.65 + pulse * 0.25), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (type === 'splitter') {
    ctx.fillStyle = hit ? '#FFF4E0' : '#168B5B';
    ctx.strokeStyle = 'rgba(173,255,208,0.78)';
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath(); ctx.moveTo(0, r * 0.25); ctx.lineTo(-r * 0.38, r * 0.98); ctx.moveTo(0, r * 0.25); ctx.lineTo(r * 0.38, r * 0.98); ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.12, -r * 0.18);
      ctx.quadraticCurveTo(side * r * 1.22, -r * 1.12, side * r * 1.13, -r * 0.02);
      ctx.quadraticCurveTo(side * r * 1.04, r * 0.74, side * r * 0.16, r * 0.38);
      ctx.closePath(); fillWing(ctx, redZone);
    }
    ctx.fillStyle = '#78E5A7';
    ctx.beginPath(); ctx.ellipse(-r * 0.34, 0, r * 0.4, r * 0.5, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.34, 0, r * 0.4, r * 0.5, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.24, r * 0.67, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(8,70,47,0.8)'; ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.1); ctx.lineTo(r * 0.2, -r * 0.1); ctx.moveTo(-r * 0.2, r * 0.2); ctx.lineTo(r * 0.2, r * 0.2); ctx.stroke();
    ctx.fillStyle = '#FFF3DC';
    ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'mite') {
    ctx.fillStyle = hit ? '#FFF4E0' : '#E43C83';
    ctx.beginPath(); ctx.moveTo(0, r * 1.06); ctx.lineTo(-r * 1.2, -r * 0.48); ctx.lineTo(-r * 0.18, -r * 0.22); ctx.lineTo(0, -r * 0.85); ctx.lineTo(r * 0.18, -r * 0.22); ctx.lineTo(r * 1.2, -r * 0.48); ctx.closePath(); fillWing(ctx, redZone);
    ctx.fillStyle = '#FFD7E5'; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'bulwark') {
    ctx.fillStyle = hit ? '#FFF4E0' : '#82758F';
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 0.3);
    ctx.quadraticCurveTo(-r * 1.25, r * 0.68, -r * 1.65, -r * 0.18);
    ctx.quadraticCurveTo(-r * 1.43, -r * 1.08, -r * 0.48, -r * 0.68);
    ctx.lineTo(-r * 0.18, -r * 0.42);
    ctx.lineTo(r * 0.18, -r * 0.42);
    ctx.lineTo(r * 0.48, -r * 0.68);
    ctx.quadraticCurveTo(r * 1.43, -r * 1.08, r * 1.65, -r * 0.18);
    ctx.quadraticCurveTo(r * 1.25, r * 0.68, r * 0.18, r * 0.3);
    ctx.closePath(); fillWing(ctx, redZone);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    // Armoured shell arc and segmented plates.
    ctx.strokeStyle = '#EEE7F5'; ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.67, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    const shellHp = Math.max(0, Math.min(moth.maxHp || 6, moth.hp || 0));
    for (let plate = 0; plate < 6; plate += 1) {
      const px = (plate - 2.5) * r * 0.42;
      const py = -r * 0.48 + Math.abs(plate - 2.5) * r * 0.055;
      ctx.fillStyle = plate < shellHp ? '#E4DCEB' : 'rgba(38,31,49,0.76)';
      ctx.strokeStyle = plate < shellHp ? '#FFF9FF' : 'rgba(238,231,245,0.24)';
      ctx.lineWidth = 1;
      roundedRect(ctx, px - r * 0.16, py - r * 0.09, r * 0.32, r * 0.18, r * 0.04);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#F3ECF8';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.08, r * 0.25, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    const hp = shellHp;
    for (let i = 0; i < (moth.maxHp || 6); i += 1) {
      const px = (i - ((moth.maxHp || 6) - 1) / 2) * 7;
      ctx.fillStyle = i < hp ? '#E9E4FF' : 'rgba(233,228,255,0.22)';
      ctx.fillRect(px - 2, -r - 9, 4, 3);
    }
  }
  clearGlow(ctx);
  ctx.restore();
}

function drawSpark(ctx, spark, time) {
  const age = spark.age || 0;
  const pulse = 0.76 + Math.sin(time * 9 + (spark.phase || age)) * 0.24;
  ctx.save(); ctx.translate(spark.x, spark.y); ctx.rotate(age * 1.4);
  ctx.globalAlpha = 0.72 + pulse * 0.28;
  const overdrive = spark.kind === 'overdrive';
  const color = overdrive ? '#FFF0BC' : C.ember;
  glow(ctx, color, overdrive ? 22 : 18);
  ctx.fillStyle = color;
  ctx.strokeStyle = overdrive ? '#FFFFFF' : '#FFF2CE'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (overdrive) {
    ctx.moveTo(0, -12); ctx.lineTo(9, 0); ctx.lineTo(2.5, 0); ctx.lineTo(0, 8); ctx.lineTo(-2.5, 0); ctx.lineTo(-9, 0); ctx.closePath();
  } else {
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 10 : 4.5;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = Math.cos(a) * radius; const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  clearGlow(ctx); ctx.restore();
}

function drawWarden(ctx, warden, time) {
  if (!warden) return;
  const x = warden.x ?? 480;
  const y = warden.y ?? 646;
  const invuln = (warden.invulnUntil || 0) > time;
  if (invuln && Math.floor(time * 14) % 2 === 0) return;
  const recoil = (warden.recoil || 0) * 10;
  ctx.save(); ctx.translate(x, y + recoil);
  const overheated = (warden.overheatUntil || 0) > time;
  if (overheated) {
    glow(ctx, '#FF6C4A', 34);
    ctx.fillStyle = 'rgba(255,94,62,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 1, 42, 35, 0, 0, Math.PI * 2); ctx.fill(); clearGlow(ctx);
    for (let puff = 0; puff < 3; puff += 1) {
      const drift = ((time * 38 + puff * 17) % 28) - 14;
      ctx.globalAlpha = 0.36 - puff * 0.07; ctx.fillStyle = '#FFD7B0';
      ctx.beginPath(); ctx.arc((puff - 1) * 9 + Math.sin(time * 8 + puff) * 3, -42 - drift, 3 + puff, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (invuln) {
    ctx.strokeStyle = 'rgba(255,237,205,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 28 + Math.sin(time * 16) * 2, 28, 0, 0, Math.PI * 2); ctx.stroke();
  }
  glow(ctx, C.hot, 23);
  const under = ctx.createRadialGradient(0, 7, 2, 0, 7, 36);
  under.addColorStop(0, 'rgba(255,179,71,0.55)'); under.addColorStop(1, 'rgba(255,120,71,0)');
  ctx.fillStyle = under; ctx.beginPath(); ctx.ellipse(0, 8, 38, 21, 0, 0, Math.PI * 2); ctx.fill();
  // Brass carriage and flared lantern body.
  clearGlow(ctx);
  ctx.fillStyle = '#6C382D';
  roundedRect(ctx, -25, 8, 50, 12, 4); ctx.fill();
  ctx.fillStyle = C.ember;
  ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(-15, -13); ctx.quadraticCurveTo(0, -23, 15, -13); ctx.lineTo(20, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8F4138';
  ctx.beginPath(); ctx.moveTo(-15, 5); ctx.lineTo(-11, -9); ctx.quadraticCurveTo(0, -17, 11, -9); ctx.lineTo(15, 5); ctx.closePath(); ctx.fill();
  glow(ctx, C.ember, 11);
  ctx.fillStyle = '#FFE0A0';
  ctx.beginPath(); ctx.ellipse(0, -5, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
  clearGlow(ctx);
  // Cannon barrel points upward from the lantern.
  ctx.fillStyle = '#F3C777';
  roundedRect(ctx, -5, -35, 10, 25, 3); ctx.fill();
  ctx.fillStyle = '#754239'; roundedRect(ctx, -7, -38, 14, 6, 2); ctx.fill();
  ctx.fillStyle = '#FFE6AA'; ctx.fillRect(-3, -35, 2, 18);
  if ((warden.muzzleFlash || 0) > 0) {
    const flash = Math.min(1, warden.muzzleFlash / 0.085);
    ctx.save();
    ctx.globalAlpha = flash;
    glow(ctx, C.ember, 12);
    ctx.fillStyle = '#FFF0C3';
    ctx.beginPath();
    ctx.moveTo(-4, -39);
    ctx.lineTo(-2, -48 - flash * 5);
    ctx.lineTo(0, -43);
    ctx.lineTo(2, -51 - flash * 3);
    ctx.lineTo(4, -39);
    ctx.closePath();
    ctx.fill();
    clearGlow(ctx);
    ctx.restore();
  }
  if ((warden.overdriveUntil || 0) > time) {
    ctx.textAlign = 'center'; ctx.font = '800 9px Trebuchet MS, sans-serif'; ctx.fillStyle = '#FFF0BC';
    ctx.fillText(`OVERDRIVE ${(warden.overdriveUntil - time).toFixed(1)}s`, 0, -58);
  }
  ctx.fillStyle = '#B55A3D';
  ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(0, 19); ctx.lineTo(20, 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#FFDA89'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-15, 10); ctx.lineTo(0, 17); ctx.lineTo(15, 10); ctx.stroke();
  clearGlow(ctx); ctx.restore();
}

function drawAimGuide(ctx, warden) {
  if (!warden) return;
  const x = warden.x ?? 480;
  ctx.save();
  ctx.globalAlpha = 0.17;
  ctx.strokeStyle = '#FFD28A'; ctx.lineWidth = 1;
  ctx.setLineDash([3, 10]);
  ctx.beginPath(); ctx.moveTo(x, (warden.y ?? 646) - 40); ctx.lineTo(x, 482); ctx.stroke();
  ctx.restore();
}

function drawBolt(ctx, bolt) {
  const speed = Math.hypot(bolt.vx || 0, bolt.vy || 0) || 1;
  const length = Math.max(14, Math.min(22, speed * 0.024));
  const tailX = bolt.x - (bolt.vx || 0) / speed * length;
  const tailY = bolt.y - (bolt.vy || -speed) / speed * length;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,179,71,0.3)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  glow(ctx, C.ember, 15);
  ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(bolt.x, bolt.y); ctx.stroke();
  ctx.strokeStyle = '#FFE6A8'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bolt.x - (bolt.vx || 0) / speed * length * 0.72, bolt.y - (bolt.vy || -speed) / speed * length * 0.72);
  ctx.lineTo(bolt.x, bolt.y);
  ctx.stroke();
  ctx.fillStyle = '#FFF7DB'; ctx.beginPath(); ctx.arc(bolt.x, bolt.y, bolt.r || 2.2, 0, Math.PI * 2); ctx.fill();
  clearGlow(ctx); ctx.restore();
}

function drawHitRings(ctx, rings) {
  for (const ring of rings || []) {
    const life = Math.max(0, Math.min(1, ring.life / ring.maxLife));
    ctx.save();
    ctx.globalAlpha = life * 0.82;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.lineWidth;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSplitEffects(ctx, effects) {
  for (const effect of effects || []) {
    const life = Math.max(0, Math.min(1, effect.life / effect.maxLife));
    ctx.save();
    ctx.globalAlpha = life * 0.9;
    ctx.strokeStyle = '#FFE0A0';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      const endX = effect.x + side * effect.distance;
      const endY = effect.y + effect.distance * 0.42;
      ctx.beginPath();
      ctx.moveTo(effect.x, effect.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.fillStyle = C.moth;
      ctx.beginPath();
      ctx.arc(endX, endY, 2.5 + life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles || []) {
    const life = p.maxLife ? Math.max(0, Math.min(1, p.life / p.maxLife)) : 1;
    ctx.save(); ctx.globalAlpha = life;
    if (p.text) {
      ctx.font = '800 14px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = p.color || C.cream; ctx.fillText(p.text, p.x, p.y);
    } else if (p.trail) {
      ctx.strokeStyle = p.color || '#FF9A55'; ctx.lineWidth = Math.max(1, p.size || 1.5); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.px, p.py); ctx.stroke();
    } else {
      ctx.fillStyle = p.color || C.ember;
      if (p.size > 4) glow(ctx, p.color || C.ember, 8);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.8, (p.size || 2) * (0.45 + life * 0.55)), 0, Math.PI * 2); ctx.fill();
      clearGlow(ctx);
    }
    ctx.restore();
  }
}

function drawLanternIcon(ctx, x, y, lit) {
  ctx.save();
  ctx.globalAlpha = lit ? 1 : 0.24;
  if (lit) glow(ctx, C.ember, 8);
  ctx.fillStyle = lit ? C.ember : '#9BA2BE';
  ctx.beginPath(); ctx.moveTo(x - 6, y + 7); ctx.lineTo(x - 4, y - 2); ctx.quadraticCurveTo(x, y - 7, x + 4, y - 2); ctx.lineTo(x + 6, y + 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#FFF0C3' : '#D0D3E0'; ctx.beginPath(); ctx.ellipse(x, y, 2.4, 4, 0, 0, Math.PI * 2); ctx.fill();
  clearGlow(ctx); ctx.restore();
}

function drawHud(ctx, world, ui) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '800 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = C.cream;
  ctx.fillText('WARDEN', 22, 25);
  const lives = Math.max(0, world.lives ?? 3);
  const iconCount = Math.max(3, Math.min(CONFIG.MAX_LIVES, lives));
  for (let i = 0; i < iconCount; i += 1) drawLanternIcon(ctx, 29 + i * 24, 52, i < lives);
  ctx.font = '700 11px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(246,237,216,0.66)';
  ctx.fillText(`x ${lives}`, iconCount > 3 ? 29 + iconCount * 24 + 8 : 102, 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = C.cream;
  ctx.font = '800 30px Trebuchet MS, sans-serif';
  ctx.fillText(String(Math.max(0, world.score || 0)).padStart(6, '0'), W / 2, 34);
  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.fillStyle = 'rgba(246,237,216,0.48)';
  ctx.fillText('EMBER SCORE', W / 2, 57);
  const multiplier = world.multiplier || 1;
  const chainStep = multiplier >= CONFIG.COMBO_MAX
    ? CONFIG.COMBO_KILLS_PER_MULTIPLIER
    : Math.max(0, (world.combo || 0) % CONFIG.COMBO_KILLS_PER_MULTIPLIER);
  const pop = (world.combo === 9 || world.combo === 21) && world.comboTimer > 3.82
    ? 1.2 + 0.2 * Math.sin((4 - world.comboTimer) * 38)
    : 1;
  ctx.save(); ctx.translate(W / 2, 76); ctx.scale(pop, pop);
  ctx.font = '800 13px Trebuchet MS, sans-serif'; ctx.fillStyle = C.ember;
  ctx.fillText(`×${multiplier} · CHAIN ${chainStep}/${CONFIG.COMBO_KILLS_PER_MULTIPLIER}`, 0, 0);
  ctx.restore();
  const chainTime = Math.max(0, Math.min(1, (world.comboTimer || 0) / CONFIG.COMBO_WINDOW_SECONDS));
  ctx.fillStyle = 'rgba(255,179,71,0.18)'; ctx.fillRect(W / 2 - 32, 87, 64, 2);
  ctx.fillStyle = C.ember; ctx.fillRect(W / 2 - 32, 87, 64 * chainTime, 2);
  const heat = Math.max(0, Math.min(1, (world.dangerStreak || 0) / CONFIG.OVERHEAT_KILLS));
  ctx.fillStyle = 'rgba(255,120,71,0.16)'; ctx.fillRect(W / 2 + 76, 84, 25, 5);
  ctx.fillStyle = heat >= 1 ? '#FF674B' : '#FFB36E'; ctx.fillRect(W / 2 + 76, 84, 25 * heat, 5);
  ctx.textAlign = 'left'; ctx.font = '700 8px Trebuchet MS, sans-serif'; ctx.fillStyle = heat >= 1 ? '#FF9A7D' : 'rgba(246,237,216,0.5)';
  ctx.fillText('HEAT', W / 2 + 76, 98);
  if (world.overheatUntil > world.time) {
    ctx.textAlign = 'center'; ctx.font = '900 10px Trebuchet MS, sans-serif'; ctx.fillStyle = '#FF9A7D';
    ctx.fillText('OVERHEATED', W / 2, 99);
  }

  ctx.textAlign = 'right'; ctx.fillStyle = C.ember;
  ctx.font = '800 18px Trebuchet MS, sans-serif';
  ctx.fillText(`WAVE ${String(world.wave || 1).padStart(2, '0')}`, W - 23, 34);
  ctx.font = '700 10px Trebuchet MS, sans-serif'; ctx.fillStyle = 'rgba(246,237,216,0.54)';
  ctx.fillText('HOLD THE LINE', W - 24, 56);
  if (world.tripleUntil > world.time) {
    const remain = Math.max(0, Math.min(1, (world.tripleUntil - world.time) / 8));
    ctx.textAlign = 'center'; ctx.font = '800 11px Trebuchet MS, sans-serif'; ctx.fillStyle = C.ember;
    ctx.fillText('✦ SPARK TRIPLE SHOT', W / 2, 119);
    ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(W / 2 - 46, 128, 92, 2);
    ctx.fillStyle = C.ember; ctx.fillRect(W / 2 - 46, 128, 92 * remain, 2);
  }
  if (world.upgrades?.nova) {
    const ready = world.novaReadyAt <= world.time;
    const remain = ready ? 1 : Math.max(0, Math.min(1, (world.novaReadyAt - world.time) / CONFIG.NOVA_COOLDOWN_SECONDS));
    ctx.textAlign = 'right'; ctx.font = '800 10px Trebuchet MS, sans-serif';
    ctx.fillStyle = ready ? C.ember : 'rgba(246,237,216,0.62)';
    ctx.fillText(ready ? 'E · NOVA READY' : `E · NOVA ${(world.novaReadyAt - world.time).toFixed(1)}s`, W - 24, 77);
    ctx.fillStyle = 'rgba(255,179,71,0.2)'; ctx.fillRect(W - 122, 87, 98, 2);
    ctx.fillStyle = ready ? C.ember : 'rgba(255,179,71,0.62)'; ctx.fillRect(W - 122, 87, 98 * remain, 2);
  }
  if (world.messageTimer > 0 && world.message) {
    ctx.textAlign = 'center'; ctx.font = '800 14px Trebuchet MS, sans-serif';
    ctx.fillStyle = C.cream; ctx.globalAlpha = Math.min(1, world.messageTimer * 2);
    ctx.fillText(world.message, W / 2, 140);
  }
  ctx.restore();
}

function drawHudBacking(ctx) {
  ctx.save();
  const backing = ctx.createLinearGradient(0, 0, 0, 132);
  backing.addColorStop(0, 'rgba(5,8,22,0.9)');
  backing.addColorStop(0.58, 'rgba(5,8,22,0.72)');
  backing.addColorStop(1, 'rgba(5,8,22,0)');
  ctx.fillStyle = backing;
  ctx.fillRect(0, 0, W, 132);
  ctx.restore();
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(7,10,26,0.76)'; ctx.fillRect(0, 0, W, H);
  const beam = ctx.createRadialGradient(W / 2, 315, 20, W / 2, 315, 430);
  beam.addColorStop(0, 'rgba(255,120,71,0.12)'); beam.addColorStop(1, 'rgba(11,16,38,0)');
  ctx.fillStyle = beam; ctx.fillRect(0, 80, W, 500);

  ctx.save();
  ctx.translate(0, -24);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 75px Trebuchet MS, sans-serif';
  glow(ctx, C.hot, 24);
  ctx.fillStyle = C.cream; ctx.fillText('SWARMFALL', W / 2, 192);
  clearGlow(ctx);
  ctx.fillStyle = C.ember; ctx.font = '800 15px Trebuchet MS, sans-serif'; ctx.letterSpacing = '0.28em';
  ctx.fillText('HOLD THE EMBER LINE', W / 2, 247);
  ctx.letterSpacing = '0px';

  // A framed miniature of the encounter: swarm above, Warden below.
  ctx.save();
  roundedRect(ctx, 126, 292, 708, 181, 12);
  ctx.fillStyle = 'rgba(20,27,61,0.64)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.28)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.globalAlpha = 0.82;
  drawMoth(ctx, { type: 'bulwark', x: 695, y: 352, r: 26, hp: 4, maxHp: 6, age: ui.time || 0 }, ui.time || 0);
  drawMoth(ctx, { type: 'drifter', x: 335, y: 359, r: 17, phase: 1, age: ui.time || 0 }, ui.time || 0);
  drawMoth(ctx, { type: 'diver', x: 508, y: 389, r: 16, phase: 2, age: ui.time || 0, mode: 'telegraph' }, ui.time || 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,120,71,0.15)'; ctx.fillRect(127, 441, 706, 13);
  ctx.fillStyle = C.ember; ctx.fillRect(127, 449, 706, 2);
  drawWarden(ctx, { x: 480, y: 445, invulnUntil: 0 }, ui.time || 0);
  ctx.restore();

  const pulse = 0.68 + 0.32 * Math.sin((ui.time || 0) * 3.5);
  ctx.globalAlpha = pulse; ctx.fillStyle = C.cream; ctx.font = '800 18px Trebuchet MS, sans-serif';
  ctx.fillText('PRESS ENTER', W / 2, 529); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(246,237,216,0.62)'; ctx.font = '700 11px Trebuchet MS, sans-serif';
  ctx.fillText('← → OR MOUSE TO MOVE     ·     SPACE OR CLICK TO FIRE', W / 2, 570);
  ctx.fillStyle = 'rgba(255,179,71,0.78)'; ctx.font = '800 12px Trebuchet MS, sans-serif';
  ctx.fillText(`BEST WATCH  ${String(ui.best || 0).padStart(6, '0')}`, W / 2, 614);
  ctx.fillStyle = 'rgba(246,237,216,0.36)'; ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.fillText('P PAUSE     ·     M MUTE     ·     R RESTART', W / 2, 650);
  ctx.restore();
}

function drawBanner(ctx, world, ui) {
  ctx.fillStyle = 'rgba(7,10,26,0.52)'; ctx.fillRect(0, 0, W, H);
  const text = ui.bannerText || `WAVE ${world.wave || 1}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.font = '800 12px Trebuchet MS, sans-serif'; ctx.letterSpacing = '0.32em';
  ctx.fillText('THE WATCH CONTINUES', W / 2, 286);
  ctx.letterSpacing = '0px'; glow(ctx, C.hot, 20);
  ctx.fillStyle = C.cream; ctx.font = '900 64px Trebuchet MS, sans-serif'; ctx.fillText(text, W / 2, 354);
  clearGlow(ctx);
  ctx.fillStyle = C.ember; ctx.font = '700 13px Trebuchet MS, sans-serif';
  ctx.fillText('KEEP THE LINE LIT', W / 2, 410);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(7,10,26,0.74)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = C.cream; ctx.font = '900 55px Trebuchet MS, sans-serif'; ctx.fillText('PAUSED', W / 2, 330);
  ctx.fillStyle = C.ember; ctx.font = '700 13px Trebuchet MS, sans-serif'; ctx.fillText('PRESS P TO RETURN TO THE WATCH', W / 2, 382);
}

// Shows the wave reward, accuracy, best chain, and resulting run score.
function drawWaveSummary(ctx, summary, y = 240) {
  if (!summary) return;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,30,0.94)';
  ctx.strokeStyle = 'rgba(255,179,71,0.72)';
  ctx.lineWidth = 2;
  roundedRect(ctx, 210, y, 540, 122, 14);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = C.ember; ctx.font = '900 21px Trebuchet MS, sans-serif';
  ctx.fillText(`WAVE ${summary.wave} CLEAR`, W / 2, y + 25);
  ctx.fillStyle = C.cream; ctx.font = '800 13px Trebuchet MS, sans-serif';
  ctx.fillText(`BONUS +${summary.bonus}     ACCURACY ${summary.accuracy}%     MAX COMBO ${summary.maxCombo}`, W / 2, y + 60);
  ctx.fillStyle = 'rgba(246,237,216,0.66)'; ctx.font = '700 11px Trebuchet MS, sans-serif';
  ctx.fillText(`TOTAL SCORE  ${String(summary.score).padStart(6, '0')}`, W / 2, y + 92);
  ctx.restore();
}

// Presents three readable canvas cards and their matching numeric shortcuts.
function drawUpgradeScreen(ctx, world) {
  const labels = {
    nova: ['Ember Nova', 'Press E to clear moths in the bottom fifth. 20 s cooldown.'],
    twinLanterns: ['Twin Lanterns', 'Add a parallel bolt stream. Up to three streams.'],
    quickWick: ['Quick Wick', 'Fire 25% faster. Stacks to 50%.'],
    wideBeam: ['Wide Beam', 'Wider bolts pierce through one extra moth.'],
    spareLantern: ['Spare Lantern', 'Gain one life, up to five.'],
  };
  ctx.fillStyle = 'rgba(5,8,22,0.9)'; ctx.fillRect(0, 0, W, H);
  drawWaveSummary(ctx, world.waveSummary, 165);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = C.cream; ctx.font = '900 24px Trebuchet MS, sans-serif';
  ctx.fillText('CHOOSE AN UPGRADE', W / 2, 317);
  ctx.fillStyle = 'rgba(246,237,216,0.62)'; ctx.font = '700 11px Trebuchet MS, sans-serif';
  ctx.fillText('PRESS 1, 2, OR 3 · OR CLICK A CARD', W / 2, 344);
  for (let index = 0; index < (world.upgradeChoices || []).length; index += 1) {
    const choice = world.upgradeChoices[index];
    const [title, description] = labels[choice] || [choice, ''];
    const x = 60 + index * 280;
    ctx.save();
    ctx.fillStyle = 'rgba(22,30,62,0.96)';
    ctx.strokeStyle = 'rgba(255,179,71,0.74)'; ctx.lineWidth = 2;
    roundedRect(ctx, x, 370, 260, 205, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,179,71,0.17)';
    roundedRect(ctx, x + 15, 386, 34, 34, 9); ctx.fill();
    ctx.fillStyle = C.ember; ctx.font = '900 20px Trebuchet MS, sans-serif';
    ctx.fillText(String(index + 1), x + 32, 403);
    ctx.textAlign = 'left'; ctx.fillStyle = C.cream;
    ctx.font = '900 19px Trebuchet MS, sans-serif'; ctx.fillText(title, x + 18, 450);
    ctx.fillStyle = 'rgba(246,237,216,0.74)'; ctx.font = '700 13px Trebuchet MS, sans-serif';
    const words = description.split(' ');
    let line = ''; let y = 484;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > 222 && line) {
        ctx.fillText(line, x + 18, y); y += 20; line = word;
      } else line = candidate;
    }
    if (line) ctx.fillText(line, x + 18, y);
    ctx.restore();
  }
}

function drawGameOver(ctx, world, ui) {
  ctx.fillStyle = 'rgba(7,10,26,0.82)'; ctx.fillRect(0, 0, W, H);
  const ember = ctx.createRadialGradient(W / 2, 345, 8, W / 2, 345, 360);
  ember.addColorStop(0, 'rgba(255,78,70,0.17)'); ember.addColorStop(1, 'rgba(7,10,26,0)');
  ctx.fillStyle = ember; ctx.fillRect(0, 80, W, 570);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = C.hot; ctx.font = '800 13px Trebuchet MS, sans-serif'; ctx.letterSpacing = '0.26em';
  ctx.fillText('LAST LIGHT EXTINGUISHED', W / 2, 233); ctx.letterSpacing = '0px';
  ctx.fillStyle = C.cream; ctx.font = '900 48px Trebuchet MS, sans-serif';
  ctx.fillText('THE LINE HAS FALLEN', W / 2, 300);
  ctx.fillStyle = C.ember; ctx.font = '900 50px Trebuchet MS, sans-serif';
  ctx.fillText(String(Math.max(0, world.score || 0)).padStart(6, '0'), W / 2, 388);
  ctx.fillStyle = 'rgba(246,237,216,0.73)'; ctx.font = '700 13px Trebuchet MS, sans-serif';
  ctx.fillText(`WAVE ${world.wave || 1} REACHED     ·     BEST ${String(ui.best || 0).padStart(6, '0')}`, W / 2, 437);
  ctx.fillStyle = 'rgba(255,179,71,0.8)'; ctx.font = '700 12px Trebuchet MS, sans-serif';
  ctx.fillText(`${world.stats?.kills || 0} MOTHS DOWN · ${world.stats?.breaches || 0} BREACHES`, W / 2, 471);
  const pulse = 0.7 + 0.3 * Math.sin((ui.time || 0) * 3.2);
  ctx.globalAlpha = pulse; ctx.fillStyle = C.cream; ctx.font = '800 16px Trebuchet MS, sans-serif';
  ctx.fillText('PRESS R — ANOTHER WATCH', W / 2, 515); ctx.globalAlpha = 1;
}

// Creates a stateful renderer with deterministic hitstop frame caching.
export function createRenderer(ctx) {
  let hitstopImage = null;
  let hitstopUntil = 0;
  function draw(world, ui = {}) {
    const time = ui.time ?? world.time ?? 0;
    const activeHitstop = ui.attract ? 0 : (world.splitterHitstopUntil || 0);
    if (activeHitstop > time && hitstopImage && hitstopUntil === activeHitstop) {
      ctx.putImageData(hitstopImage, 0, 0);
      return;
    }
    if (activeHitstop <= time) { hitstopImage = null; hitstopUntil = 0; }
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if ((world.shake || 0) > 0 && ui.screen !== 'title') {
      // Random-looking offsets remain reproducible at a frozen simulation tick.
      const strength = Math.min(12, world.shake);
      const tick = Math.floor(time * 60);
      const jitter = (salt) => {
        const value = Math.sin(tick * 127.1 + salt) * 43758.5453;
        return (value - Math.floor(value)) * 2 - 1;
      };
      ctx.translate(jitter(31.7) * strength, jitter(83.1) * strength * 0.65);
    }
    drawBackground(ctx, time);
    drawDangerZone(ctx, time);
    drawRail(ctx, time);
    for (const spark of world.sparks || []) drawSpark(ctx, spark, time);
    for (const moth of world.moths || []) drawMoth(ctx, moth, time);
    drawAimGuide(ctx, world.warden);
    drawWarden(ctx, world.warden, time);
    for (const bolt of world.bolts || []) drawBolt(ctx, bolt);
    drawHitRings(ctx, world.hitRings);
    for (const flash of world.killFlashes || []) {
      ctx.save(); ctx.globalAlpha = Math.max(0, flash.life / flash.maxLife) * 0.28;
      const glow = ctx.createRadialGradient(flash.x, flash.y, 1, flash.x, flash.y, 42);
      glow.addColorStop(0, '#FFF4CE'); glow.addColorStop(1, flash.color || C.ember);
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(flash.x, flash.y, 42, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    drawSplitEffects(ctx, world.splitEffects);
    drawParticles(ctx, world.particles);
    ctx.restore();
    if ((world.breachFlash || 0) > 0 && ui.screen !== 'title') {
      ctx.fillStyle = `rgba(255,65,58,${Math.min(0.3, world.breachFlash * 0.11)})`;
      ctx.fillRect(0, 0, W, H);
    }
    drawHudBacking(ctx);
    drawHud(ctx, world, ui);

    if (ui.screen === 'title') drawTitle(ctx, world, ui);
    else if (ui.screen === 'banner') drawBanner(ctx, world, ui);
    else if (ui.screen === 'paused') drawPaused(ctx);
    else if (ui.screen === 'upgrade') drawUpgradeScreen(ctx, world);
    else if (ui.screen === 'over') drawGameOver(ctx, world, ui);
    if (ui.screen === 'banner' && world.waveCleared) drawWaveSummary(ctx, world.waveSummary, 250);
    ctx.restore();
    if (activeHitstop > time && ui.screen !== 'title') {
      hitstopImage = ctx.getImageData(0, 0, W, H);
      hitstopUntil = activeHitstop;
    }
  }

  return { draw };
}
