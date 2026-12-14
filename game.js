/* ТІНЬ: Останнє світло — ігрове ядро: фізика, світло, вороги, головоломки, боси, рендер світу. */
'use strict';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/* ───────────── ЗБЕРЕЖЕННЯ ───────────── */
const SAVE_KEY = 'shadow_last_light_v1';
function defaultSave() {
  return {
    v: 1, unlocked: 0, levels: {}, wallet: 0, totalCrystals: 0,
    upgrades: { light: 0, energy: 0, health: 0 },
    abilities: { double: false, dash: false, magnet: false, nova: false },
    skins: ['wanderer'], skin: 'wanderer', artifacts: [], achievements: [],
    stats: { kills: 0, deaths: 0, chests: 0, secrets: 0, flawless: 0 },
    settings: { sfx: true, music: true, vibro: true, quality: 'high', lefty: false },
    introSeen: false, lastLevel: 0,
  };
}
function mergeDeep(a, b) {
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) mergeDeep(a[k], b[k]);
    else if (b[k] !== undefined) a[k] = b[k];
  }
  return a;
}
let save = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return mergeDeep(defaultSave(), s || {}); } catch (e) { return defaultSave(); } })();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
function lvlSave(i) { return save.levels[i] || (save.levels[i] = { done: false, best: 0, art: false, secrets: [], chests: [] }); }

/* ───────────── КАНВАС І МАСШТАБ ───────────── */
const cv = $('game'), ctx = cv.getContext('2d');
const lc = document.createElement('canvas'), lctx = lc.getContext('2d');
let CW = 0, CH = 0, DPR = 1, SC = 1, S = 1, VW = 0, VH = 0, KT = 2, vignette = null, portrait = false;
function resize() {
  CW = window.innerWidth; CH = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, save.settings.quality === 'high' ? 2 : 1.25);
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  portrait = CH > CW;
  SC = portrait ? CW / (12 * TS) : CH / (10.5 * TS);
  S = SC * DPR; VW = CW / SC; VH = CH / SC;
  const lr = save.settings.quality === 'high' ? 0.5 : 0.35;
  lc.width = Math.max(2, Math.round(cv.width * lr)); lc.height = Math.max(2, Math.round(cv.height * lr));
  const newKT = save.settings.quality === 'high' ? Math.min(2, Math.ceil(S)) : 1;
  if (newKT !== KT) { KT = newKT; bgCache = {}; if (lv) lv.chunks = null; }
  vignette = null;
}

/* ───────────── РІВЕНЬ ───────────── */
const TILE = { '.': 0, '#': 1, '=': 2, 'I': 3, '^': 4, '~': 5, 'F': 6, 'D': 7, 'G': 8, 'B': 9, 'T': 10 };
let lv = null, P = null, bgCache = {};
let enemies = [], orbs = [], parts = [], beams = [], boss = null, rootSpikes = [], floatTexts = [];
let cam = { x: 0, y: 0, shake: 0 }, time = 0, levelTime = 0;

function getBg(wi, keepOthers) {
  const k = wi + '_' + KT;
  if (!bgCache[k] && !keepOthers) for (const o in bgCache) delete bgCache[o]; // економимо пам'ять на iPhone
  return bgCache[k] || (bgCache[k] = Art.buildBackground(wi, Math.min(KT, 1.5)));
}

function loadLevel(idx) {
  const def = LEVELS[idx], rows = buildLevelRows(def).map(r => r.split(''));
  const w = rows[0].length, h = rows.length;
  // ворота тягнуться вгору до перешкоди — їх не перестрибнути
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (rows[y][x] === 'G') {
    for (let yy = y - 1; yy >= 0 && rows[yy][x] === '.'; yy--) rows[yy][x] = 'G';
    break;
  }
  const L = {
    idx, def, w, h, wi: def.world, rows, tiles: new Uint8Array(w * h), bar: new Float32Array(w * h), gateOpen: new Uint8Array(w * h), gateAnim: new Float32Array(w * h),
    gateGroup: new Int16Array(w * h).fill(-1), crum: new Float32Array(w * h).fill(-1), fgroup: new Int16Array(w * h).fill(-1), fAlpha: new Float32Array(w * h).fill(1),
    crystals: [], hearts: [], energies: [], chests: [], checkpoints: [], signs: [], emitters: [], mirrors: [], receivers: [], icicles: [], mush: [],
    artifact: null, portal: null, start: null, decoLights: [], fgroups: 0, bossDef: null, arena: def.arena || null,
    raw(tx, ty) { if (tx < 0 || tx >= w) return '#'; if (ty < 0 || ty >= h) return '.'; return rows[ty][tx]; },
    crystalTotal: 0,
  };
  const C = (tx) => tx * TS + TS / 2;
  const signsQ = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const ch = rows[y][x], i = y * w + x;
    let t = TILE[ch];
    if (t !== undefined) {
      L.tiles[i] = t;
      if (t === 7) L.bar[i] = 1;
      if (t === 10) L.mush.push({ tx: x, ty: y, sq: 0 });
      continue;
    }
    rows[y][x] = '.';
    const cx = C(x), cy = y * TS + TS / 2;
    switch (ch) {
      case 'P': L.start = { x: cx, y: (y + 1) * TS }; break;
      case 'E': L.portal = { x: cx, y: (y + 1) * TS, active: !def.boss, t: 0 }; break;
      case 'c': L.crystals.push({ x: cx, y: cy, taken: false, seed: Math.random() * 6, vx: 0, vy: 0, mag: false }); break;
      case 'H': L.hearts.push({ x: cx, y: cy, taken: false }); break;
      case '+': L.energies.push({ x: cx, y: cy, taken: false }); break;
      case 'A': L.artifact = { x: cx, y: cy, taken: false, id: idx }; break;
      case 'C': L.chests.push({ x: cx, y: (y + 1) * TS, open: false, t: 0, id: L.chests.length }); break;
      case 'K': L.checkpoints.push({ x: cx, y: (y + 1) * TS, on: false, t: 0 }); break;
      case '?': signsQ.push({ x: cx, y: (y + 1) * TS }); break;
      case 'L': L.emitters.push({ tx: x, ty: y, dx: 1, dy: 0 }); break;
      case 'J': L.emitters.push({ tx: x, ty: y, dx: -1, dy: 0 }); break;
      case 'V': L.emitters.push({ tx: x, ty: y, dx: 0, dy: 1 }); break;
      case 'U': L.emitters.push({ tx: x, ty: y, dx: 0, dy: -1 }); break;
      case 'M': case 'N': case 'm': case 'n': case 'Z': {
        const st = (ch === 'M' || ch === 'm') ? 0 : ch === 'Z' ? 2 : 1;
        L.mirrors.push({ tx: x, ty: y, state: st, fixed: ch === 'm' || ch === 'n', z: ch === 'Z', ang: st === 0 ? -Math.PI / 4 : st === 1 ? Math.PI / 4 : 0 });
        break;
      }
      case 'R': L.receivers.push({ tx: x, ty: y, lit: false, latched: false, glow: 0 }); break;
      case 'Y': L.icicles.push({ x: cx, y: y * TS, hy: y * TS, state: 'hang', t: 0, vy: 0, grow: 1 }); break;
      case 'w': case 's': case 'b': case 'o': L._en = L._en || []; L._en.push({ ch, x: cx, y: cy, ty: y }); break;
      case 'X': L.bossDef = { kind: def.boss, x: cx, y: cy, ty: y }; break;
    }
  }
  signsQ.forEach((s, k) => { s.text = def.signs[k] || ''; L.signs.push(s); });
  L.crystalTotal = L.crystals.length + L.chests.length * 10;
  // ворота: прив'язка до найближчого приймача
  for (let i = 0; i < w * h; i++) if (L.tiles[i] === 8) {
    const gx = i % w; let best = -1, bd = 1e9;
    L.receivers.forEach((r, k) => { const d = Math.abs(r.tx - gx); if (d < bd) { bd = d; best = k; } });
    L.gateGroup[i] = best;
  }
  // групи фальшивих стін
  for (let i = 0; i < w * h; i++) if (L.tiles[i] === 6 && L.fgroup[i] < 0) {
    const g = L.fgroups++, st = [i];
    while (st.length) { const j = st.pop(); if (j < 0 || j >= w * h || L.tiles[j] !== 6 || L.fgroup[j] >= 0) continue; L.fgroup[j] = g; st.push(j + 1, j - 1, j + w, j - w); }
  }
  lv = L;
  // гравець
  const maxHp = 3 + save.upgrades.health, maxEn = 100 + save.upgrades.energy * 25;
  P = {
    x: L.start.x, y: L.start.y - 36, w: 16, h: 36, vx: 0, vy: 0, face: 1, onGround: false, ground: 0, coyote: 0, jumpBuf: 0, jumps: 0,
    hp: maxHp, maxHp, en: maxEn, maxEn, flare: false, flareHeld: 0, regenDelay: 0, inv: 0, dashT: 0, dashCd: 0, squash: 1, runPhase: 0, lanternAng: 0, lanternV: 0,
    stepT: 0, scarf: [], check: { x: L.start.x, y: L.start.y }, dead: false, combo: 0, comboT: 0, wasGround: false, fallFrom: 0, signNear: null,
  };
  for (let i = 0; i < 7; i++) P.scarf.push([P.x, P.y + 14]);
  enemies = []; orbs = []; parts = []; beams = []; rootSpikes = []; floatTexts = []; boss = null;
  (L._en || []).forEach(d => spawnEnemy(d.ch, d.x, d.y));
  if (L.bossDef) boss = makeBoss(L.bossDef);
  levelStats = { crystals: 0, chests: 0, secrets: 0, art: false, dmg: 0, kills: 0 };
  levelTime = 0;
  cam.x = clamp(P.x - VW / 2, 0, Math.max(0, L.w * TS - VW)); cam.y = camTargetY();
  lv.chunks = null;
  lv.fTile = null;
}
let levelStats = {};

function solidCode(i) {
  const c = lv.tiles[i];
  return c === 1 || c === 3 || c === 10 || (c === 7 && lv.bar[i] > 0) || (c === 8 && !lv.gateOpen[i]) || (c === 9 && lv.crum[i] < 0.55);
}
function solidAt(tx, ty) {
  if (tx < 0 || tx >= lv.w) return true;
  if (ty < 0 || ty >= lv.h) return false;
  return solidCode(ty * lv.w + tx);
}
function tileAt(tx, ty) { if (tx < 0 || tx >= lv.w || ty < 0 || ty >= lv.h) return 0; return lv.tiles[ty * lv.w + tx]; }
function beamBlocked(tx, ty) {
  if (tx < 0 || tx >= lv.w || ty < -2 || ty >= lv.h) return true;
  if (ty < 0) return false;
  const i = ty * lv.w + tx, c = lv.tiles[i];
  return c === 6 || solidCode(i);
}

/* ───────────── ПАРАМЕТРИ ───────────── */
const PH = { grav: 1900, maxFall: 820, run: 205, accG: 2300, decG: 2600, accIce: 520, decIce: 140, accAir: 1500, jump: 640, dbl: 570, coyote: 0.1, buffer: 0.13, bounce: 1000 };
function lightRadius() {
  let r = 132 + save.upgrades.light * 24 + save.artifacts.length * 4;
  if (boss && boss.kind === 3 && boss.phase2 && boss.active) r *= 0.82;
  return r;
}
const flareR = () => lightRadius() * 1.65;

/* ───────────── ВОРОГИ ───────────── */
function spawnEnemy(ch, x, y) {
  const wi = lv.wi, base = { x, y, vx: 0, vy: 0, hitT: 0, seed: Math.random(), t: Math.random() * 3, dead: false, flee: 0 };
  let e;
  if (ch === 'w') e = { ...base, type: 'wisp', w: 22, h: 22, hp: wi === 2 ? 3 : 2, hx: x, hy: y };
  else if (ch === 's') e = { ...base, type: 'crawler', w: wi === 2 ? 28 : 26, h: wi === 2 ? 26 : 20, hp: wi === 2 ? 5 : 3, dir: -1, y: y + TS / 2 - (wi === 2 ? 26 : 20), stomp: true };
  else if (ch === 'b') e = { ...base, type: 'bat', w: 26, h: 16, hp: wi === 2 ? 2 : 1, hx: x, hy: y, state: 'idle', st: 0 };
  else if (ch === 'o') e = { ...base, type: 'shooter', w: 22, h: 44, hp: 4, y: y + TS / 2 - 44, cd: 1.5 + Math.random(), charge: 0 };
  if (e) { e.maxHp = e.hp; enemies.push(e); }
  return e;
}
function enemyBox(e) {
  if (e.type === 'crawler' || e.type === 'shooter') return [e.x - e.w / 2, e.y, e.w, e.h];
  return [e.x - e.w / 2, e.y - e.h / 2, e.w, e.h];
}
function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }

function damageEnemy(e, amt, fromX) {
  if (e.dead) return;
  e.hp -= amt; e.hitT = 0.12;
  if (Math.random() < 0.3) Sound.play('enemyHit');
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true;
  const [bx, by, bw, bh] = enemyBox(e), cx = bx + bw / 2, cy = by + bh / 2;
  burst(cx, cy, 26, lv.wi === 2 ? [160, 230, 255] : [185, 120, 255], 160, 0.9, 3, 0, true);
  burst(cx, cy, 12, [20, 8, 40], 90, 1.2, 5, -40, false);
  Sound.play('enemyDie'); vibrate(15);
  save.stats.kills++; levelStats.kills++;
  const r = Math.random();
  if (r < 0.35) lv.crystals.push({ x: cx, y: cy, taken: false, seed: 0, vx: rnd(-60, 60), vy: -200, drop: true, life: 12 });
  else if (r < 0.6) lv.energies.push({ x: cx, y: cy, taken: false, drop: true, vy: -150, life: 12 });
}

function updateEnemies(dt) {
  const lp = lanternPos(), fr = flareR(), lr = lightRadius();
  for (const e of enemies) {
    if (e.dead) continue;
    e.t += dt; if (e.hitT > 0) e.hitT -= dt; if (e.flee > 0) e.flee -= dt;
    const [bx, by, bw, bh] = enemyBox(e), cx = bx + bw / 2, cy = by + bh / 2;
    const dP = dist(cx, cy, P.x, P.y + P.h / 2), dL = dist(cx, cy, lp[0], lp[1]);
    // світло ранить
    if (P.flare && dL < fr * 0.92) { damageEnemy(e, dt * 3.2 * (1.2 - dL / fr * 0.5)); e.flee = 0.4; if (Math.random() < dt * 20) spark(cx + rnd(-8, 8), cy + rnd(-8, 8)); }
    if (e.dead) continue;
    switch (e.type) {
      case 'wisp': {
        let tx = e.hx + Math.sin(e.t * 0.8) * 30, ty = e.hy + Math.sin(e.t * 1.3) * 14, sp = 60;
        if (e.flee > 0 || (dL < lr * 0.55)) { const a = Math.atan2(cy - lp[1], cx - lp[0]); tx = cx + Math.cos(a) * 100; ty = cy + Math.sin(a) * 100; sp = 150; }
        else if (dP < 280) { tx = P.x; ty = P.y + P.h / 2; sp = dP < lr ? 45 : 78; }
        const a = Math.atan2(ty - e.y, tx - e.x), d = Math.hypot(tx - e.x, ty - e.y);
        const tvx = d > 4 ? Math.cos(a) * sp : 0, tvy = d > 4 ? Math.sin(a) * sp : 0;
        e.vx = lerp(e.vx, tvx, dt * 2.5); e.vy = lerp(e.vy, tvy, dt * 2.5);
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.y = Math.min(e.y, lv.h * TS - 40);
        if (Math.random() < dt * 8) parts.push(mkPart(e.x + rnd(-6, 6), e.y + 8, rnd(-10, 10), rnd(10, 30), 0.8, 4, [25, 8, 45], 0, false, 0.5));
        break;
      }
      case 'crawler': {
        const sp = (lv.wi === 2 ? 42 : 55) * (dL < lr * 0.7 ? 0.55 : 1);
        e.vx = e.dir * sp; e.vy = Math.min(e.vy + PH.grav * dt, PH.maxFall);
        const nx = e.x + e.vx * dt, front = nx + e.dir * e.w / 2, fx = Math.floor(front / TS);
        const footY = Math.floor((e.y + e.h + 2) / TS), midY = Math.floor((e.y + e.h / 2) / TS);
        const wall = solidAt(fx, midY), edge = !solidAt(fx, footY) && tileAt(fx, footY) !== 2;
        if (wall || (e.onG && edge)) e.dir *= -1; else e.x = nx;
        e.y += e.vy * dt; e.onG = false;
        const ty = Math.floor((e.y + e.h) / TS);
        if (e.vy >= 0 && (solidAt(Math.floor(e.x / TS), ty) || tileAt(Math.floor(e.x / TS), ty) === 2)) { e.y = ty * TS - e.h; e.vy = 0; e.onG = true; }
        if (e.y > lv.h * TS) { e.dead = true; }
        break;
      }
      case 'bat': {
        e.st += dt;
        if (e.state === 'idle') {
          e.x = e.hx + Math.sin(e.t * 1.2) * 24; e.y = e.hy + Math.sin(e.t * 2.6) * 8;
          if (dP < 210 && e.st > 1 && e.flee <= 0) { e.state = 'swoop'; e.st = 0; const a = Math.atan2(P.y + P.h / 2 - e.y, P.x - e.x); e.vx = Math.cos(a) * 210; e.vy = Math.sin(a) * 210; }
        } else if (e.state === 'swoop') {
          e.x += e.vx * dt; e.y += e.vy * dt;
          if (e.st > 1.1 || e.flee > 0 || solidAt(Math.floor(e.x / TS), Math.floor(e.y / TS))) { e.state = 'back'; e.st = 0; }
        } else {
          const a = Math.atan2(e.hy - e.y, e.hx - e.x); e.x += Math.cos(a) * 120 * dt; e.y += Math.sin(a) * 120 * dt;
          if (dist(e.x, e.y, e.hx, e.hy) < 8) { e.state = 'idle'; e.st = 0; }
        }
        break;
      }
      case 'shooter': {
        e.lookX = P.x - e.x; e.cd -= dt;
        if (dP < 400 && e.cd < 0.8) e.charge = clamp(1 - e.cd / 0.8, 0, 1); else e.charge = Math.max(0, e.charge - dt * 2);
        if (e.cd <= 0) {
          e.cd = 2.6 + Math.random() * 0.6;
          if (dP < 400) {
            const ox = e.x, oy = e.y + 18, a = Math.atan2(P.y + P.h / 2 - oy, P.x - ox);
            orbs.push({ x: ox, y: oy, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 6, life: 5, ice: lv.wi === 2 });
            Sound.play('shoot');
          }
        }
        break;
      }
    }
    // контакт з гравцем
    if (!P.dead) {
      const [ex, ey, ew, eh] = enemyBox(e);
      if (overlap(P.x - P.w / 2, P.y, P.w, P.h, ex + 3, ey + 3, ew - 6, eh - 6)) {
        if (P.dashT > 0) { damageEnemy(e, 2); }
        else if (e.stomp && P.vy > 60 && P.y + P.h - ey < 14) { damageEnemy(e, 3); P.vy = -480; Sound.play('stomp'); burst(P.x, P.y + P.h, 8, [200, 200, 255], 90, 0.4, 2, 200); }
        else hurt(1, e.x);
      }
    }
  }
  enemies = enemies.filter(e => !e.dead);
}

function updateOrbs(dt) {
  const lp = lanternPos(), fr = flareR();
  for (const o of orbs) {
    o.life -= dt; o.x += o.vx * dt; o.y += o.vy * dt;
    if (o.grav) o.vy += o.grav * dt;
    if (o.warn > 0) { o.warn -= dt; o.vy = 0; o.y = o.y; continue; }
    if (Math.random() < dt * 30) parts.push(mkPart(o.x, o.y, rnd(-15, 15), rnd(-15, 15), 0.5, 3, o.ice ? [150, 220, 255] : [120, 20, 90], 0, true, 0.7));
    if (P.flare && dist(o.x, o.y, lp[0], lp[1]) < fr * 0.85 && !o.ice) { o.life = 0; burst(o.x, o.y, 10, [255, 220, 150], 120, 0.4, 2, 0, true); continue; }
    if (P.flare && o.ice && dist(o.x, o.y, lp[0], lp[1]) < fr * 0.45) { o.life = 0; burst(o.x, o.y, 10, [200, 240, 255], 120, 0.4, 2, 0, true); Sound.play('shatter'); continue; }
    if (solidAt(Math.floor(o.x / TS), Math.floor(o.y / TS)) && o.y > 0) { o.life = 0; burst(o.x, o.y, 8, o.ice ? [190, 235, 255] : [150, 40, 120], 80, 0.4, 2, 100); if (o.ice) Sound.play('shatter'); continue; }
    if (!P.dead && P.dashT <= 0 && overlap(P.x - P.w / 2, P.y, P.w, P.h, o.x - o.r, o.y - o.r, o.r * 2, o.r * 2)) { o.life = 0; hurt(1, o.x); }
  }
  orbs = orbs.filter(o => o.life > 0 && o.y < lv.h * TS + 50);
}

/* ───────────── БОСИ ───────────── */
const BOSS_NAMES = { 1: 'Серце Мороку', 2: 'Вартовий Затемнення', 3: 'Королева Вічної Ночі' };
function makeBoss(d) {
  const b = { kind: d.kind, x: d.x, y: d.y, hp: d.kind === 1 ? 22 : 24, state: 'sleep', t: 0, cycle: 0, active: false, hitT: 0, phase2: false, eyeOpen: 0, look: 0,
    hx: d.x, hy: d.y, telegraph: 0, stun: false, dying: 0, vx: 0, vy: 0, summonCd: 0, shieldHint: false, dir: -1, pause: 0, casting: 0 };
  if (d.kind === 1) { b.ground = (d.ty + 1) * TS; b.y = b.ground - 58; }
  if (d.kind === 3) { b.ground = 12 * TS; }
  b.max = b.hp;
  return b;
}
function bossBox(b) {
  if (b.kind === 1) return [b.x - 55, b.y - 55, 110, 110];
  if (b.kind === 2) return [b.x - 38, b.y - 50, 76, 100];
  return [b.x - 26, b.y - 56, 52, 96];
}
function arenaPx() { return lv.arena ? [lv.arena[0] * TS, lv.arena[1] * TS] : null; }
function activateBoss() {
  boss.active = true; boss.state = 'intro'; boss.t = 0;
  Sound.music('boss'); Sound.play('roar'); cam.shake = 0.6; vibrate(60);
  UI.bossBar(true, BOSS_NAMES[boss.kind], 1);
  toast(BOSS_NAMES[boss.kind]);
}
function bossDamage(amt) {
  if (!boss || boss.dying) return;
  boss.hp -= amt; boss.hitT = 0.1;
  if (Math.random() < 0.15) Sound.play('bossHit');
  if (Math.random() < 0.5) spark(boss.x + rnd(-30, 30), boss.y + rnd(-30, 30));
  if (!boss.phase2 && boss.hp < boss.max / 2) { boss.phase2 = true; Sound.play('roar'); cam.shake = 0.5; toast('Морок лютує!'); }
  UI.bossBar(true, BOSS_NAMES[boss.kind], Math.max(0, boss.hp / boss.max));
  if (boss.hp <= 0) { boss.dying = 2.4; Sound.play('roar'); cam.shake = 1.2; vibrate([80, 40, 120]); orbs = []; enemies.forEach(e => killEnemy(e)); }
}
function updateBoss(dt) {
  const b = boss; if (!b) return;
  b.t += dt; if (b.hitT > 0) b.hitT -= dt; if (b.telegraph > 0) b.telegraph -= dt * 1.4;
  const ar = arenaPx();
  if (!b.active) { if (P.x > ar[0] + 3 * TS && !b.dead) activateBoss(); else return; }
  if (b.dead) return;
  if (b.dying > 0) {
    b.dying -= dt;
    if (Math.random() < dt * 30) burst(b.x + rnd(-50, 50), b.y + rnd(-50, 50), 6, [255, 220, 160], 200, 0.8, 3, 0, true);
    if (b.dying <= 0) bossDefeated();
    return;
  }
  const lp = lanternPos(), fr = flareR(), [bx, by, bw, bh] = bossBox(b), bcx = bx + bw / 2, bcy = by + bh / 2;
  const nearLight = P.flare && dist(lp[0], lp[1], bcx, bcy) < fr + Math.max(bw, bh) * 0.4;
  const wisps = () => enemies.filter(e => e.type === 'wisp' || e.type === 'bat').length;
  b.look = clamp((P.x - b.x) / 120, -1, 1);
  if (b.state === 'intro') { if (b.t > 1.6) { b.state = 'idle'; b.t = 0; } return; }

  if (b.kind === 1) {
    if (nearLight) { if (b.eyeOpen > 0.6) bossDamage(dt * 5.2); else if (Math.random() < dt * 4) { Sound.play('shield'); spark(bcx + rnd(-30, 30), bcy + rnd(-30, 30)); } }
    const seq = b.phase2 ? ['roots', 'orbs', 'open', 'summon', 'roots', 'open'] : ['roots', 'open', 'summon', 'roots', 'open'];
    if (b.state === 'idle') { b.eyeOpen = Math.max(0, b.eyeOpen - dt * 3); if (b.t > (b.phase2 ? 0.8 : 1.3)) { b.state = seq[b.cycle++ % seq.length]; b.t = 0; b.did = false; } }
    else if (b.state === 'roots') {
      if (!b.did) {
        b.did = true; const n = b.phase2 ? 5 : 3;
        for (let i = 0; i < n; i++) rootSpikes.push({ x: clamp(P.x + (i - (n - 1) / 2) * 64 + rnd(-10, 10), ar[0] + 20, ar[1] - 20), y: 12 * TS, t: -i * 0.12, warn: b.phase2 ? 0.7 : 0.9, up: 0.55 });
        Sound.play('roar');
      }
      if (b.t > 1.9) { b.state = 'idle'; b.t = 0; }
    } else if (b.state === 'open') {
      b.eyeOpen = Math.min(1, b.eyeOpen + dt * 4);
      if (b.t > (b.phase2 ? 2.6 : 3.4)) { b.state = 'idle'; b.t = 0; }
    } else if (b.state === 'summon') {
      if (!b.did) { b.did = true; for (let i = 0; i < 2; i++) if (wisps() < 4) { const e = spawnEnemy('w', b.x + rnd(-80, -20), b.y - 60 + rnd(-20, 20)); e.hp = 1; } Sound.play('shoot'); }
      if (b.t > 1) { b.state = 'idle'; b.t = 0; }
    } else if (b.state === 'orbs') {
      if (!b.did) { b.did = true; for (let i = 0; i < 5; i++) { const a = Math.PI + 0.25 + i * 0.22; orbs.push({ x: b.x - 20, y: b.y - 20, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 7, life: 4, grav: 160 }); } Sound.play('shoot'); }
      if (b.t > 1) { b.state = 'idle'; b.t = 0; }
    }
    if (!P.dead && dist(P.x, P.y + P.h / 2, b.x, b.y) < 52) hurt(1, b.x);
  }

  else if (b.kind === 2) {
    if (nearLight && !b.shieldHint) { b.shieldHint = true; toast('Щит! Направ на Вартового промінь дзеркалами ✋'); }
    if (nearLight && Math.random() < dt * 5) { Sound.play('shield'); spark(bcx + rnd(-40, 40), bcy + rnd(-40, 40)); }
    const sp = (b.phase2 ? 115 : 80) * (b.beamHit ? 0.25 : 1);
    if (b.pause > 0) b.pause -= dt;
    else {
      b.x += b.dir * sp * dt;
      if (b.x < ar[0] + 4 * TS) { b.x = ar[0] + 4 * TS; b.dir = 1; b.pause = 0.8; }
      if (b.x > ar[1] - 4 * TS) { b.x = ar[1] - 4 * TS; b.dir = -1; b.pause = 0.8; }
      if (Math.random() < dt * 0.25) b.pause = 1 + Math.random();
    }
    b.y = b.hy + Math.sin(b.t * 1.4) * 10;
    if (b.casting > 0) b.casting -= dt;
    if (b.t > (b.phase2 ? 2.1 : 2.8)) {
      b.t = 0; b.cycle++; b.casting = 0.5;
      if (b.phase2 && b.cycle % 2 === 0) {
        for (let i = 0; i < 6; i++) orbs.push({ x: ar[0] + rnd(2, 28) * TS, y: -10, vx: 0, vy: 60, r: 7, life: 6, grav: 220, warn: 0 });
      } else {
        const n = b.phase2 ? 7 : 5, a0 = Math.atan2(P.y - b.y, P.x - b.x);
        for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.22; orbs.push({ x: b.x, y: b.y + 20, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 7, life: 5 }); }
      }
      Sound.play('shoot');
      if (b.phase2 && b.cycle % 3 === 0 && wisps() < 3) spawnEnemy('b', b.x, b.y + 40);
    }
    b.beamHit = false;
  }

  else if (b.kind === 3) {
    if (nearLight && b.stun) bossDamage(dt * 6.5);
    else if (nearLight && Math.random() < dt * 4) { Sound.play('shield'); spark(bcx + rnd(-20, 20), bcy + rnd(-30, 30)); }
    if (b.state === 'idle' || b.state === 'hover') {
      if (!b.tgt) b.tgt = [rnd(ar[0] + 4 * TS, ar[1] - 4 * TS), rnd(90, 160)];
      b.x = lerp(b.x, b.tgt[0], dt * 1.6); b.y = lerp(b.y, b.tgt[1], dt * 1.6);
      if (b.t > (b.phase2 ? 1.2 : 1.7)) {
        b.t = 0; b.tgt = null; b.cycle++;
        b.state = b.cycle % 3 === 2 ? 'shards' : 'dash';
        if (b.state === 'dash') { b.telegraph = 1; b.aim = [P.x, Math.min(P.y + P.h - 30, b.ground - 50)]; Sound.play('shatter'); }
        if (b.phase2 && wisps() < 3) { spawnEnemy('w', b.x + 40, b.y); spawnEnemy('w', b.x - 40, b.y); }
      }
    } else if (b.state === 'shards') {
      if (!b.did) {
        b.did = true; const n = b.phase2 ? 9 : 6;
        for (let i = 0; i < n; i++) orbs.push({ x: clamp(P.x + (i - (n - 1) / 2) * 44 + rnd(-10, 10), ar[0] + 16, ar[1] - 16), y: 8, vx: 0, vy: 0, r: 6, life: 6, grav: 900, ice: true, warn: 0.6 + i * 0.05 });
        Sound.play('shatter');
      }
      if (b.t > 1.6) { b.state = 'hover'; b.t = 0; b.did = false; }
    } else if (b.state === 'dash') {
      if (b.t > 0.7) {
        if (!b.did) { b.did = true; const a = Math.atan2(b.aim[1] - b.y, b.aim[0] - b.x); b.vx = Math.cos(a) * 560; b.vy = Math.sin(a) * 560; Sound.play('dash'); }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.random() < dt * 40) parts.push(mkPart(b.x, b.y, rnd(-30, 30), rnd(-30, 30), 0.6, 4, [160, 230, 255], 0, true, 0.8));
        if (b.y >= b.ground - 52 || b.t > 1.7 || b.x < ar[0] + TS || b.x > ar[1] - TS) {
          b.y = Math.min(b.y, b.ground - 52); b.state = 'stun'; b.t = 0; b.stun = true; b.did = false; cam.shake = 0.35; Sound.play('land');
          burst(b.x, b.ground - 10, 30, [200, 240, 255], 200, 0.8, 3, 300, true);
        }
      }
      if (!P.dead && b.did && dist(P.x, P.y + P.h / 2, b.x, b.y) < 40) hurt(1, b.x);
    } else if (b.state === 'stun') {
      if (b.t > (b.phase2 ? 2.0 : 2.6)) { b.stun = false; b.state = 'hover'; b.t = 0; }
    }
  }
}
function bossDefeated() {
  const b = boss; b.dead = true;
  lv.lightBoost = 1; cam.shake = 0.8;
  Sound.play('victory'); Sound.music(WORLDS[lv.wi].id);
  UI.bossBar(false);
  for (let i = 0; i < 20; i++) lv.crystals.push({ x: b.x + rnd(-30, 30), y: b.y, taken: false, seed: i, vx: rnd(-160, 160), vy: rnd(-420, -200), drop: true, life: 30 });
  lv.artifact = { x: b.x, y: Math.min(b.y, 11 * TS - 10), taken: false, id: lv.idx, vy: -200 };
  if (lv.portal) lv.portal.active = true;
  burst(b.x, b.y, 80, [255, 230, 170], 340, 1.6, 4, 0, true);
  toast('Світло повертається!');
  rootSpikes = [];
}

/* ───────────── ГРАВЕЦЬ ───────────── */
function lanternPos() {
  if (!P) return [0, 0];
  const yb = P.y + P.h, la = P.lanternAng;
  return [P.x + P.face * (9 - Math.sin(la) * 9.5), yb - 22 + Math.cos(la) * 9.5];
}
function vibrate(p) { if (save.settings.vibro && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }

function hurt(n, fromX) {
  if (P.inv > 0 || P.dead || P.dashT > 0) return;
  P.hp -= n; P.inv = 1.3; P.hurtT = 0.35; levelStats.dmg += n;
  P.vx = (P.x < fromX ? -1 : 1) * 260; P.vy = -380;
  cam.shake = 0.35; Sound.play('hurt'); vibrate(80);
  UI.hearts(true);
  burst(P.x, P.y + P.h / 2, 14, [255, 77, 141], 160, 0.6, 3, 200, true);
  if (P.hp <= 0) die();
}
function die() {
  P.dead = true; P.flare = false; Sound.flareStop(); save.stats.deaths++; persist();
  burst(P.x, P.y + P.h / 2, 50, [255, 210, 122], 220, 1.2, 3, 0, true);
  Sound.play('defeat');
  setTimeout(() => UI.lose(), 1100);
}
function fallDeath() {
  if (P.dead) return;
  P.inv = 0; hurt(1, P.x);
  if (!P.dead) respawn(false);
}
function respawn(full) {
  P.x = P.check.x; P.y = P.check.y - P.h - 1; P.vx = 0; P.vy = 0; P.inv = 1.5; P.dead = false;
  if (full) { P.hp = P.maxHp; UI.hearts(); }
  P.en = P.maxEn;
  for (const s of P.scarf) { s[0] = P.x; s[1] = P.y + 14; }
  orbs = []; rootSpikes = [];
  if (boss && boss.active && !boss.dead) { // бій починається заново
    const d = lv.bossDef; boss = makeBoss(d); UI.bossBar(false); Sound.music(WORLDS[lv.wi].id);
    enemies = enemies.filter(e => e.hp > 1 || e.type !== 'wisp');
  }
  burst(P.x, P.y + P.h / 2, 24, [255, 210, 122], 120, 0.8, 2, -50, true);
}

const input = { x: 0, jump: false, jumpPressed: false, light: false, act: false, actPressed: false, dash: false, dashPressed: false };

function updatePlayer(dt) {
  if (P.dead) return;
  const p = P;
  if (p.inv > 0) p.inv -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  // земля під ногами
  const footTx = Math.floor(p.x / TS), footTy = Math.floor((p.y + p.h + 1) / TS);
  const onIce = p.onGround && (tileAt(footTx, footTy) === 3 || tileAt(Math.floor((p.x - 7) / TS), footTy) === 3 || tileAt(Math.floor((p.x + 7) / TS), footTy) === 3);
  // горизонталь
  const ax = input.x;
  if (Math.abs(ax) > 0.15) p.face = ax > 0 ? 1 : -1;
  if (p.dashT > 0) {
    p.dashT -= dt; p.vx = p.face * 540; p.vy = 0;
    if (Math.random() < dt * 60) parts.push(mkPart(p.x - p.face * 8, p.y + rnd(4, p.h - 4), -p.face * rnd(20, 80), rnd(-20, 20), 0.4, 3, skin().light, 0, true, 0.9));
  } else {
    const target = ax * PH.run;
    let acc = p.onGround ? (onIce ? PH.accIce : PH.accG) : PH.accAir;
    if (p.onGround && Math.abs(ax) < 0.15) acc = onIce ? PH.decIce : PH.decG;
    if (p.inv > 1.0) acc *= 0.3;
    if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
    if (onIce && Math.abs(ax) > 0.15 && Math.sign(ax) !== Math.sign(p.vx) && Math.random() < dt * 20) parts.push(mkPart(p.x, p.y + p.h, -p.vx * 0.2, -30, 0.4, 2, [220, 240, 255], 300, false, 0.8));
    // гравітація
    p.vy = Math.min(p.vy + PH.grav * dt, PH.maxFall);
  }
  // стрибок
  if (input.jumpPressed) { p.jumpBuf = PH.buffer; input.jumpPressed = false; }
  if (p.jumpBuf > 0) p.jumpBuf -= dt;
  if (p.onGround) { p.coyote = PH.coyote; p.jumps = 0; } else if (p.coyote > 0) p.coyote -= dt;
  if (p.jumpBuf > 0) {
    if (p.coyote > 0) { p.vy = -PH.jump; p.coyote = 0; p.jumpBuf = 0; p.jumps = 1; p.squash = 1.25; Sound.play('jump'); dust(p.x, p.y + p.h, 6); }
    else if (save.abilities.double && p.jumps < 2 && p.dashT <= 0) { p.vy = -PH.dbl; p.jumpBuf = 0; p.jumps = 2; p.squash = 1.2; Sound.play('jump'); burst(p.x, p.y + p.h, 12, skin().light, 120, 0.5, 2, 100, true); }
  }
  if (!input.jump && p.vy < -260 && p.jumps < 2) p.vy *= Math.pow(0.0005, dt); // змінна висота стрибка
  // ривок
  if (input.dashPressed) {
    input.dashPressed = false;
    if (save.abilities.dash && p.dashCd <= 0 && p.en >= 15) { p.dashT = 0.17; p.dashCd = 0.75; p.en -= 15; p.regenDelay = 0.4; Sound.play('dash'); vibrate(20); }
  }
  // переміщення X
  p.x += p.vx * dt;
  collideX(p);
  // переміщення Y
  const prevB = p.y + p.h, wasG = p.onGround;
  p.y += p.vy * dt;
  p.onGround = false;
  collideY(p, prevB);
  if (p.onGround && !wasG) {
    if (p.vyBefore > 300) { p.squash = 0.72; Sound.play('land'); dust(p.x, p.y + p.h, 8); }
  }
  p.vyBefore = p.vy;
  if (!p.onGround) p.vyBefore = Math.max(p.vyBefore, p.vy);
  // небезпеки
  hazards(p);
  // межі арени
  const ar = boss && boss.active && !boss.dead ? arenaPx() : null;
  if (ar) { if (p.x < ar[0] + 12) { p.x = ar[0] + 12; p.vx = Math.max(0, p.vx); } if (p.x > ar[1] - 12) { p.x = ar[1] - 12; p.vx = Math.min(0, p.vx); } }
  if (p.x < 10) p.x = 10; if (p.x > lv.w * TS - 10) p.x = lv.w * TS - 10;
  if (p.y > lv.h * TS + 40) { fallDeath(); return; }
  // анімація
  p.squash = lerp(p.squash, 1, dt * 10);
  if (p.onGround && Math.abs(p.vx) > 20) {
    p.runPhase += dt * Math.abs(p.vx) * 0.055;
    p.stepT -= dt * Math.abs(p.vx) / PH.run;
    if (p.stepT <= 0) { p.stepT = 0.28; Sound.play('step', lv.wi); if (Math.random() < 0.5) dust(p.x, p.y + p.h, 2); }
  }
  // ліхтар-маятник
  const accel = -(p.vx - (p.lastVx || 0)) / Math.max(dt, 0.001);
  p.lastVx = p.vx;
  p.lanternV += (-p.lanternAng * 60 + accel * 0.0009 * p.face - p.lanternV * 6) * dt;
  p.lanternAng = clamp(p.lanternAng + p.lanternV * dt, -0.9, 0.9);
  // шарф
  const sc = p.scarf; sc[0][0] = p.x - p.face * 2; sc[0][1] = p.y + 13 + (1 - p.squash) * 10;
  for (let i = 1; i < sc.length; i++) {
    const a = sc[i - 1], s = sc[i];
    s[0] += (-p.vx * 0.004 - p.face * 0.6 + Math.sin(time * 5 + i) * 0.25); s[1] += 0.35 + Math.sin(time * 4 + i * .7) * 0.2;
    const dx = s[0] - a[0], dy = s[1] - a[1], d = Math.hypot(dx, dy) || 1, L = 4;
    s[0] = a[0] + dx / d * L; s[1] = a[1] + dy / d * L;
  }
  // ліхтар: енергія та спалах
  const wantFlare = input.light && p.en > 0.5;
  if (wantFlare && !p.flare) { Sound.flareStart(); }
  if (!wantFlare && p.flare) { Sound.flareStop(); if (save.abilities.nova && p.flareHeld > 0.8 && p.en >= 10) nova(); p.flareHeld = 0; }
  p.flare = wantFlare;
  if (p.flare) { p.en = Math.max(0, p.en - 26 * dt); p.regenDelay = 0.6; p.flareHeld += dt; if (p.en <= 0.5) { p.flare = false; Sound.flareStop(); toast('Ліхтар виснажився…', 1.2); } }
  else { if (p.regenDelay > 0) p.regenDelay -= dt; else p.en = Math.min(p.maxEn, p.en + 15 * dt); }
  // взаємодія
  if (input.actPressed) { input.actPressed = false; interact(); }
}

function nova() {
  P.en = Math.max(0, P.en - 10);
  const lp = lanternPos(), R = flareR() * 1.5;
  ringFx.push({ x: lp[0], y: lp[1], r: 10, max: R, t: 0 });
  Sound.play('barrier'); cam.shake = 0.25;
  for (const e of enemies) { const [bx, by, bw, bh] = enemyBox(e); if (dist(bx + bw / 2, by + bh / 2, lp[0], lp[1]) < R) damageEnemy(e, 3); }
  for (const o of orbs) if (dist(o.x, o.y, lp[0], lp[1]) < R) o.life = 0;
  if (boss && boss.active && !boss.dead && (boss.kind === 1 ? boss.eyeOpen > 0.6 : boss.kind === 3 ? boss.stun : false)) { const [bx, by, bw, bh] = bossBox(boss); if (dist(bx + bw / 2, by + bh / 2, lp[0], lp[1]) < R + 40) bossDamage(2.5); }
}
let ringFx = [];

function collideX(p) {
  const L = p.x - p.w / 2, R = p.x + p.w / 2, ty0 = Math.floor((p.y + 2) / TS), ty1 = Math.floor((p.y + p.h - 2) / TS);
  if (p.vx > 0) { const tx = Math.floor(R / TS); for (let ty = ty0; ty <= ty1; ty++) if (solidAt(tx, ty)) { p.x = tx * TS - p.w / 2 - 0.01; p.vx = 0; break; } }
  else if (p.vx < 0) { const tx = Math.floor(L / TS); for (let ty = ty0; ty <= ty1; ty++) if (solidAt(tx, ty)) { p.x = (tx + 1) * TS + p.w / 2 + 0.01; p.vx = 0; break; } }
}
function collideY(p, prevB) {
  const tx0 = Math.floor((p.x - p.w / 2 + 1) / TS), tx1 = Math.floor((p.x + p.w / 2 - 1) / TS);
  if (p.vy >= 0) {
    const B = p.y + p.h, ty = Math.floor(B / TS);
    for (let tx = tx0; tx <= tx1; tx++) {
      const c = tileAt(tx, ty), sol = solidAt(tx, ty), one = c === 2 && prevB <= ty * TS + 1;
      if (sol || one) {
        p.y = ty * TS - p.h; p.vy = 0; p.onGround = true; p.ground = c;
        if (c === 10) { // гриб-батут
          p.vy = -PH.bounce; p.onGround = false; p.jumps = 1; p.coyote = 0; p.squash = 1.35; Sound.play('bounce'); vibrate(25);
          const m = lv.mush.find(m => m.tx === tx && m.ty === ty); if (m) m.sq = 1;
          burst(tx * TS + 16, ty * TS, 14, [125, 200, 255], 140, 0.6, 3, 150, true);
        }
        if (c === 9) { const i = ty * lv.w + tx; if (lv.crum[i] < 0) { lv.crum[i] = 0; Sound.play('crumble'); } }
        break;
      }
    }
  } else {
    const ty = Math.floor(p.y / TS);
    for (let tx = tx0; tx <= tx1; tx++) if (solidAt(tx, ty)) { p.y = (ty + 1) * TS; p.vy = 0; break; }
  }
}
function hazards(p) {
  const tx0 = Math.floor((p.x - p.w / 2) / TS), tx1 = Math.floor((p.x + p.w / 2) / TS), ty0 = Math.floor(p.y / TS), ty1 = Math.floor((p.y + p.h - 1) / TS);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const c = tileAt(tx, ty);
    if (c === 4 && p.y + p.h > ty * TS + TS * 0.45) { hurt(1, p.x - p.face); if (!p.dead) { p.vy = -520; } return; }
    if (c === 5 && p.y + p.h > ty * TS + 12) { Sound.play('splash'); burst(p.x, ty * TS + 6, 20, [80, 90, 200], 160, 0.8, 3, 400, false); fallDeath(); return; }
    if (c === 6) { // таємний прохід
      const g = lv.fgroup[ty * lv.w + tx], ls = lvlSave(lv.idx);
      if (!lv['f' + g]) {
        lv['f' + g] = true;
        if (!ls.secrets.includes(g)) { ls.secrets.push(g); save.stats.secrets++; levelStats.secrets++; toast('Таємний прохід!'); Sound.play('secret'); persist(); checkAchievements(); }
      }
    }
  }
}

function interact() {
  const t = nearestInteract();
  if (!t) return;
  if (t.kind === 'mirror') {
    const m = t.o;
    if (m.z) m.state = m.state === 2 ? 0 : 2; else m.state ^= 1;
    Sound.play('mirror'); vibrate(10);
    burst(m.tx * TS + 16, m.ty * TS + 16, 10, [200, 220, 255], 80, 0.5, 2, 0, true);
  } else if (t.kind === 'chest') {
    const c = t.o; c.open = true; Sound.play('chest'); vibrate(30);
    const ls = lvlSave(lv.idx);
    for (let i = 0; i < 10; i++) lv.crystals.push({ x: c.x, y: c.y - 16, taken: false, seed: i, vx: rnd(-140, 140), vy: rnd(-380, -220), drop: true, life: 30 });
    if (!ls.chests.includes(c.id)) { ls.chests.push(c.id); save.stats.chests++; }
    levelStats.chests++; persist(); checkAchievements();
    toast('Прихований скарб!');
  }
}
function nearestInteract() {
  if (!P || P.dead) return null;
  const px = P.x, py = P.y + P.h / 2; let best = null, bd = 88;
  for (const m of lv.mirrors) if (!m.fixed) { const d = dist(px, py, m.tx * TS + 16, m.ty * TS + 16); if (d < bd) { bd = d; best = { kind: 'mirror', o: m, x: m.tx * TS + 16, y: m.ty * TS - 6 }; } }
  for (const c of lv.chests) if (!c.open) { const d = dist(px, py, c.x, c.y - 12); if (d < bd) { bd = d; best = { kind: 'chest', o: c, x: c.x, y: c.y - 34 }; } }
  return best;
}

/* ───────────── ПРЕДМЕТИ ───────────── */
function updateItems(dt) {
  const px = P.x, py = P.y + P.h / 2, mag = save.abilities.magnet;
  for (const c of lv.crystals) {
    if (c.taken) continue;
    if (c.drop) {
      c.life -= dt; if (c.life <= 0) { c.taken = true; continue; }
      c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.99;
      if (solidAt(Math.floor(c.x / TS), Math.floor((c.y + 10) / TS)) && c.vy > 0) { c.y = Math.floor((c.y + 10) / TS) * TS - 10; c.vy *= -0.35; c.vx *= 0.7; }
      if (solidAt(Math.floor(c.x / TS), Math.floor(c.y / TS))) c.vx *= -1;
    }
    const d = dist(px, py, c.x, c.y);
    if (mag && d < 140 && !P.dead) { c.x = lerp(c.x, px, dt * 7); c.y = lerp(c.y, py, dt * 7); c.drop = c.drop && d > 30; }
    if (d < 22 && !P.dead) {
      c.taken = true; levelStats.crystals++; save.wallet++; save.totalCrystals++;
      P.combo = P.comboT > 0 ? P.combo + 1 : 0; P.comboT = 0.6;
      Sound.play('crystal', P.combo);
      burst(c.x, c.y, 8, [125, 249, 255], 90, 0.5, 2, 0, true);
      UI.crystals();
    }
  }
  if (P.comboT > 0) P.comboT -= dt;
  for (const e of lv.energies) {
    if (e.taken) continue;
    if (e.drop) { e.life -= dt; if (e.life <= 0) { e.taken = true; continue; } e.vy = Math.min(e.vy + 600 * dt, 200); e.y += e.vy * dt; if (solidAt(Math.floor(e.x / TS), Math.floor((e.y + 8) / TS))) { e.y = Math.floor((e.y + 8) / TS) * TS - 8; e.vy = 0; } }
    if (dist(px, py, e.x, e.y) < 24) { e.taken = true; P.en = Math.min(P.maxEn, P.en + 40); Sound.play('heart'); burst(e.x, e.y, 10, [255, 210, 122], 90, 0.5, 2, 0, true); }
  }
  for (const h of lv.hearts) if (!h.taken && dist(px, py, h.x, h.y) < 24) { h.taken = true; P.hp = Math.min(P.maxHp, P.hp + 1); UI.hearts(); Sound.play('heart'); }
  const A = lv.artifact;
  if (A && !A.taken) {
    if (A.vy !== undefined) { A.vy += 600 * dt; A.y += A.vy * dt; const ty = Math.floor((A.y + 14) / TS); if (solidAt(Math.floor(A.x / TS), ty)) { A.y = ty * TS - 14; A.vy = 0; } }
    if (dist(px, py, A.x, A.y) < 26) {
      A.taken = true; levelStats.art = true;
      if (!save.artifacts.includes(A.id)) save.artifacts.push(A.id);
      Sound.play('artifact'); vibrate([30, 30, 60]);
      burst(A.x, A.y, 50, [255, 210, 122], 220, 1.2, 3, 0, true);
      toast('Артефакт: «' + ARTIFACTS[A.id].name + '»', 3);
      persist(); checkAchievements();
    }
  }
  for (const k of lv.checkpoints) {
    k.t += dt;
    if (!k.on && Math.abs(px - k.x) < 24 && Math.abs(P.y + P.h - k.y) < 50) {
      lv.checkpoints.forEach(o => o.on = false);
      k.on = true; k.t = 0; P.check = { x: k.x, y: k.y }; P.en = P.maxEn;
      if (P.hp < P.maxHp) { P.hp = Math.min(P.maxHp, P.hp + 1); UI.hearts(); }
      Sound.play('checkpoint'); toast('Контрольна точка'); burst(k.x, k.y - 40, 24, [255, 210, 122], 120, 0.8, 2, -40, true);
    }
  }
  // таблички
  let sn = null;
  for (const s of lv.signs) if (Math.abs(px - s.x) < 48 && Math.abs(P.y + P.h - s.y) < 60) sn = s;
  if (sn !== P.signNear) { P.signNear = sn; UI.sign(sn ? sn.text : null); }
  // портал
  const pt = lv.portal;
  if (pt) {
    pt.t += dt;
    if (pt.active && !P.dead && Math.abs(px - pt.x) < 22 && Math.abs(P.y + P.h - pt.y) < 50) levelComplete();
  }
  // бурульки
  for (const ic of lv.icicles) {
    ic.t += dt;
    if (ic.state === 'hang') { ic.grow = Math.min(1, ic.grow + dt * 0.6); if (ic.grow >= 1 && Math.abs(px - ic.x) < 30 && P.y > ic.y) { ic.state = 'shake'; ic.t = 0; } }
    else if (ic.state === 'shake') { if (ic.t > 0.4) { ic.state = 'fall'; ic.vy = 0; } }
    else if (ic.state === 'fall') {
      ic.vy += 1500 * dt; ic.y += ic.vy * dt;
      if (!P.dead && overlap(P.x - P.w / 2, P.y, P.w, P.h, ic.x - 6, ic.y, 12, 26)) { hurt(1, ic.x); shatter(ic); }
      else if (solidAt(Math.floor(ic.x / TS), Math.floor((ic.y + 26) / TS))) shatter(ic);
    } else if (ic.state === 'gone' && ic.t > 3.5) { ic.state = 'hang'; ic.y = ic.hy; ic.grow = 0; }
  }
  // корені боса
  for (const r of rootSpikes) {
    r.t += dt;
    if (r.t > r.warn && r.t < r.warn + r.up && !P.dead && Math.abs(P.x - r.x) < 16 && P.y + P.h > r.y - 70) hurt(1, r.x);
    if (r.t > r.warn && !r.snd) { r.snd = true; burst(r.x, r.y, 8, [60, 20, 90], 120, 0.5, 3, 300); }
  }
  rootSpikes = rootSpikes.filter(r => r.t < r.warn + r.up + 0.3);
}
function shatter(ic) { ic.state = 'gone'; ic.t = 0; Sound.play('shatter'); burst(ic.x, ic.y + 20, 14, [200, 240, 255], 140, 0.6, 2, 500, true); }

/* ───────────── ТАЙЛИ, ЩО ЗМІНЮЮТЬСЯ ───────────── */
function updateTiles(dt) {
  const lp = lanternPos(), fr = flareR();
  const tx0 = Math.max(0, Math.floor((cam.x - 64) / TS)), tx1 = Math.min(lv.w - 1, Math.ceil((cam.x + VW + 64) / TS));
  let barrierHit = false;
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = 0; ty < lv.h; ty++) {
    const i = ty * lv.w + tx, c = lv.tiles[i];
    if (c === 7 && lv.bar[i] > 0 && P.flare) {
      const d = dist(lp[0], lp[1], tx * TS + 16, ty * TS + 16);
      if (d < fr * 0.85) {
        lv.bar[i] -= dt * 0.85;
        if (Math.random() < dt * 25) parts.push(mkPart(tx * TS + rnd(0, 32), ty * TS + rnd(0, 32), rnd(-30, 30), rnd(-60, -10), 0.8, 3, [150, 90, 255], -20, true, 0.9));
        if (lv.bar[i] <= 0) { barrierHit = true; burst(tx * TS + 16, ty * TS + 16, 12, [185, 140, 255], 140, 0.7, 3, 0, true); }
      }
    }
    if (c === 9 && lv.crum[i] >= 0) {
      const before = lv.crum[i]; lv.crum[i] += dt;
      if (before < 0.55 && lv.crum[i] >= 0.55) burst(tx * TS + 16, ty * TS + 6, 10, [90, 75, 130], 60, 0.9, 4, 600);
      if (lv.crum[i] > 3.8 && !overlap(P.x - P.w / 2, P.y, P.w, P.h, tx * TS, ty * TS, TS, TS)) lv.crum[i] = -1;
    }
    if (c === 8 && lv.gateOpen[i] && lv.gateAnim[i] < 1) lv.gateAnim[i] = Math.min(1, lv.gateAnim[i] + dt * 0.9);
    if (c === 6) {
      const inside = Math.abs(P.x - (tx * TS + 16)) < 80 && Math.abs(P.y + P.h / 2 - (ty * TS + 16)) < 70 && lv['f' + lv.fgroup[i]];
      lv.fAlpha[i] = lerp(lv.fAlpha[i], inside ? 0.25 : 1, dt * 4);
    }
  }
  if (barrierHit) Sound.play('barrier');
  for (const m of lv.mush) m.sq = Math.max(0, m.sq - dt * 3);
}

/* ───────────── ПРОМЕНІ ───────────── */
function traceBeams(dt) {
  beams = [];
  lv.receivers.forEach(r => r.lit = false);
  if (boss) boss.beamHit = false;
  const mir = {}; for (const m of lv.mirrors) mir[m.ty * lv.w + m.tx] = m;
  const rec = {}; lv.receivers.forEach((r, k) => rec[r.ty * lv.w + r.tx] = k);
  for (const em of lv.emitters) {
    let tx = em.tx, ty = em.ty, dx = em.dx, dy = em.dy, sx = tx * TS + 16, sy = ty * TS + 16;
    for (let step = 0; step < 90; step++) {
      tx += dx; ty += dy;
      const cx = tx * TS + 16, cy = ty * TS + 16, i = ty * lv.w + tx;
      if (ty < -3) { beams.push([sx, sy, cx, cy]); break; }
      // бос-вартовий
      if (boss && !boss.dead && boss.active && boss.kind === 2) {
        const [bx, by, bw, bh] = bossBox(boss);
        if (cx > bx && cx < bx + bw && cy > by && cy < by + bh) { beams.push([sx, sy, cx, cy]); boss.beamHit = true; bossDamage(dt * 6.5); if (Math.random() < dt * 30) spark(cx, cy); break; }
      }
      if (ty >= 0 && rec[i] !== undefined) { beams.push([sx, sy, cx, cy]); lv.receivers[rec[i]].lit = true; break; }
      if (ty >= 0 && mir[i]) {
        const m = mir[i];
        if (m.state === 0) { const ndx = -dy, ndy = -dx; dx = ndx; dy = ndy; beams.push([sx, sy, cx, cy]); sx = cx; sy = cy; }
        else if (m.state === 1) { const ndx = dy, ndy = dx; dx = ndx; dy = ndy; beams.push([sx, sy, cx, cy]); sx = cx; sy = cy; }
        continue;
      }
      if (beamBlocked(tx, ty)) { beams.push([sx, sy, cx - dx * 16, cy - dy * 16]); break; }
      // промінь пече ворогів
      for (const e of enemies) { const [bx, by, bw, bh] = enemyBox(e); if (cx > bx - 8 && cx < bx + bw + 8 && cy > by - 8 && cy < by + bh + 8) damageEnemy(e, dt * 4); }
    }
  }
  lv.receivers.forEach((r, k) => {
    r.glow = lerp(r.glow, r.lit ? 1 : 0, dt * 5);
    if (r.lit && !r.latched) {
      r.latched = true; Sound.play('receiver'); setTimeout(() => Sound.play('gate'), 250);
      let any = false;
      for (let i = 0; i < lv.w * lv.h; i++) if (lv.tiles[i] === 8 && lv.gateGroup[i] === k) { lv.gateOpen[i] = 1; any = true; }
      if (any) { toast('Ворота відчинено!'); cam.shake = 0.3; vibrate(40); }
    }
  });
}

/* ───────────── ЧАСТИНКИ ───────────── */
function mkPart(x, y, vx, vy, life, size, col, grav = 0, add = false, alpha = 1) { return { x, y, vx, vy, life, max: life, size, col, grav, add, alpha }; }
function burst(x, y, n, col, sp, life, size, grav = 0, add = false) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * sp; parts.push(mkPart(x, y, Math.cos(a) * s, Math.sin(a) * s, life * rnd(0.5, 1), size * rnd(0.6, 1.3), col, grav, add)); }
  if (parts.length > 700) parts.splice(0, parts.length - 700);
}
function spark(x, y) { parts.push(mkPart(x, y, rnd(-60, 60), rnd(-80, -10), 0.5, 2, [255, 230, 170], 0, true)); }
function dust(x, y, n) { for (let i = 0; i < n; i++) parts.push(mkPart(x + rnd(-6, 6), y - 2, rnd(-50, 50), rnd(-40, -5), 0.5, rnd(2, 4), lv.wi === 2 ? [220, 235, 255] : [120, 110, 160], 80, false, 0.6)); }
function updateParts(dt) {
  for (const p of parts) { p.life -= dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= (1 - dt * 1.5); }
  parts = parts.filter(p => p.life > 0);
  for (const r of ringFx) { r.t += dt; r.r = lerp(r.r, r.max, dt * 6); }
  ringFx = ringFx.filter(r => r.t < 0.6);
}

// фонові світлячки / сніг / пил
let ambient = [], weather = [];
function updateAmbient(dt) {
  const wi = lv ? lv.wi : 0;
  while (ambient.length < (wi === 1 ? 26 : 20)) ambient.push({ x: cam.x + Math.random() * VW, y: cam.y + Math.random() * VH, vx: rnd(-10, 10), vy: rnd(-10, 10), ph: Math.random() * 6, life: rnd(4, 9) });
  for (const a of ambient) {
    a.life -= dt; a.ph += dt;
    a.vx += Math.sin(a.ph * 1.3) * 12 * dt; a.vy += Math.cos(a.ph * 0.9) * 12 * dt;
    if (wi === 1) a.vy -= 4 * dt;
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.x < cam.x - 60 || a.x > cam.x + VW + 60 || a.y < cam.y - 60 || a.y > cam.y + VH + 60) a.life = 0;
  }
  ambient = ambient.filter(a => a.life > 0);
  const want = wi === 0 ? (lv && lv.idx === 2 ? 160 : 70) : wi === 2 ? 120 : 0;
  while (weather.length < want) weather.push({ x: Math.random(), y: Math.random(), z: rnd(0.4, 1.2), s: Math.random() * 6 });
  if (weather.length > want) weather.length = want;
  for (const w of weather) {
    if (wi === 0) { w.y += dt * 1.6 * w.z; w.x -= dt * 0.15 * w.z; }
    else { w.y += dt * 0.08 * w.z; w.x += Math.sin(time * 0.8 + w.s) * dt * 0.02 - dt * 0.02; }
    if (w.y > 1.05) { w.y = -0.05; w.x = Math.random() * 1.2; }
    if (w.x < -0.05) w.x += 1.1;
  }
}

/* ───────────── КАМЕРА ───────────── */
function camTargetY() {
  const maxY = 14 * TS - VH;
  if (maxY < 0) return (lv.h * TS - VH) / 2 + (VH - lv.h * TS) * 0.15;
  return clamp(P.y + P.h / 2 - VH * 0.55, Math.min(0, maxY), maxY);
}
function updateCamera(dt) {
  let tx = P.x - VW / 2 + P.face * VW * 0.08;
  let minX = 0, maxX = Math.max(0, lv.w * TS - VW);
  if (boss && boss.active && !boss.dead) { const ar = arenaPx(); minX = ar[0]; maxX = Math.max(ar[0], ar[1] - VW); if (ar[1] - ar[0] < VW) { minX = maxX = (ar[0] + ar[1]) / 2 - VW / 2; } }
  tx = clamp(tx, minX, maxX);
  cam.x = lerp(cam.x, tx, Math.min(1, dt * 5));
  cam.y = lerp(cam.y, camTargetY(), Math.min(1, dt * 4));
  if (cam.shake > 0) cam.shake -= dt;
}

/* ───────────── ГОЛОВНИЙ UPDATE ───────────── */
function update(dt) {
  time += dt; levelTime += dt;
  updatePlayer(dt);
  updateTiles(dt);
  traceBeams(dt);
  updateEnemies(dt);
  updateBoss(dt);
  updateOrbs(dt);
  updateItems(dt);
  updateParts(dt);
  updateAmbient(dt);
  updateCamera(dt);
  UI.tick();
}

/* ───────────── РЕНДЕР СВІТУ ───────────── */
function skin() { return SKINS.find(s => s.id === save.skin) || SKINS[0]; }

function renderWorld(dt) {
  const wi = lv.wi, Pl = PAL[wi], bg = getBg(wi);
  if (!lv.chunks) { lv.decoLights = []; const r = Art.buildChunks(lv, wi, KT); lv.chunks = r.chunks; lv.CWt = r.CW; }
  if (!lv.fTile) { lv.fTile = makeCanvas(TS * KT, TS * KT); const g = lv.fTile.getContext('2d'); g.scale(KT, KT); g.translate(-TS * 5, -TS * 5); Art._tile(g, { raw: () => '#' }, 5, 5, '#', wi, Pl); }
  let sx = 0, sy = 0;
  if (cam.shake > 0) { sx = rnd(-1, 1) * cam.shake * 10; sy = rnd(-1, 1) * cam.shake * 10; }
  const cx = Math.round((cam.x + sx) * S) / S, cy = Math.round((cam.y + sy) * S) / S;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  Art.drawSky(ctx, bg, wi, cv.width, cv.height, cx, cy, time, S);
  Art.drawLayers(ctx, bg, cx, cy, S, cv.width, cv.height);
  ctx.setTransform(S, 0, 0, S, -cx * S, -cy * S);
  // далекий туман
  drawFog(cx, cy, 0.5, Pl);
  // статичні тайли
  const chW = lv.CWt * TS;
  const c0 = Math.max(0, Math.floor(cx / chW)), c1 = Math.min(lv.chunks.length - 1, Math.floor((cx + VW) / chW));
  for (let c = c0; c <= c1; c++) ctx.drawImage(lv.chunks[c], c * chW, 0, chW, lv.h * TS);
  drawDynamicTiles(cx, cy, wi);
  drawObjects(wi);
  for (const e of enemies) Art.drawEnemy(ctx, e, time, wi);
  if (boss && !boss.dead && (boss.active || boss.kind !== 2 || true)) drawBossAll(wi);
  if (!P.dead) Art.drawHero(ctx, P, time, skin());
  for (const o of orbs) {
    if (o.warn > 0) { ctx.fillStyle = `rgba(160,230,255,${0.3 + Math.sin(time * 30) * 0.2})`; ctx.fillRect(o.x - 1.5, o.y, 3, 12 * TS); continue; }
    Art.drawOrb(ctx, o, time);
  }
  // частинки (звичайні)
  for (const p of parts) if (!p.add) { ctx.globalAlpha = Math.max(0, p.life / p.max) * p.alpha; ctx.fillStyle = `rgb(${p.col[0]},${p.col[1]},${p.col[2]})`; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  ctx.globalAlpha = 1;
  // погода
  drawWeather(wi);
  // ── світло ──
  const lights = collectLights(wi);
  drawDarkness(lights, cx, cy, Pl);
  // кольорові ореоли та промені (адитивно)
  ctx.setTransform(S, 0, 0, S, -cx * S, -cy * S);
  ctx.globalCompositeOperation = 'lighter';
  for (const L of lights) if (L.c && L.glow) {
    const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * L.glow);
    g.addColorStop(0, rgba(L.c, 0.32 * (L.ga || 1))); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.fillRect(L.x - L.r * L.glow, L.y - L.r * L.glow, L.r * L.glow * 2, L.r * L.glow * 2);
  }
  drawBeams();
  for (const p of parts) if (p.add) { const a = Math.max(0, p.life / p.max) * p.alpha; ctx.fillStyle = `rgba(${p.col[0]},${p.col[1]},${p.col[2]},${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, 6.283); ctx.fill(); }
  for (const a of ambient) {
    const al = Math.min(1, a.life) * (0.5 + 0.5 * Math.sin(a.ph * 3));
    const col = wi === 0 ? [190, 255, 160] : wi === 1 ? [255, 190, 110] : [180, 230, 255];
    ctx.fillStyle = rgba(col, al * 0.9); ctx.beginPath(); ctx.arc(a.x, a.y, 1.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = rgba(col, al * 0.15); ctx.beginPath(); ctx.arc(a.x, a.y, 7, 0, 6.283); ctx.fill();
  }
  for (const r of ringFx) { ctx.strokeStyle = rgba(skin().light, 0.6 * (1 - r.t / 0.6)); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  // підказка взаємодії
  const it = !P.dead && nearestInteract();
  UI.actReady(!!it);
  if (it) {
    const b = Math.sin(time * 5) * 2;
    ctx.fillStyle = 'rgba(10,8,30,.75)'; ctx.beginPath(); ctx.arc(it.x, it.y - 14 + b, 11, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#e8fbff'; ctx.font = '800 12px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(UI.touch ? '✋' : 'E', it.x, it.y - 13 + b);
  }
  drawFog(cx, cy, 1, Pl);
  // віньєтка
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!vignette) { vignette = ctx.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.35, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75); vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,8,.55)'); }
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, cv.width, cv.height);
  if (P.hurtT > 0) { P.hurtT -= dt; ctx.fillStyle = `rgba(255,40,100,${Math.max(0, P.hurtT)})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (P.en < P.maxEn * 0.15 && !P.dead) { ctx.fillStyle = `rgba(0,0,10,${0.15 + Math.sin(time * 4) * 0.05})`; ctx.fillRect(0, 0, cv.width, cv.height); }
}

function drawFog(cx, cy, layer, Pl) {
  const f = Pl.fog;
  for (let i = 0; i < 4; i++) {
    const w = 420, x = ((i * 397 + time * (8 + i * 3) * layer - cx * (layer < 1 ? 0.2 : 0)) % (VW + w * 2)) + cx - w, y = cy + VH * (layer < 1 ? 0.55 : 0.75) + Math.sin(time * 0.3 + i) * 20;
    const g = ctx.createRadialGradient(x, y, 0, x, y, w * 0.6);
    g.addColorStop(0, rgba(f, layer < 1 ? 0.07 : 0.05)); g.addColorStop(1, rgba(f, 0));
    ctx.fillStyle = g; ctx.fillRect(x - w * 0.6, y - w * 0.6, w * 1.2, w * 1.2);
  }
}
function drawWeather(wi) {
  if (!weather.length) return;
  if (wi === 0) {
    ctx.strokeStyle = 'rgba(170,190,255,.35)'; ctx.lineWidth = 1; ctx.beginPath();
    for (const w of weather) { const x = cam.x + w.x * VW, y = cam.y + w.y * VH; ctx.moveTo(x, y); ctx.lineTo(x - 3 * w.z, y + 12 * w.z); }
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(235,245,255,.8)';
    for (const w of weather) { const x = cam.x + w.x * VW, y = cam.y + w.y * VH; ctx.beginPath(); ctx.arc(x, y, 1.2 * w.z, 0, 6.283); ctx.fill(); }
  }
}

function drawDynamicTiles(cx, cy, wi) {
  const tx0 = Math.max(0, Math.floor(cx / TS) - 1), tx1 = Math.min(lv.w - 1, Math.ceil((cx + VW) / TS) + 1);
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = 0; ty < lv.h; ty++) {
    const i = ty * lv.w + tx, c = lv.tiles[i], x = tx * TS, y = ty * TS;
    if (!c || c === 1 || c === 2 || c === 3) continue;
    switch (c) {
      case 4: drawSpikes(x, y, wi); break;
      case 5: drawWater(x, y, tileAt(tx, ty - 1) !== 5); break;
      case 6: ctx.globalAlpha = lv.fAlpha[i]; ctx.drawImage(lv.fTile, x, y, TS, TS); ctx.globalAlpha = 1; break;
      case 7: if (lv.bar[i] > 0) drawBarrier(x, y, lv.bar[i], tx, ty); break;
      case 8: drawGate(x, y, lv.gateAnim[i], wi, tileAt(tx, ty - 1) !== 8, tileAt(tx, ty + 1) !== 8); break;
      case 9: drawCrumble(x, y, lv.crum[i], wi); break;
      case 10: { const m = lv.mush.find(m => m.tx === tx && m.ty === ty); drawMushroom(x, y, m ? m.sq : 0, wi); break; }
    }
  }
}
function drawSpikes(x, y, wi) {
  const cols = [['#2a1440', '#ff3d8b'], ['#4a4560', '#d8d0f0'], ['#4f8fc8', '#eafaff']][wi];
  for (let k = 0; k < 4; k++) {
    const bx = x + k * 8, h = 14 + (k % 2) * 4;
    const g = ctx.createLinearGradient(0, y + TS - h, 0, y + TS); g.addColorStop(0, cols[1]); g.addColorStop(0.35, cols[0]); g.addColorStop(1, cols[0]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx, y + TS); ctx.lineTo(bx + 4, y + TS - h); ctx.lineTo(bx + 8, y + TS); ctx.fill();
  }
}
function drawWater(x, y, top) {
  const g = ctx.createLinearGradient(0, y, 0, y + TS); g.addColorStop(0, 'rgba(40,40,120,.9)'); g.addColorStop(1, 'rgba(8,6,30,.98)');
  ctx.fillStyle = g; ctx.fillRect(x, y + (top ? 8 : 0), TS, TS - (top ? 8 : 0));
  if (top) {
    ctx.strokeStyle = 'rgba(140,160,255,.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let k = 0; k <= 8; k++) { const xx = x + k * 4, yy = y + 8 + Math.sin(time * 3 + xx * 0.15) * 1.5; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
    ctx.stroke();
  }
}
function drawBarrier(x, y, hp, tx, ty) {
  ctx.save(); ctx.globalAlpha = 0.35 + hp * 0.65;
  const g = ctx.createRadialGradient(x + 16, y + 16, 2, x + 16, y + 16, 24);
  g.addColorStop(0, '#2a0d4a'); g.addColorStop(0.7, '#120526'); g.addColorStop(1, 'rgba(18,5,38,.2)');
  ctx.fillStyle = g; ctx.fillRect(x - 2, y, TS + 4, TS);
  ctx.strokeStyle = `rgba(185,120,255,${0.4 + Math.sin(time * 3 + ty) * 0.2})`; ctx.lineWidth = 1.5; ctx.beginPath();
  const ph = time * 1.5 + tx * 2 + ty;
  ctx.moveTo(x + 16 + Math.sin(ph) * 8, y); ctx.bezierCurveTo(x + 4, y + 10 + Math.sin(ph * 1.3) * 4, x + 28, y + 20, x + 16 + Math.sin(ph + 2) * 8, y + TS);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,61,139,.7)'; ctx.beginPath(); ctx.arc(x + 16 + Math.sin(ph * 2) * 6, y + 16 + Math.cos(ph) * 6, 1.5, 0, 6.283); ctx.fill();
  ctx.restore();
}
function drawGate(x, y, a, wi, top, bottom) {
  if (a >= 1) return;
  ctx.save(); ctx.globalAlpha = 1 - a; const off = a * 12;
  if (wi === 0) {
    ctx.strokeStyle = '#1d1030'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + 8, y - off); ctx.bezierCurveTo(x + 22, y + 10, x + 4, y + 22, x + 16, y + TS - off); ctx.stroke();
    ctx.strokeStyle = '#2d1a48'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 24, y - off); ctx.bezierCurveTo(x + 10, y + 12, x + 28, y + 20, x + 20, y + TS - off); ctx.stroke();
    ctx.fillStyle = '#5a2a7a'; for (let k = 0; k < 3; k++) { const yy = y + 6 + k * 10; ctx.beginPath(); ctx.moveTo(x + 14, yy); ctx.lineTo(x + 6, yy - 3); ctx.lineTo(x + 14, yy + 3); ctx.fill(); }
  } else if (wi === 1) {
    ctx.fillStyle = '#1b1430'; ctx.fillRect(x + 2, y - off, TS - 4, TS);
    ctx.fillStyle = '#3c3060'; for (let k = 0; k < 3; k++) ctx.fillRect(x + 5 + k * 9, y - off, 5, TS);
    ctx.fillStyle = 'rgba(226,194,122,.7)'; ctx.fillRect(x + 4, y + 12 - off, TS - 8, 3);
    if (bottom) { ctx.fillStyle = '#e2c27a'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + 5 + k * 9, y + TS - off); ctx.lineTo(x + 7.5 + k * 9, y + TS + 4 - off); ctx.lineTo(x + 10 + k * 9, y + TS - off); ctx.fill(); } }
  } else {
    const g = ctx.createLinearGradient(x, 0, x + TS, 0); g.addColorStop(0, 'rgba(160,220,255,.55)'); g.addColorStop(.5, 'rgba(230,248,255,.85)'); g.addColorStop(1, 'rgba(110,170,230,.55)');
    ctx.fillStyle = g; ctx.fillRect(x + 3, y - off, TS - 6, TS);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x + 8, y + 4 - off); ctx.lineTo(x + 14, y + 26 - off); ctx.stroke();
  }
  if (top) { // руна на вершині
    ctx.fillStyle = '#7df9ff'; ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(x + 16, y + 6 - off, 3, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
}
function drawCrumble(x, y, st, wi) {
  if (st >= 0.55) {
    if (st > 3.3) { ctx.globalAlpha = (st - 3.3) * 2; } else return;
  }
  const sh = st >= 0 && st < 0.55 ? rnd(-1.5, 1.5) * (st / 0.55 + 0.3) : 0;
  ctx.save(); ctx.translate(sh, 0);
  const g = ctx.createLinearGradient(0, y, 0, y + TS); g.addColorStop(0, wi === 1 ? '#5a4a80' : '#3a3560'); g.addColorStop(1, '#1d1734');
  ctx.fillStyle = g; Art._rrect(ctx, x + 1, y + 1, TS - 2, TS - 6, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(10,6,20,.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x + 8, y + 2); ctx.lineTo(x + 13, y + 12); ctx.lineTo(x + 10, y + 22); ctx.moveTo(x + 13, y + 12); ctx.lineTo(x + 24, y + 16); ctx.stroke();
  ctx.fillStyle = 'rgba(226,194,122,.45)'; ctx.fillRect(x + 3, y + 3, TS - 6, 2);
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawMushroom(x, y, sq, wi) {
  const s = 1 - sq * 0.35;
  ctx.fillStyle = '#c8c0e8'; ctx.fillRect(x + 12, y + 14, 8, 18);
  ctx.save(); ctx.translate(x + 16, y + 16); ctx.scale(1 + sq * 0.3, s);
  const g = ctx.createRadialGradient(0, -4, 2, 0, 0, 18); g.addColorStop(0, '#b6a0ff'); g.addColorStop(1, '#4b2ca0');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, Math.PI, 0); ctx.quadraticCurveTo(0, 4, -17, 0); ctx.fill();
  ctx.fillStyle = '#7df9ff'; [[-8, -5], [2, -9], [9, -3], [-2, -2]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 2, 0, 6.283); ctx.fill(); });
  ctx.restore();
}

function drawObjects(wi) {
  const t = time;
  // таблички
  for (const s of lv.signs) {
    ctx.fillStyle = '#3a2418'; ctx.fillRect(s.x - 2, s.y - 26, 4, 26);
    ctx.fillStyle = '#6a4428'; Art._rrect(ctx, s.x - 13, s.y - 34, 26, 16, 3); ctx.fill();
    ctx.strokeStyle = '#2a1810'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffd27a'; ctx.font = '800 11px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', s.x, s.y - 26);
  }
  // контрольні точки
  for (const k of lv.checkpoints) {
    ctx.fillStyle = '#20183a'; ctx.fillRect(k.x - 2, k.y - 40, 4, 40); ctx.fillRect(k.x - 7, k.y - 3, 14, 3);
    ctx.strokeStyle = '#20183a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k.x, k.y - 38); ctx.quadraticCurveTo(k.x + 10, k.y - 44, k.x + 12, k.y - 36); ctx.stroke();
    ctx.fillStyle = k.on ? '#ffd27a' : '#3d3560'; ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = k.on ? 14 : 0;
    Art._rrect(ctx, k.x + 8, k.y - 36, 8, 10, 2); ctx.fill(); ctx.shadowBlur = 0;
    if (k.on) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(k.x + 12, k.y - 31 + Math.sin(t * 9) * 0.5, 1.5, 2.5, 0, 0, 6.283); ctx.fill(); }
  }
  // скрині
  for (const c of lv.chests) {
    ctx.save(); ctx.translate(c.x, c.y);
    ctx.fillStyle = '#4a2a18'; Art._rrect(ctx, -13, -16, 26, 16, 3); ctx.fill();
    ctx.fillStyle = '#c99a3a'; ctx.fillRect(-13, -9, 26, 2); ctx.fillRect(-2, -12, 4, 6);
    ctx.save(); ctx.translate(-13, -16); ctx.rotate(c.open ? -0.9 : 0);
    ctx.fillStyle = '#5a341c'; Art._rrect(ctx, 0, -8, 26, 9, 4); ctx.fill(); ctx.fillStyle = '#c99a3a'; ctx.fillRect(0, -2, 26, 2);
    ctx.restore();
    if (!c.open) { ctx.fillStyle = `rgba(255,210,122,${0.3 + Math.sin(t * 3) * 0.2})`; ctx.fillRect(-1, -11, 2, 2); }
    ctx.restore();
  }
  // джерела променя
  for (const e of lv.emitters) {
    const x = e.tx * TS + 16, y = e.ty * TS + 16;
    ctx.save(); ctx.translate(x, y + Math.sin(t * 2) * 1.5);
    ctx.strokeStyle = 'rgba(226,194,122,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.283); ctx.stroke();
    ctx.rotate(Math.atan2(e.dy, e.dx));
    const g = ctx.createLinearGradient(-8, 0, 10, 0); g.addColorStop(0, '#fff6d0'); g.addColorStop(1, '#ffb347');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-3, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // дзеркала
  for (const m of lv.mirrors) {
    const x = m.tx * TS + 16, y = m.ty * TS + 16, target = m.state === 0 ? -Math.PI / 4 : m.state === 1 ? Math.PI / 4 : 0;
    m.ang = lerp(m.ang, target, 0.25);
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = m.fixed ? 'rgba(120,110,150,.7)' : 'rgba(226,194,122,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.283); ctx.stroke();
    if (!m.fixed) { ctx.fillStyle = 'rgba(226,194,122,.85)'; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + t * 0.4; ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 1.8, 0, 6.283); ctx.fill(); } }
    ctx.rotate(m.ang);
    const g = ctx.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#9fd8ff'); g.addColorStop(1, '#3a4f9a');
    ctx.fillStyle = '#2a2142'; ctx.fillRect(-15, -3.5, 30, 7);
    ctx.fillStyle = g; ctx.fillRect(-13, -2.5, 26, 4);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(-13 + ((t * 20) % 30), -2.5, 3, 4);
    ctx.restore();
    if (m.z) { ctx.fillStyle = m.state === 2 ? 'rgba(160,160,200,.7)' : '#ffd27a'; ctx.font = '800 9px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(m.state === 2 ? '—' : '↑', x, y + 26); }
  }
  // приймачі
  for (const r of lv.receivers) {
    const x = r.tx * TS + 16, y = r.ty * TS + 16, gl = r.glow, on = r.latched;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = on ? '#7df9ff' : 'rgba(150,150,200,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.283); ctx.stroke();
    ctx.save(); ctx.rotate(t * (on ? 1.5 : 0.3));
    for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, 17); ctx.stroke(); }
    ctx.restore();
    const g = ctx.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, on ? '#ffffff' : '#7a86b0'); g.addColorStop(1, on ? '#3ac8ff' : '#2a2f5a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 0); ctx.lineTo(0, 9); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
    if (gl > 0.05) { ctx.fillStyle = `rgba(255,255,255,${gl})`; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  // бурульки
  for (const ic of lv.icicles) {
    if (ic.state === 'gone') continue;
    const sh = ic.state === 'shake' ? rnd(-1.5, 1.5) : 0, L = 24 * ic.grow;
    ctx.fillStyle = '#d8f3ff'; ctx.beginPath(); ctx.moveTo(ic.x - 6 + sh, ic.y); ctx.lineTo(ic.x + sh, ic.y + L + 2); ctx.lineTo(ic.x + 6 + sh, ic.y); ctx.fill();
    ctx.fillStyle = 'rgba(120,190,240,.6)'; ctx.beginPath(); ctx.moveTo(ic.x + sh, ic.y); ctx.lineTo(ic.x + sh + 1, ic.y + L); ctx.lineTo(ic.x + 6 + sh, ic.y); ctx.fill();
  }
  // корені боса
  for (const r of rootSpikes) {
    if (r.t < 0) continue;
    if (r.t < r.warn) { const a = 0.3 + Math.sin(r.t * 30) * 0.2; ctx.fillStyle = `rgba(255,61,139,${a})`; ctx.fillRect(r.x - 14, r.y - 3, 28, 3); ctx.fillStyle = `rgba(80,20,110,${a})`; ctx.fillRect(r.x - 10, r.y - 6, 20, 3); continue; }
    const k = r.t - r.warn, h = k < 0.1 ? k / 0.1 * 72 : k > r.up ? Math.max(0, 72 - (k - r.up) * 300) : 72;
    ctx.fillStyle = '#16092a'; ctx.beginPath(); ctx.moveTo(r.x - 13, r.y); ctx.quadraticCurveTo(r.x - 4, r.y - h * 0.5, r.x + 2, r.y - h); ctx.quadraticCurveTo(r.x + 4, r.y - h * 0.4, r.x + 13, r.y); ctx.fill();
    ctx.strokeStyle = 'rgba(185,120,255,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(r.x - 3, r.y); ctx.quadraticCurveTo(r.x, r.y - h * 0.5, r.x + 2, r.y - h); ctx.stroke();
  }
  // портал
  const pt = lv.portal;
  if (pt) {
    const x = pt.x, y = pt.y - 30;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#1a1430'; ctx.fillRect(-20, 26, 40, 4);
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.rotate(t * (k % 2 ? -1 : 1) * (pt.active ? 1.2 + k * 0.4 : 0.15));
      ctx.strokeStyle = pt.active ? (k === 1 ? 'rgba(125,249,255,.85)' : 'rgba(255,210,122,.85)') : 'rgba(120,110,160,.5)';
      ctx.lineWidth = 3 - k * 0.6; ctx.beginPath(); ctx.ellipse(0, 0, 16 + k * 4, 26 + k * 3, 0, k * 0.5, k * 0.5 + 4.6); ctx.stroke();
      ctx.restore();
    }
    if (pt.active) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 22); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.4, 'rgba(255,220,150,.5)'); g.addColorStop(1, 'rgba(125,249,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 15, 24, 0, 0, 6.283); ctx.fill(); }
    ctx.restore();
    if (pt.active && Math.random() < 0.3) parts.push(mkPart(x + rnd(-14, 14), y + rnd(-20, 20), 0, rnd(-30, -10), 0.8, 2, [255, 230, 170], 0, true));
  }
  // кристали та предмети
  for (const c of lv.crystals) if (!c.taken) { if (c.life !== undefined && c.life < 3 && Math.floor(t * 8) % 2) continue; Art.crystal(ctx, c.x, c.y, t, 1, c.seed); }
  for (const e of lv.energies) if (!e.taken) {
    const b = Math.sin(t * 4 + e.x) * 2, g = ctx.createRadialGradient(e.x, e.y + b, 0, e.x, e.y + b, 9);
    g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffd27a'); g.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y + b, 9, 0, 6.283); ctx.fill();
  }
  for (const h of lv.hearts) if (!h.taken) { ctx.save(); ctx.translate(h.x, h.y + Math.sin(t * 3) * 2); ctx.scale(0.8, 0.8); heartPath(ctx); ctx.fillStyle = '#ff4d8d'; ctx.fill(); ctx.restore(); }
  const A = lv.artifact;
  if (A && !A.taken) Art.artifactIcon(ctx, A.id, A.x, A.y + Math.sin(t * 2) * 3, 1, t);
}
function heartPath(g) { g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-14, -2, -8, -12, 0, -5); g.bezierCurveTo(8, -12, 14, -2, 0, 8); g.closePath(); }

function drawBossAll(wi) {
  const b = boss;
  if (b.dying > 0) { ctx.save(); ctx.globalAlpha = Math.max(0, b.dying / 2.4); Art.drawBoss(ctx, b, time, wi); ctx.restore(); return; }
  Art.drawBoss(ctx, b, time, wi);
}

function drawBeams() {
  if (!beams.length) return;
  ctx.lineCap = 'round';
  const w = [[12, 'rgba(255,200,120,.12)'], [6, 'rgba(255,220,150,.35)'], [2.2, 'rgba(255,250,235,.95)']];
  for (const [lw, col] of w) {
    ctx.strokeStyle = col; ctx.lineWidth = lw + Math.sin(time * 20) * 0.4; ctx.beginPath();
    for (const s of beams) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
    ctx.stroke();
  }
  if (Math.random() < 0.5) { const s = beams[Math.floor(Math.random() * beams.length)], k = Math.random(); parts.push(mkPart(lerp(s[0], s[2], k), lerp(s[1], s[3], k), rnd(-20, 20), rnd(-20, 20), 0.5, 1.5, [255, 240, 200], 0, true)); }
}

function collectLights(wi) {
  const L = [], sk = skin(), lp = lanternPos(), t = time;
  if (!P.dead) {
    const r0 = lightRadius() * (1 + Math.sin(t * 7) * 0.02 + Math.sin(t * 13) * 0.015);
    P.lightR = lerp(P.lightR || r0, P.flare ? flareR() : r0 * (P.en < 1 ? 0.7 : 1), 0.15);
    L.push({ x: lp[0], y: lp[1], r: P.lightR, c: sk.light, glow: P.flare ? 0.9 : 0.6, ga: P.flare ? 1.6 : 1 });
  }
  for (const k of lv.checkpoints) if (k.on) L.push({ x: k.x + 12, y: k.y - 31, r: 110, c: [255, 210, 122], glow: 0.5 });
  for (const c of lv.crystals) if (!c.taken) L.push({ x: c.x, y: c.y, r: 34, c: [125, 249, 255], glow: 0.7, ga: 0.6 });
  for (const e of lv.energies) if (!e.taken) L.push({ x: e.x, y: e.y, r: 34, c: [255, 210, 122], glow: 0.8 });
  for (const e of lv.emitters) L.push({ x: e.tx * TS + 16, y: e.ty * TS + 16, r: 80, c: [255, 210, 140], glow: 0.6 });
  for (const r of lv.receivers) L.push({ x: r.tx * TS + 16, y: r.ty * TS + 16, r: 30 + r.glow * 60 + (r.latched ? 30 : 0), c: [125, 249, 255], glow: 0.6 });
  for (const m of lv.mirrors) if (!m.fixed) L.push({ x: m.tx * TS + 16, y: m.ty * TS + 16, r: 30, c: [226, 194, 122], glow: 0.5, ga: 0.4 });
  if (lv.portal) L.push({ x: lv.portal.x, y: lv.portal.y - 30, r: lv.portal.active ? 120 : 40, c: lv.portal.active ? [255, 230, 170] : [140, 130, 200], glow: 0.7 });
  if (lv.artifact && !lv.artifact.taken) L.push({ x: lv.artifact.x, y: lv.artifact.y, r: 80, c: [255, 210, 122], glow: 0.8 });
  for (const h of lv.hearts) if (!h.taken) L.push({ x: h.x, y: h.y, r: 34, c: [255, 77, 141], glow: 0.7 });
  for (const s of lv.signs) L.push({ x: s.x, y: s.y - 26, r: 26, c: [255, 210, 122], glow: 0.4, ga: 0.5 });
  for (const d of (lv.decoLights || [])) if (d[0] > cam.x - 40 && d[0] < cam.x + VW + 40) L.push({ x: d[0], y: d[1], r: d[2] + Math.sin(t * 2 + d[0]) * 3, c: d[3], glow: 0.8, ga: 0.5 });
  for (const a of ambient) if (wi !== 1) L.push({ x: a.x, y: a.y, r: 16, c: null });
  for (const e of enemies) if (e.type === 'shooter' && e.charge > 0.1) L.push({ x: e.x, y: e.y + 18, r: 30 * e.charge, c: PAL[wi].enemyEye === '#9ef7ff' ? [158, 247, 255] : [255, 61, 139], glow: 1 });
  if (boss && !boss.dead) {
    if (boss.kind === 1) L.push({ x: boss.x, y: boss.y, r: 150, c: [150, 60, 210], glow: 0.6, ga: 0.6 });
    if (boss.kind === 1 && boss.eyeOpen > 0.1) L.push({ x: boss.x, y: boss.y - 8, r: 70 * boss.eyeOpen, c: [255, 61, 139], glow: 1 });
    if (boss.kind === 2) L.push({ x: boss.x, y: boss.y, r: 100, c: [255, 170, 80], glow: 0.7 });
    if (boss.kind === 3) L.push({ x: boss.x, y: boss.y - 10, r: boss.stun ? 130 : 90, c: [158, 247, 255], glow: 0.8 });
  }
  for (const r of rootSpikes) if (r.t > 0 && r.t < r.warn) L.push({ x: r.x, y: r.y, r: 30, c: [255, 61, 139], glow: 1 });
  for (const p of parts) if (p.add && p.size > 2.5 && p.life / p.max > 0.4) L.push({ x: p.x, y: p.y, r: p.size * 4, c: null });
  for (const r of ringFx) L.push({ x: r.x, y: r.y, r: r.r, c: null });
  return L;
}

function drawDarkness(lights, cx, cy, Pl) {
  const k = lc.width / cv.width;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  const boost = lv.lightBoost ? 0.6 : 1;
  lctx.fillStyle = `rgba(${Pl.dark[0]},${Pl.dark[1]},${Pl.dark[2]},${Pl.darkA * boost})`;
  lctx.clearRect(0, 0, lc.width, lc.height);
  lctx.fillRect(0, 0, lc.width, lc.height);
  lctx.setTransform(S * k, 0, 0, S * k, -cx * S * k, -cy * S * k);
  lctx.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    if (L.x < cx - L.r || L.x > cx + VW + L.r || L.y < cy - L.r || L.y > cy + VH + L.r) continue;
    const g = lctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g; lctx.beginPath(); lctx.arc(L.x, L.y, L.r, 0, 6.283); lctx.fill();
  }
  if (beams.length) {
    lctx.lineCap = 'round';
    for (const [lw, a] of [[70, 0.25], [34, 0.5], [12, 0.9]]) {
      lctx.strokeStyle = `rgba(0,0,0,${a})`; lctx.lineWidth = lw; lctx.beginPath();
      for (const s of beams) { lctx.moveTo(s[0], s[1]); lctx.lineTo(s[2], s[3]); }
      lctx.stroke();
    }
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lc, 0, 0, cv.width, cv.height);
}

/* ───────────── ЗАВЕРШЕННЯ РІВНЯ ───────────── */
function levelComplete() {
  if (UI.mode !== 'play') return;
  UI.mode = 'win';
  P.flare = false; Sound.flareStop();
  const ls = lvlSave(lv.idx), first = !ls.done;
  ls.done = true; ls.best = Math.max(ls.best, levelStats.crystals);
  if (levelStats.art) ls.art = true;
  const reward = first ? 25 + lv.idx * 5 : 10;
  save.wallet += reward; save.totalCrystals += reward;
  if (levelStats.dmg === 0) save.stats.flawless++;
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, lv.idx + 1));
  save.lastLevel = Math.min(LEVELS.length - 1, lv.idx + 1);
  persist();
  Sound.play('victory'); vibrate([40, 40, 80]);
  checkAchievements();
  UI.win({ reward, first });
}
