/* ТІНЬ: Останнє світло — художня частина: фони, тайли, персонажі, об'єкти.
   Уся графіка малюється процедурно на Canvas 2D. */
'use strict';

const TS = 32; // розмір тайла у світових одиницях

const PAL = [
  { // Чарівний ліс
    sky: ['#070a26', '#16164a', '#2d2466'], moon: '#e4ebff', moonGlow: 'rgba(160,190,255,', far: '#1b1a4c', far2: '#24215a', mid: '#121138', near: '#08071b',
    fog: [110, 125, 230], rock: ['#1f1a3d', '#110e25'], speck: '#2c2658', cap: ['#163e5e', '#3fb9d6', '#7ff2ff'], plat: ['#3b2a4a', '#24182f'],
    glow: '#7df9ff', dark: [5, 4, 20], darkA: 0.86, enemyEye: '#ff3d8b', accent: '#b98cff',
  },
  { // Забутий храм
    sky: ['#0d0620', '#26103f', '#4a1d55'], moon: '#ffe2bd', moonGlow: 'rgba(255,190,140,', far: '#22133a', far2: '#2c1a46', mid: '#180d2c', near: '#0b0616',
    fog: [170, 110, 200], rock: ['#2d2349', '#191330'], speck: '#3a2e5e', cap: ['#4c3f78', '#8e78c8', '#e2c27a'], plat: ['#4a3d6a', '#2a2142'],
    glow: '#ffcf7a', dark: [9, 4, 18], darkA: 0.87, enemyEye: '#ff8a3d', accent: '#e2c27a',
  },
  { // Крижане королівство
    sky: ['#030a22', '#0b2350', '#16497a'], moon: '#effcff', moonGlow: 'rgba(170,230,255,', far: '#13305a', far2: '#1a3d6c', mid: '#0d2245', near: '#06122b',
    fog: [150, 200, 255], rock: ['#1b3260', '#0d1b3a'], speck: '#25467a', cap: ['#9fd0ff', '#e2f3ff', '#ffffff'], plat: ['#7fc4ee', '#3c79b4'],
    glow: '#a8f0ff', dark: [3, 7, 22], darkA: 0.82, enemyEye: '#9ef7ff', accent: '#9ef7ff',
  },
];

const SKINS = [
  { id: 'wanderer', name: 'Мандрівник', desc: 'Синій плащ і тепле полум’я.', price: 0, cloak: ['#3d4fb8', '#1c2263'], scarf: '#ffcf6a', eyes: '#fff6c8', light: [255, 210, 122], hood: '#2a3590' },
  { id: 'firefly', name: 'Світлячок', desc: 'Смарагдовий плащ, золоте світло лісу.', price: 150, cloak: ['#1f8f7a', '#0b3f3a'], scarf: '#d7ff7a', eyes: '#f2ffb8', light: [210, 255, 140], hood: '#146353' },
  { id: 'moon', name: 'Місячний', desc: 'Срібно-фіолетовий плащ і холодне сяйво.', price: 260, cloak: ['#8b7ad8', '#3a2c7a'], scarf: '#d9f2ff', eyes: '#e6fbff', light: [170, 220, 255], hood: '#5b4aa8' },
  { id: 'ember', name: 'Жар-птах', desc: 'Багряний плащ і полум’я фенікса. Нагорода за перемогу над Королевою.', price: -1, cloak: ['#c2413a', '#5a1420'], scarf: '#ffd24a', eyes: '#fff0b0', light: [255, 160, 90], hood: '#8e2a2a' },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

const Art = {
  /* ───────────── ФОНИ ───────────── */
  buildBackground(wi, k) {
    const P = PAL[wi], LW = 1280, LH = 560, layers = [];
    const mk = (factor, draw, seed) => {
      const c = makeCanvas(LW * k, LH * k), g = c.getContext('2d');
      g.scale(k, k); draw(g, mulberry(seed)); layers.push({ c, factor, w: LW, h: LH });
    };
    // далекий шар
    mk(0.12, (g, r) => {
      if (wi === 0) {
        g.fillStyle = P.far; g.beginPath(); g.moveTo(0, LH);
        for (let x = 0; x <= LW; x += 20) g.lineTo(x, 300 + Math.sin(x / 140) * 30 + Math.sin(x / 47) * 10);
        g.lineTo(LW, LH); g.fill();
        for (let i = 0; i < 46; i++) { const x = r() * LW, h = 70 + r() * 110, y = 320 + r() * 20; Art._pine(g, x, y, h, P.far2); }
      } else if (wi === 1) {
        g.fillStyle = P.far; g.beginPath(); g.moveTo(0, LH);
        for (let x = 0; x <= LW; x += 16) g.lineTo(x, 280 + Math.sin(x / 200) * 50 + (r() - .5) * 14);
        g.lineTo(LW, LH); g.fill();
        g.fillStyle = P.far2;
        for (let i = 0; i < 5; i++) { const x = 100 + i * 260 + r() * 60; Art._templeSil(g, x, 300, 0.6 + r() * 0.5, r); }
      } else {
        for (let layer = 0; layer < 2; layer++) {
          g.fillStyle = layer ? P.far2 : P.far; g.beginPath(); g.moveTo(0, LH);
          let x = 0;
          while (x < LW) { const w = 60 + r() * 120, h = 120 + r() * 150 - layer * 60; g.lineTo(x + w / 2, 330 - h); g.lineTo(x + w, 330 - r() * 30); x += w; }
          g.lineTo(LW, LH); g.fill();
          if (!layer) { // сніжні шапки
            g.fillStyle = 'rgba(220,240,255,.18)';
          }
        }
      }
    }, 11 + wi);
    // середній шар
    mk(0.3, (g, r) => {
      if (wi === 0) {
        for (let i = 0; i < 16; i++) {
          const x = r() * LW, base = 420, h = 180 + r() * 120;
          g.fillStyle = P.mid;
          g.beginPath(); g.moveTo(x - 9, base); g.quadraticCurveTo(x - 4, base - h * 0.5, x - 3, base - h); g.lineTo(x + 3, base - h); g.quadraticCurveTo(x + 4, base - h * .5, x + 10, base); g.fill();
          for (let j = 0; j < 7; j++) { g.beginPath(); g.ellipse(x + (r() - .5) * 90, base - h + (r() - .3) * 60, 30 + r() * 30, 20 + r() * 20, 0, 0, 6.3); g.fill(); }
          g.strokeStyle = P.mid; g.lineWidth = 1.5;
          for (let j = 0; j < 4; j++) { const vx = x + (r() - .5) * 80; g.beginPath(); g.moveTo(vx, base - h + 10); g.quadraticCurveTo(vx + 6, base - h + 60, vx - 2, base - h + 80 + r() * 70); g.stroke(); }
        }
        g.fillStyle = P.mid; g.fillRect(0, 418, LW, LH);
      } else if (wi === 1) {
        g.fillStyle = P.mid;
        for (let x = 0; x < LW; x += 160) {
          const broken = r() < 0.35, h = broken ? 120 + r() * 80 : 250;
          g.fillRect(x + 20, 430 - h, 34, h); g.fillRect(x + 12, 430 - h, 50, 14); g.fillRect(x + 12, 416, 50, 14);
          if (!broken && r() < 0.8) { g.beginPath(); g.moveTo(x + 54, 196); g.arc(x + 117, 196, 63, Math.PI, 0); g.lineTo(x + 180, 210); g.lineTo(x + 54, 210); g.fill(); }
          if (broken) { g.beginPath(); g.moveTo(x + 20, 430 - h); g.lineTo(x + 37, 430 - h - 18); g.lineTo(x + 54, 430 - h); g.fill(); }
        }
        g.fillRect(0, 428, LW, LH);
        g.fillStyle = 'rgba(226,194,122,.06)';
        for (let i = 0; i < 30; i++) g.fillRect(r() * LW, 200 + r() * 200, 2, 2);
      } else {
        g.fillStyle = P.mid;
        for (let i = 0; i < 4; i++) {
          const x = 120 + i * 320 + r() * 80, s = 0.7 + r() * .5;
          for (let j = -2; j <= 2; j++) {
            const tx = x + j * 30 * s, th = (240 - Math.abs(j) * 60) * s;
            g.fillRect(tx - 10 * s, 430 - th, 20 * s, th);
            g.beginPath(); g.moveTo(tx - 14 * s, 430 - th); g.lineTo(tx, 430 - th - 50 * s); g.lineTo(tx + 14 * s, 430 - th); g.fill();
          }
        }
        for (let i = 0; i < 14; i++) { const x = r() * LW; Art._pine(g, x, 432, 90 + r() * 70, P.mid); }
        g.fillRect(0, 430, LW, LH);
      }
    }, 23 + wi);
    // ближній шар
    mk(0.55, (g, r) => {
      g.fillStyle = P.near;
      if (wi === 0) {
        for (let i = 0; i < 7; i++) {
          const x = r() * LW, w = 26 + r() * 30;
          g.beginPath(); g.moveTo(x - w, 560); g.bezierCurveTo(x - w * 0.6, 400, x - w * .4, 200, x - w * .45, -10); g.lineTo(x + w * .45, -10); g.bezierCurveTo(x + w * .4, 200, x + w * .6, 400, x + w, 560); g.fill();
          for (let j = 0; j < 3; j++) { const by = 120 + r() * 220, d = r() < .5 ? -1 : 1; g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + d * 60, by - 30, x + d * (90 + r() * 50), by - 70); g.lineWidth = 6; g.strokeStyle = P.near; g.stroke(); }
        }
        for (let x = 0; x < LW; x += 14) { g.beginPath(); g.moveTo(x, 560); g.quadraticCurveTo(x + 10, 500 - r() * 50, x + 22 + r() * 10, 470 - r() * 40); g.quadraticCurveTo(x + 14, 520, x + 12, 560); g.fill(); }
      } else if (wi === 1) {
        for (let i = 0; i < 4; i++) {
          const x = i * 330 + r() * 120;
          g.fillRect(x, 0, 46, 560); g.fillRect(x - 8, 0, 62, 26); g.fillRect(x - 8, 520, 62, 40);
          g.strokeStyle = P.near; g.lineWidth = 3;
          const cx = x + 23 + 100 + r() * 60; let y = 0;
          for (let j = 0; j < 14; j++) { g.beginPath(); g.ellipse(cx, y + 8, 4, 8, 0, 0, 6.3); g.stroke(); y += 13; }
        }
      } else {
        for (let i = 0; i < 6; i++) { const x = r() * LW; Art._pine(g, x, 600, 240 + r() * 120, P.near, true); }
        g.beginPath(); g.moveTo(0, 560);
        for (let x = 0; x <= LW; x += 40) g.lineTo(x, 520 + Math.sin(x / 90) * 14);
        g.lineTo(LW, 560); g.fill();
      }
    }, 37 + wi);

    // місяць
    const moon = makeCanvas(260 * k, 260 * k), mg = moon.getContext('2d'); mg.scale(k, k);
    let grd = mg.createRadialGradient(130, 130, 20, 130, 130, 130);
    grd.addColorStop(0, P.moonGlow + '.55)'); grd.addColorStop(.35, P.moonGlow + '.12)'); grd.addColorStop(1, P.moonGlow + '0)');
    mg.fillStyle = grd; mg.fillRect(0, 0, 260, 260);
    grd = mg.createRadialGradient(118, 118, 4, 130, 130, 38); grd.addColorStop(0, '#fff'); grd.addColorStop(1, P.moon);
    mg.fillStyle = grd; mg.beginPath(); mg.arc(130, 130, 36, 0, 6.3); mg.fill();
    mg.fillStyle = 'rgba(120,130,190,.18)';
    [[118, 120, 8], [142, 138, 6], [124, 146, 4], [140, 116, 3]].forEach(([x, y, rr]) => { mg.beginPath(); mg.arc(x, y, rr, 0, 6.3); mg.fill(); });

    const rr = mulberry(99 + wi), stars = [];
    for (let i = 0; i < 140; i++) stars.push([rr(), rr() * 0.7, rr() * 1.3 + 0.3, rr() * 6.28]);
    return { layers, moon, stars, P };
  },

  _pine(g, x, y, h, col, snow) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x, y - h);
    const tiers = 5;
    for (let i = 1; i <= tiers; i++) { const ty = y - h + (h * .9) * i / tiers, w = h * 0.07 + i * h * 0.05; g.lineTo(x + w, ty); g.lineTo(x + w * .45, ty - h * .04); }
    g.lineTo(x + 3, y); g.lineTo(x - 3, y);
    for (let i = tiers; i >= 1; i--) { const ty = y - h + (h * .9) * i / tiers, w = h * 0.07 + i * h * 0.05; g.lineTo(x - w * .45, ty - h * .04); g.lineTo(x - w, ty); }
    g.closePath(); g.fill();
    if (snow) { g.fillStyle = 'rgba(200,230,255,.08)'; for (let i = 1; i <= tiers; i++) { const ty = y - h + (h * .9) * i / tiers, w = h * 0.07 + i * h * 0.05; g.fillRect(x - w * .7, ty - h * .05, w * 1.1, 3); } }
  },
  _templeSil(g, x, y, s, r) {
    g.fillRect(x - 70 * s, y - 80 * s, 140 * s, 80 * s);
    g.beginPath(); g.arc(x, y - 80 * s, 46 * s, Math.PI, 0); g.fill();
    g.fillRect(x - 3 * s, y - 160 * s, 6 * s, 40 * s);
    for (const d of [-1, 1]) { g.fillRect(x + d * 80 * s - 10 * s, y - 130 * s, 20 * s, 130 * s); g.beginPath(); g.moveTo(x + d * 80 * s - 14 * s, y - 130 * s); g.lineTo(x + d * 80 * s, y - 170 * s); g.lineTo(x + d * 80 * s + 14 * s, y - 130 * s); g.fill(); }
  },

  drawSky(ctx, bg, wi, W, H, camX, camY, t, k) {
    const P = bg.P;
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, P.sky[0]); grd.addColorStop(0.6, P.sky[1]); grd.addColorStop(1, P.sky[2]);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    for (const s of bg.stars) {
      const a = 0.35 + 0.35 * Math.sin(t * 1.3 + s[3]);
      ctx.fillStyle = `rgba(230,235,255,${a})`;
      const sx = ((s[0] * W * 1.5 - camX * 0.03 * k) % W + W) % W;
      ctx.fillRect(sx, s[1] * H, s[2] * k * 0.6, s[2] * k * 0.6);
    }
    if (wi === 2) Art.drawAurora(ctx, W, H, t);
    const ms = 260 * k * 0.9;
    ctx.drawImage(bg.moon, W * 0.72 - camX * 0.02 * k - ms / 2, H * 0.08 - camY * 0.02 * k, ms, ms);
  },
  drawAurora(ctx, W, H, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const grd = ctx.createLinearGradient(0, H * 0.05, 0, H * 0.5);
      const c = b === 1 ? [120, 120, 255] : [80, 255, 190];
      grd.addColorStop(0, rgba(c, 0)); grd.addColorStop(0.5, rgba(c, 0.13)); grd.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = grd; ctx.beginPath();
      const yo = H * (0.12 + b * 0.07);
      ctx.moveTo(0, yo);
      for (let x = 0; x <= W; x += W / 24) ctx.lineTo(x, yo + Math.sin(x / W * 6 + t * 0.4 + b * 2) * H * 0.06 + Math.sin(x / W * 15 - t * 0.7) * H * 0.02);
      for (let x = W; x >= 0; x -= W / 24) ctx.lineTo(x, yo + H * 0.22 + Math.sin(x / W * 5 + t * 0.3 + b) * H * 0.07);
      ctx.fill();
    }
    ctx.restore();
  },
  drawLayers(ctx, bg, camX, camY, S, W, H) {
    for (const L of bg.layers) {
      const lw = L.w * S, ox = -((camX * L.factor * S) % lw + lw) % lw;
      const oy = -camY * S * L.factor * 0.4 + (H - L.h * S) * 0.2 - 40 * S * (1 - L.factor);
      for (let x = ox; x < W; x += lw) ctx.drawImage(L.c, x, oy + (H - 512 * S) * 0.5 * 0, lw, L.h * S);
    }
  },

  /* ───────────── ТАЙЛИ (пререндер чанками) ───────────── */
  buildChunks(lv, wi, k) {
    const P = PAL[wi], CW = 16, chunks = [];
    const n = Math.ceil(lv.w / CW);
    for (let ci = 0; ci < n; ci++) {
      const c = makeCanvas(CW * TS * k, lv.h * TS * k), g = c.getContext('2d');
      g.scale(k, k); g.translate(-ci * CW * TS, 0);
      for (let tx = ci * CW - 1; tx < (ci + 1) * CW + 1; tx++) for (let ty = 0; ty < lv.h; ty++) {
        const ch = lv.raw(tx, ty);
        if (ch === '#' || ch === 'I' || ch === '=') Art._tile(g, lv, tx, ty, ch, wi, P);
      }
      chunks.push(c);
    }
    return { chunks, CW };
  },
  _tile(g, lv, tx, ty, ch, wi, P) {
    const x = tx * TS, y = ty * TS, r = mulberry(tx * 7919 + ty * 104729 + wi);
    const solid = (a, b) => { const c = lv.raw(a, b); return c === '#' || c === 'I' || c === 'F' || c === 'D' || c === 'G' || c === 'X'; };
    if (ch === '=') {
      if (wi === 0) { // гілка-колода
        const grd = g.createLinearGradient(0, y, 0, y + 12); grd.addColorStop(0, '#5a4070'); grd.addColorStop(1, P.plat[1]);
        g.fillStyle = grd; Art._rrect(g, x - 1, y + 1, TS + 2, 11, 5); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 4, y + 6); g.lineTo(x + 20 + r() * 8, y + 6); g.stroke();
        g.fillStyle = P.cap[1];
        for (let i = 0; i < 3; i++) { const lx = x + r() * TS; g.beginPath(); g.ellipse(lx, y + 1, 4, 2, r() - .5, 0, 6.3); g.fill(); }
        if (r() < .4) { g.strokeStyle = '#2d5c6a'; g.beginPath(); g.moveTo(x + 10, y + 11); g.quadraticCurveTo(x + 14, y + 20, x + 11, y + 26); g.stroke(); }
      } else if (wi === 1) {
        g.fillStyle = P.plat[1]; g.fillRect(x, y, TS, 12); g.fillStyle = P.plat[0]; g.fillRect(x, y, TS, 4);
        g.fillStyle = 'rgba(226,194,122,.35)'; g.fillRect(x + 6, y + 6, 4, 2); g.fillRect(x + 20, y + 6, 4, 2);
        g.strokeStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.moveTo(x + TS, y); g.lineTo(x + TS, y + 12); g.stroke();
      } else {
        const grd = g.createLinearGradient(0, y, 0, y + 12); grd.addColorStop(0, '#e8f7ff'); grd.addColorStop(.3, P.plat[0]); grd.addColorStop(1, P.plat[1]);
        g.fillStyle = grd; Art._rrect(g, x, y, TS, 12, 3); g.fill();
        g.fillStyle = 'rgba(200,240,255,.7)';
        for (let i = 0; i < 2; i++) { const ix = x + 4 + r() * 24; g.beginPath(); g.moveTo(ix - 3, y + 12); g.lineTo(ix, y + 18 + r() * 8); g.lineTo(ix + 3, y + 12); g.fill(); }
      }
      return;
    }
    const up = !solid(tx, ty - 1), dn = !solid(tx, ty + 1), lf = !solid(tx - 1, ty), rt = !solid(tx + 1, ty);
    if (ch === 'I') { // лід
      const grd = g.createLinearGradient(x, y, x + TS, y + TS); grd.addColorStop(0, '#9fdcff'); grd.addColorStop(.5, '#5aa2dc'); grd.addColorStop(1, '#2c5f9e');
      g.fillStyle = grd; g.fillRect(x, y, TS, TS);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + r() * 10, y + 4 + r() * 8); g.lineTo(x + 14 + r() * 10, y + 14 + r() * 10); g.lineTo(x + TS, y + 10 + r() * 16); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 3, y + 3, 2, 10);
      if (up) { g.fillStyle = '#f4fbff'; g.fillRect(x, y, TS, 3); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x, y + 3, TS, 2); }
      if (dn) { g.fillStyle = 'rgba(190,235,255,.85)'; for (let i = 0; i < 3; i++) { const ix = x + 3 + r() * 26; g.beginPath(); g.moveTo(ix - 3, y + TS); g.lineTo(ix, y + TS + 5 + r() * 10); g.lineTo(ix + 3, y + TS); g.fill(); } }
      if (lf) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, 2, TS); }
      if (rt) { g.fillStyle = 'rgba(0,20,60,.3)'; g.fillRect(x + TS - 2, y, 2, TS); }
      return;
    }
    // скеля '#'
    const grd = g.createLinearGradient(0, y, 0, y + TS); grd.addColorStop(0, P.rock[0]); grd.addColorStop(1, P.rock[1]);
    g.fillStyle = grd; g.fillRect(x, y, TS, TS);
    if (wi === 1) { // кладка
      g.strokeStyle = 'rgba(8,4,20,.6)'; g.lineWidth = 1.2;
      const off = (ty % 2) * 16;
      g.beginPath(); g.moveTo(x, y + 16); g.lineTo(x + TS, y + 16);
      for (const bx of [off, off + 16]) { const xx = x + (bx % 32); g.moveTo(xx, y + (bx === off ? 0 : 16)); g.lineTo(xx, y + (bx === off ? 16 : 32)); }
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + 1, y + 1, TS - 2, 3);
      if (r() < 0.09 && !up) { g.strokeStyle = 'rgba(226,194,122,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 16, y + 16, 7, 0, 6.3); g.moveTo(x + 16, y + 9); g.lineTo(x + 16, y + 23); g.moveTo(x + 9, y + 16); g.lineTo(x + 23, y + 16); g.stroke(); }
    } else {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = r() < .5 ? P.speck : 'rgba(0,0,0,.25)';
        g.beginPath(); g.ellipse(x + r() * TS, y + r() * TS, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 6.3); g.fill();
      }
      if (wi === 2 && r() < .3) { g.fillStyle = 'rgba(160,220,255,.18)'; g.beginPath(); g.moveTo(x + 8, y + 20); g.lineTo(x + 12, y + 8); g.lineTo(x + 16, y + 20); g.fill(); }
    }
    if (lf) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, y, 3, TS); }
    if (rt) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + TS - 3, y, 3, TS); }
    if (dn) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + TS - 3, TS, 3);
      if (wi === 0 && r() < .6) { g.strokeStyle = '#2a2350'; g.lineWidth = 1.5; for (let i = 0; i < 2; i++) { const rx = x + r() * TS; g.beginPath(); g.moveTo(rx, y + TS); g.quadraticCurveTo(rx + 4, y + TS + 8, rx - 2, y + TS + 10 + r() * 12); g.stroke(); } }
      if (wi === 2) { g.fillStyle = 'rgba(190,235,255,.7)'; for (let i = 0; i < 2; i++) { const ix = x + 3 + r() * 26; g.beginPath(); g.moveTo(ix - 2, y + TS); g.lineTo(ix, y + TS + 4 + r() * 8); g.lineTo(ix + 2, y + TS); g.fill(); } }
    }
    if (up) {
      if (wi === 0) { // мох і трава
        g.fillStyle = P.cap[0]; g.fillRect(x, y, TS, 6);
        g.fillStyle = P.cap[1];
        for (let i = 0; i < 7; i++) {
          const bx = x + r() * TS, bh = 4 + r() * 9;
          g.beginPath(); g.moveTo(bx - 2, y + 3); g.quadraticCurveTo(bx + (r() - .5) * 4, y - bh * .5, bx + (r() - .5) * 6, y - bh); g.lineTo(bx + 2, y + 3); g.fill();
        }
        if (r() < .18) { // світний гриб
          const mx = x + 6 + r() * 20;
          g.fillStyle = '#c9d4ff'; g.fillRect(mx - 1, y - 6, 2, 6);
          g.fillStyle = '#7df9ff'; g.beginPath(); g.ellipse(mx, y - 6, 4, 2.6, 0, Math.PI, 0); g.fill();
          (lv.decoLights || (lv.decoLights = [])).push([mx, y - 6, 26, [125, 249, 255]]);
        } else if (r() < .1) {
          const fx = x + 6 + r() * 20; g.fillStyle = '#ff9ad6'; g.beginPath(); g.arc(fx, y - 7, 2.2, 0, 6.3); g.fill();
          g.strokeStyle = P.cap[1]; g.beginPath(); g.moveTo(fx, y - 5); g.lineTo(fx, y + 1); g.stroke();
        }
        g.fillStyle = P.cap[2]; g.fillRect(x, y, TS, 1);
      } else if (wi === 1) {
        g.fillStyle = P.cap[0]; g.fillRect(x, y, TS, 5);
        g.fillStyle = P.cap[1]; g.fillRect(x, y, TS, 2);
        if (r() < .25) { g.fillStyle = '#3a5a4a'; for (let i = 0; i < 4; i++) { const vx = x + r() * TS; g.fillRect(vx, y - 2 - r() * 3, 2, 5); } }
      } else {
        g.fillStyle = '#d8eeff'; g.beginPath(); g.moveTo(x, y + 7);
        for (let i = 0; i <= 4; i++) g.lineTo(x + i * 8, y - 1 - r() * 3);
        g.lineTo(x + TS, y + 7); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.fillRect(x, y - 1, TS, 2);
        g.fillStyle = 'rgba(120,170,230,.4)'; g.fillRect(x, y + 5, TS, 2);
      }
    }
  },
  _rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); },

  /* ───────────── ГЕРОЙ ───────────── */
  drawHero(g, h, t, skin) {
    const f = h.face, x = h.x, y = h.y + h.h; // y — низ ніг
    g.save();
    g.translate(x, y);
    // тінь
    if (h.onGround) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 11, 3, 0, 0, 6.3); g.fill(); }
    if (h.inv > 0 && Math.floor(t * 18) % 2 === 0) g.globalAlpha = 0.35;
    const sq = h.squash; g.scale(f * (1 + (1 - sq) * 0.6), sq);
    // шарф (у світових координатах відносно)
    g.save(); g.scale(f, 1);
    g.strokeStyle = skin.scarf; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath();
    const sc = h.scarf; g.moveTo(sc[0][0] - x, sc[0][1] - y);
    for (let i = 1; i < sc.length; i++) g.lineTo(sc[i][0] - x, sc[i][1] - y);
    g.stroke(); g.restore();
    const run = h.runPhase, moving = Math.abs(h.vx) > 20 && h.onGround;
    // ноги
    g.strokeStyle = '#120c2a'; g.lineWidth = 4; g.lineCap = 'round';
    const l1 = moving ? Math.sin(run) * 6 : 0, l2 = moving ? -Math.sin(run) * 6 : 0;
    const air = !h.onGround;
    g.beginPath(); g.moveTo(-3, -9); g.lineTo(-3 + l1, air ? -3 : -1 - Math.max(0, Math.cos(run)) * (moving ? 3 : 0)); g.stroke();
    g.beginPath(); g.moveTo(3, -9); g.lineTo(3 + l2, air ? -5 : -1 - Math.max(0, -Math.cos(run)) * (moving ? 3 : 0)); g.stroke();
    // плащ
    const sway = Math.sin(t * 3) * 1.2 - h.vx * 0.012, bob = moving ? Math.abs(Math.sin(run)) * 1.6 : Math.sin(t * 2.2) * 0.6;
    const grd = g.createLinearGradient(0, -34, 0, -6); grd.addColorStop(0, skin.cloak[0]); grd.addColorStop(1, skin.cloak[1]);
    g.fillStyle = grd; g.beginPath();
    g.moveTo(-6, -27 - bob);
    g.quadraticCurveTo(-11 + sway, -15, -12 + sway * 2, -7);
    for (let i = 0; i <= 4; i++) g.lineTo(-12 + sway * 2 + i * 6, -7 + (i % 2 ? 2.5 : 0) + Math.sin(t * 6 + i) * 0.8);
    g.quadraticCurveTo(10 + sway, -15, 6, -27 - bob); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-5, -25 - bob); g.quadraticCurveTo(-9, -15, -10 + sway * 2, -8); g.stroke();
    // голова-каптур
    g.fillStyle = skin.hood; g.beginPath();
    g.moveTo(-9, -27 - bob); g.quadraticCurveTo(-10, -40 - bob, -1, -42 - bob); g.quadraticCurveTo(4, -48 - bob, -6 - h.vx * 0.02, -50 - bob);
    g.quadraticCurveTo(9, -46 - bob, 9.5, -33 - bob); g.quadraticCurveTo(9, -27 - bob, 4, -26 - bob); g.closePath(); g.fill();
    // обличчя-тінь
    g.fillStyle = '#05030f'; g.beginPath(); g.ellipse(2.5, -34 - bob, 5.6, 5.2, 0, 0, 6.3); g.fill();
    const blink = (Math.sin(t * 0.9) > 0.985) ? 0.2 : 1;
    g.fillStyle = skin.eyes; g.shadowColor = skin.eyes; g.shadowBlur = 6;
    g.beginPath(); g.ellipse(1, -34.5 - bob, 1.3, 1.8 * blink, 0, 0, 6.3); g.ellipse(5, -34.5 - bob, 1.3, 1.8 * blink, 0, 0, 6.3); g.fill();
    g.shadowBlur = 0;
    // рука й ліхтар
    const la = h.lanternAng, lx = 9, ly = -22 - bob;
    g.strokeStyle = skin.cloak[1]; g.lineWidth = 3; g.beginPath(); g.moveTo(3, -25 - bob); g.lineTo(lx, ly); g.stroke();
    g.save(); g.translate(lx, ly); g.rotate(la);
    g.strokeStyle = '#8a7a9a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 4); g.stroke();
    const lc = skin.light, fl = h.flare ? 1 : 0.7 + Math.sin(t * 12) * 0.08;
    g.fillStyle = '#3a2a1a'; Art._rrect(g, -3.5, 4, 7, 2, 1); g.fill();
    g.fillStyle = rgba(lc, fl); g.shadowColor = rgba(lc, 1); g.shadowBlur = h.flare ? 18 : 10;
    Art._rrect(g, -3, 6, 6, 7, 2); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 9.5, 1.3, 2, 0, 0, 6.3); g.fill();
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 1; g.beginPath(); g.moveTo(-3, 6); g.lineTo(-3, 13); g.moveTo(3, 6); g.lineTo(3, 13); g.moveTo(-3.5, 13); g.lineTo(3.5, 13); g.stroke();
    g.restore();
    g.restore();
  },
  heroLanternPos(h) {
    const bob = 0, lx = h.x + 9 * h.face, ly = h.y + h.h - 22 + 9;
    return [lx + Math.sin(h.lanternAng) * -9 * h.face, ly + bob];
  },

  /* ───────────── ВОРОГИ ───────────── */
  drawEnemy(g, e, t, wi) {
    const P = PAL[wi]; g.save(); g.translate(e.x, e.y);
    const hit = e.hitT > 0;
    switch (e.type) {
      case 'wisp': Art._wisp(g, e, t, P, hit); break;
      case 'crawler': Art._crawler(g, e, t, wi, P, hit); break;
      case 'bat': Art._bat(g, e, t, wi, P, hit); break;
      case 'shooter': Art._shooter(g, e, t, wi, P, hit); break;
    }
    g.restore();
  },
  _eyes(g, x1, x2, y, col, r = 1.8, glow = 8) {
    g.fillStyle = col; g.shadowColor = col; g.shadowBlur = glow;
    g.beginPath(); g.arc(x1, y, r, 0, 6.3); g.arc(x2, y, r, 0, 6.3); g.fill(); g.shadowBlur = 0;
  },
  _wisp(g, e, t, P, hit) {
    const ph = e.seed * 10;
    for (let i = 0; i < 5; i++) { // хвіст
      const a = 0.18 - i * 0.03, tx = -e.vx * 0.04 * i + Math.sin(t * 3 + ph + i) * 3 * i, ty = 6 + i * 5 + Math.cos(t * 2 + i) * 2;
      g.fillStyle = `rgba(30,10,50,${a + 0.2})`; g.beginPath(); g.arc(tx, ty, 9 - i * 1.4, 0, 6.3); g.fill();
    }
    const grd = g.createRadialGradient(0, 0, 2, 0, 0, 15);
    grd.addColorStop(0, hit ? '#fff' : '#2a0f45'); grd.addColorStop(.6, hit ? 'rgba(255,200,255,.8)' : 'rgba(20,6,40,.95)'); grd.addColorStop(1, 'rgba(20,6,40,0)');
    g.fillStyle = grd; g.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, rr = 12 + Math.sin(t * 5 + i * 1.7 + ph) * 2.5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
    g.fill();
    const look = Math.sign(e.vx || 1) * 2;
    Art._eyes(g, -4 + look, 4 + look, -2, e.flee > 0 ? '#ffffff' : P.enemyEye, 2.2, 10);
  },
  _crawler(g, e, t, wi, P, hit) {
    const d = e.dir, w = e.w / 2, legT = t * 14 * Math.min(1, Math.abs(e.vx) / 40 + 0.2);
    g.scale(d, 1);
    const yb = e.h;
    if (wi === 0) { // павук
      g.strokeStyle = hit ? '#fff' : '#1a0f2e'; g.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        const lp = Math.sin(legT + i * 1.3 + (s > 0 ? 3 : 0)) * 3, bx = (i - 1.5) * 4;
        g.beginPath(); g.moveTo(bx, yb - 9); g.quadraticCurveTo(bx + s * 0 + (i - 1.5) * 6, yb - 18, bx + (i - 1.5) * 8 + lp, yb); g.stroke();
      }
      g.fillStyle = hit ? '#fff' : '#22123d'; g.beginPath(); g.ellipse(-4, yb - 11, 10, 8, 0, 0, 6.3); g.fill();
      g.fillStyle = hit ? '#fff' : '#1a0d30'; g.beginPath(); g.ellipse(7, yb - 9, 6, 5, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(185,140,255,.35)'; g.beginPath(); g.ellipse(-6, yb - 14, 4, 2, -.3, 0, 6.3); g.fill();
      Art._eyes(g, 8, 11, yb - 10, P.enemyEye, 1.4, 6); Art._eyes(g, 6, 9.5, yb - 12.5, P.enemyEye, 1, 4);
    } else if (wi === 1) { // скарабей
      g.strokeStyle = '#120a1e'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const lp = Math.sin(legT + i * 2) * 3; g.beginPath(); g.moveTo((i - 1) * 6, yb - 6); g.lineTo((i - 1) * 7 + lp, yb); g.stroke(); }
      const grd = g.createLinearGradient(0, yb - 22, 0, yb - 4); grd.addColorStop(0, hit ? '#fff' : '#4a2f6e'); grd.addColorStop(1, '#170d2a');
      g.fillStyle = grd; g.beginPath(); g.ellipse(-2, yb - 10, 12, 9, 0, Math.PI, 0); g.lineTo(10, yb - 6); g.lineTo(-14, yb - 6); g.fill();
      g.strokeStyle = '#e2c27a'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(-2, yb - 10, 12, 9, 0, Math.PI, 0); g.moveTo(-2, yb - 19); g.lineTo(-2, yb - 6); g.stroke();
      g.fillStyle = '#1a0d2a'; g.beginPath(); g.ellipse(11, yb - 9, 5, 4, 0, 0, 6.3); g.fill();
      Art._eyes(g, 12, 14, yb - 10, P.enemyEye, 1.3, 6);
    } else { // сніговий звір
      const bob = Math.abs(Math.sin(legT * .5)) * 1.5;
      g.fillStyle = '#16233f'; g.fillRect(-8, yb - 6, 5, 6); g.fillRect(3, yb - 6, 5, 6);
      g.fillStyle = hit ? '#fff' : '#cfe3ff'; g.beginPath();
      for (let i = 0; i < 14; i++) { const a = Math.PI + i / 13 * Math.PI, rr = 14 + (i % 2) * 2.5; g.lineTo(Math.cos(a) * rr, yb - 6 - bob + Math.sin(a) * 15); }
      g.lineTo(14, yb - 4); g.lineTo(-14, yb - 4); g.fill();
      g.fillStyle = '#20345c'; g.beginPath(); g.ellipse(6, yb - 13 - bob, 6, 5, 0, 0, 6.3); g.fill();
      Art._eyes(g, 5, 9, yb - 14 - bob, P.enemyEye, 1.5, 8);
    }
  },
  _bat(g, e, t, wi, P, hit) {
    const fl = Math.sin(t * 18 + e.seed * 9);
    const body = wi === 1 ? '#1c0f2c' : wi === 2 ? '#1a2f55' : '#1a0d2e';
    g.fillStyle = hit ? '#fff' : body;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(0, -2);
      g.quadraticCurveTo(s * 10, -10 - fl * 8, s * 20, -4 - fl * 10);
      g.lineTo(s * 16, 1 - fl * 4); g.lineTo(s * 12, -1 - fl * 2); g.lineTo(s * 8, 3); g.closePath(); g.fill();
    }
    g.beginPath(); g.ellipse(0, 0, 5.5, 7, 0, 0, 6.3); g.fill();
    g.beginPath(); g.moveTo(-4, -5); g.lineTo(-3, -11); g.lineTo(-1, -6); g.moveTo(4, -5); g.lineTo(3, -11); g.lineTo(1, -6); g.fill();
    Art._eyes(g, -2, 2, -2, P.enemyEye, 1.3, 6);
  },
  _shooter(g, e, t, wi, P, hit) {
    const ch = e.charge || 0, yb = e.h;
    if (wi === 0) { // тотем-колючка
      g.fillStyle = hit ? '#fff' : '#22163a';
      g.beginPath(); g.moveTo(-9, yb); g.quadraticCurveTo(-12, yb - 20, -6, yb - 34); g.quadraticCurveTo(0, yb - 44, 6, yb - 34); g.quadraticCurveTo(12, yb - 20, 9, yb); g.fill();
      g.strokeStyle = '#120a22'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const sy = yb - 6 - i * 6, s = i % 2 ? 1 : -1; g.beginPath(); g.moveTo(s * 7, sy); g.lineTo(s * 14, sy - 4); g.stroke(); }
    } else if (wi === 1) { // кам'яна голова
      g.fillStyle = hit ? '#fff' : '#3a2f55'; Art._rrect(g, -12, yb - 40, 24, 40, 5); g.fill();
      g.fillStyle = '#2a2142'; g.fillRect(-14, yb - 42, 28, 6); g.fillRect(-14, yb - 4, 28, 4);
      g.strokeStyle = 'rgba(226,194,122,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, yb - 14); g.lineTo(8, yb - 14); g.moveTo(-5, yb - 9); g.lineTo(5, yb - 9); g.stroke();
    } else { // крижаний дух
      g.fillStyle = hit ? '#fff' : 'rgba(120,190,255,.75)';
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 5 - 4, yb); g.lineTo(i * 5, yb - 30 + Math.abs(i) * 7 - Math.sin(t * 2 + i) * 2); g.lineTo(i * 5 + 4, yb); g.fill(); }
    }
    const ey = wi === 2 ? yb - 26 : yb - 26;
    const eg = g.createRadialGradient(0, ey, 0, 0, ey, 9 + ch * 6);
    eg.addColorStop(0, '#fff'); eg.addColorStop(.3, P.enemyEye); eg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg; g.beginPath(); g.arc(0, ey, 9 + ch * 6, 0, 6.3); g.fill();
    g.fillStyle = '#0a0414'; g.beginPath(); g.ellipse(Math.sign(e.lookX || 0) * 1.5, ey, 1.6, 4, 0, 0, 6.3); g.fill();
  },
  drawOrb(g, o, t) {
    const grd = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r + 5);
    grd.addColorStop(0, '#0a0016'); grd.addColorStop(.55, o.ice ? 'rgba(160,230,255,.9)' : 'rgba(110,20,90,.9)'); grd.addColorStop(1, 'rgba(255,61,139,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(o.x, o.y, o.r + 5, 0, 6.3); g.fill();
    if (o.ice) { g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(o.x, o.y - 8); g.lineTo(o.x + 4, o.y); g.lineTo(o.x, o.y + 10); g.lineTo(o.x - 4, o.y); g.fill(); }
  },

  /* ───────────── БОСИ ───────────── */
  drawBoss(g, b, t, wi) {
    g.save(); g.translate(b.x, b.y);
    const hit = b.hitT > 0;
    if (b.kind === 1) Art._boss1(g, b, t, hit);
    else if (b.kind === 2) Art._boss2(g, b, t, hit);
    else Art._boss3(g, b, t, hit);
    g.restore();
  },
  _boss1(g, b, t, hit) { // Серце Мороку — темне дерево з оком
    const breathe = Math.sin(t * 1.6) * 3, rage = b.phase2 ? 1 : 0;
    g.strokeStyle = '#0c0718'; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { // корені
      const a = -0.2 + i / 6 * 1.4 + Math.PI * 0.8, len = 70 + i * 8;
      g.lineWidth = 9 - i * 0.6; g.beginPath(); g.moveTo(0, 40);
      g.quadraticCurveTo(Math.cos(a + .3) * len * .6, 50 + Math.sin(t + i) * 4, (i - 3) * 30, 64); g.stroke();
    }
    const grd = g.createRadialGradient(0, -10, 10, 0, 0, 90);
    grd.addColorStop(0, hit ? '#6a3a8a' : '#2a1144'); grd.addColorStop(1, '#0a0516');
    g.fillStyle = grd; g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * 6.283, rr = 58 + Math.sin(a * 5 + t * 2) * 6 + breathe + (a > 3.6 && a < 5.8 ? 25 * Math.sin((a - 3.6) / 2.2 * Math.PI) : 0);
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr * 0.9, Math.sin(a) * rr * 0.8 + 8);
    }
    g.fill();
    g.strokeStyle = rage ? 'rgba(255,61,139,.7)' : 'rgba(185,140,255,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * .2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * 30, Math.sin(a) * 25, Math.cos(a + .4) * 52, Math.sin(a + .4) * 42); g.stroke(); }
    // гілки-роги
    g.strokeStyle = '#120820'; g.lineWidth = 7;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 25, -50); g.quadraticCurveTo(s * 45, -90, s * 30 + Math.sin(t + s) * 4, -120); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(s * 38, -80); g.lineTo(s * 60, -100); g.stroke(); g.lineWidth = 7; }
    const open = b.eyeOpen;
    g.fillStyle = '#05010a'; g.beginPath(); g.ellipse(0, -8, 26, 22 * Math.max(0.08, open), 0, 0, 6.3); g.fill();
    if (open > 0.1) {
      const eg = g.createRadialGradient(0, -8, 0, 0, -8, 20);
      eg.addColorStop(0, '#fff'); eg.addColorStop(.3, '#ff3d8b'); eg.addColorStop(1, '#3a0020');
      g.fillStyle = eg; g.beginPath(); g.ellipse(0, -8, 18, 16 * open, 0, 0, 6.3); g.fill();
      g.fillStyle = '#05010a'; g.beginPath(); g.ellipse(b.look * 5, -8, 4, 11 * open, 0, 0, 6.3); g.fill();
    } else { g.strokeStyle = '#ff3d8b'; g.lineWidth = 2; g.beginPath(); g.moveTo(-22, -8); g.quadraticCurveTo(0, 0, 22, -8); g.stroke(); }
  },
  _boss2(g, b, t, hit) { // Вартовий — маска з щитом
    const fl = Math.sin(t * 2) * 4;
    g.translate(0, fl);
    // мантія-дим
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(25,8,40,${0.5 - i * 0.06})`; g.beginPath(); g.ellipse(Math.sin(t * 2 + i) * 8, 30 + i * 9, 34 - i * 3, 14, 0, 0, 6.3); g.fill(); }
    // щит
    if (!b.stun) {
      g.strokeStyle = `rgba(226,194,122,${0.35 + Math.sin(t * 4) * 0.15})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(0, 0, 58, 0, 6.3); g.stroke();
      g.strokeStyle = 'rgba(255,207,122,.15)'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 58, t, t + 2); g.stroke();
    }
    // маска
    const grd = g.createLinearGradient(0, -44, 0, 40); grd.addColorStop(0, hit ? '#fff4d0' : '#e2c27a'); grd.addColorStop(.5, '#8a6a2a'); grd.addColorStop(1, '#3a2510');
    g.fillStyle = grd; g.beginPath();
    g.moveTo(0, -46); g.bezierCurveTo(32, -44, 40, -10, 30, 14); g.bezierCurveTo(22, 34, 8, 42, 0, 44); g.bezierCurveTo(-8, 42, -22, 34, -30, 14); g.bezierCurveTo(-40, -10, -32, -44, 0, -46); g.fill();
    g.strokeStyle = '#3a2510'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, -18); g.stroke();
    // промені корони
    g.fillStyle = '#2a1a0a';
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 9 - 4, -40 + Math.abs(i) * 3); g.lineTo(i * 12, -64 + Math.abs(i) * 5); g.lineTo(i * 9 + 4, -40 + Math.abs(i) * 3); g.fill(); }
    // очі
    g.fillStyle = '#0a0414';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 13, -8, 9, 6, s * 0.2, 0, 6.3); g.fill(); }
    Art._eyes(g, -13, 13, -8, b.phase2 ? '#ff3d8b' : '#ff8a3d', 3.2, 14);
    g.fillStyle = '#0a0414'; g.beginPath(); g.ellipse(0, 22, 8, 3 + (b.casting ? 4 : 0), 0, 0, 6.3); g.fill();
  },
  _boss3(g, b, t, hit) { // Королева Вічної Ночі
    const fl = b.stun ? 0 : Math.sin(t * 2.4) * 5;
    g.translate(0, fl);
    if (b.stun) { g.fillStyle = 'rgba(190,240,255,.25)'; g.beginPath(); g.ellipse(0, 4, 46, 58, 0, 0, 6.3); g.fill(); }
    // сукня-сяйво
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.16, wv = Math.sin(t * 3 + i) * 6;
      const grd = g.createLinearGradient(0, -10, 0, 70); grd.addColorStop(0, hit ? '#fff' : '#1d2f6a'); grd.addColorStop(1, 'rgba(80,255,200,0)');
      g.fillStyle = grd; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(Math.sin(a) * 40 + wv, 30, Math.sin(a) * 60 + wv, 70); g.lineTo(Math.sin(a) * 60 + wv + 10, 70); g.quadraticCurveTo(Math.sin(a) * 30, 20, 4, -10); g.fill();
    }
    // крила з льоду
    g.fillStyle = 'rgba(160,230,255,.35)';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 8, -16); g.quadraticCurveTo(s * 60, -60 + Math.sin(t * 3) * 6, s * 70, -10); g.quadraticCurveTo(s * 50, -20, s * 40, 10); g.quadraticCurveTo(s * 30, -10, s * 8, -6); g.fill(); }
    g.fillStyle = hit ? '#fff' : '#0e1a3e'; g.beginPath(); g.ellipse(0, -12, 12, 18, 0, 0, 6.3); g.fill();
    g.fillStyle = '#dff6ff'; g.beginPath(); g.arc(0, -34, 10, 0, 6.3); g.fill();
    g.fillStyle = '#0a1230'; g.beginPath(); g.ellipse(0, -32, 8, 8, 0, 0, 6.3); g.fill();
    Art._eyes(g, -3.5, 3.5, -33, '#9ef7ff', 1.8, 12);
    g.fillStyle = '#bff4ff';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 5 - 3, -42); g.lineTo(i * 5, -56 + Math.abs(i) * 4); g.lineTo(i * 5 + 3, -42); g.fill(); }
    if (b.telegraph > 0) { g.strokeStyle = `rgba(158,247,255,${b.telegraph})`; g.lineWidth = 3; g.beginPath(); g.arc(0, -10, 40 + (1 - b.telegraph) * 20, 0, 6.3); g.stroke(); }
  },

  /* ───────────── ОБ'ЄКТИ ───────────── */
  crystal(g, x, y, t, s = 1, seed = 0) {
    const bob = Math.sin(t * 3 + seed) * 2.5;
    g.save(); g.translate(x, y + bob); g.scale(s, s); g.rotate(Math.sin(t * 2 + seed) * 0.15);
    const grd = g.createLinearGradient(-6, -9, 6, 9); grd.addColorStop(0, '#f0feff'); grd.addColorStop(.45, '#7df9ff'); grd.addColorStop(1, '#3a5bff');
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, -10); g.lineTo(6, -3); g.lineTo(4, 9); g.lineTo(-4, 9); g.lineTo(-6, -3); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(0, -10); g.lineTo(-2, -3); g.lineTo(-6, -3); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-6, -3); g.lineTo(6, -3); g.moveTo(0, -10); g.lineTo(0, 9); g.stroke();
    g.restore();
  },
  artifactIcon(g, id, x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.save(); g.rotate(t * 0.5);
    g.strokeStyle = 'rgba(255,210,122,.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, 13); g.lineTo(0, 19); g.stroke(); }
    g.restore();
    const gold = g.createLinearGradient(-10, -10, 10, 10); gold.addColorStop(0, '#fff5d0'); gold.addColorStop(.5, '#ffcf6a'); gold.addColorStop(1, '#b0701a');
    g.fillStyle = gold; g.strokeStyle = '#5a3208'; g.lineWidth = 1;
    const icy = ['#e8fbff', '#7df9ff', '#2c6cff'];
    switch (id) {
      case 0: g.beginPath(); g.moveTo(-8, 10); g.quadraticCurveTo(-6, -6, 8, -12); g.quadraticCurveTo(4, 2, -8, 10); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-8, 10); g.lineTo(4, -6); g.stroke(); break;
      case 1: { const d = g.createRadialGradient(-2, 0, 1, 0, 2, 10); d.addColorStop(0, '#fff'); d.addColorStop(1, '#4fb8ff'); g.fillStyle = d; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(9, 2, 0, 10); g.quadraticCurveTo(-9, 2, 0, -11); g.fill(); break; }
      case 2: g.beginPath(); g.arc(0, 0, 10, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = '#2a1a40'; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill(); g.fillStyle = '#7df9ff'; g.beginPath(); g.moveTo(0, -6); g.lineTo(2, 0); g.lineTo(0, 6); g.lineTo(-2, 0); g.fill(); break;
      case 3: g.fillStyle = '#7a5a2a'; g.beginPath(); g.ellipse(0, 3, 7, 9, 0, 0, 6.3); g.fill(); g.fillStyle = '#8fe86a'; g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(8, -14, 10, -8); g.quadraticCurveTo(4, -6, 0, -5); g.fill(); break;
      case 4: g.fillStyle = icy[1]; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(11, -4, 0, 11); g.quadraticCurveTo(-11, -4, 0, -11); g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-4, -2); g.quadraticCurveTo(0, 2, 4, -2); g.stroke(); break;
      case 5: g.beginPath(); g.arc(0, 0, 10, 0, 6.3); g.fill(); g.stroke(); g.strokeStyle = '#5a3208'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); g.stroke(); } break;
      case 6: g.beginPath(); g.moveTo(0, -11); g.bezierCurveTo(10, -11, 11, 4, 0, 11); g.bezierCurveTo(-11, 4, -10, -11, 0, -11); g.fill(); g.fillStyle = '#2a1a40'; g.beginPath(); g.ellipse(-4, -2, 3, 2, 0, 0, 6.3); g.ellipse(4, -2, 3, 2, 0, 0, 6.3); g.fill(); g.strokeStyle = '#2a1a40'; g.beginPath(); g.moveTo(3, -10); g.lineTo(-1, 2); g.lineTo(2, 10); g.stroke(); break;
      case 7: g.strokeStyle = '#dff6ff'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -11); g.moveTo(0, -6); g.lineTo(3, -9); g.moveTo(0, -6); g.lineTo(-3, -9); g.stroke(); g.restore(); } break;
      case 8: g.fillStyle = '#fff6c8'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 4.5 : 11; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); break;
      case 9: g.beginPath(); g.moveTo(-11, 7); g.lineTo(-11, -4); g.lineTo(-6, 1); g.lineTo(0, -10); g.lineTo(6, 1); g.lineTo(11, -4); g.lineTo(11, 7); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7df9ff'; g.beginPath(); g.arc(0, 2, 2.5, 0, 6.3); g.fill(); break;
    }
    g.restore();
  },
};
