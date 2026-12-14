/* ТІНЬ: Останнє світло — інтерфейс, керування, меню, магазин, досягнення, головний цикл. */
'use strict';

/* ───────────── ДОСЯГНЕННЯ ───────────── */
const ACH = [
  { id: 'first', name: 'Перше світло', desc: 'Пройди перший рівень.', prog: s => [s.levels[0] && s.levels[0].done ? 1 : 0, 1] },
  { id: 'boss1', name: 'Рятівник лісу', desc: 'Переможи Серце Мороку.', prog: s => [s.levels[3] && s.levels[3].done ? 1 : 0, 1] },
  { id: 'boss2', name: 'Володар дзеркал', desc: 'Переможи Вартового Затемнення.', prog: s => [s.levels[6] && s.levels[6].done ? 1 : 0, 1] },
  { id: 'boss3', name: 'Останнє світло', desc: 'Переможи Королеву Вічної Ночі. Нагорода — скін «Жар-птах».', prog: s => [s.levels[9] && s.levels[9].done ? 1 : 0, 1] },
  { id: 'rich', name: 'Збирач кристалів', desc: 'Збери 300 кристалів загалом.', prog: s => [s.totalCrystals, 300] },
  { id: 'chests', name: 'Скарбошукач', desc: 'Відкрий 5 прихованих скринь.', prog: s => [s.stats.chests, 5] },
  { id: 'hunter', name: 'Мисливець на тіні', desc: 'Розвій 50 істот темряви.', prog: s => [s.stats.kills, 50] },
  { id: 'secrets', name: 'Таємні стежки', desc: 'Знайди 5 таємних проходів.', prog: s => [s.stats.secrets, 5] },
  { id: 'collector', name: 'Хранитель реліквій', desc: 'Збери всі 10 артефактів.', prog: s => [s.artifacts.length, 10] },
  { id: 'flawless', name: 'Без жодної подряпини', desc: 'Пройди рівень, не отримавши шкоди.', prog: s => [Math.min(1, s.stats.flawless), 1] },
  { id: 'master', name: 'Майстер світла', desc: 'Прокачай дальність світла до максимуму.', prog: s => [s.upgrades.light, 5] },
  { id: 'style', name: 'Новий образ', desc: 'Отримай новий скін.', prog: s => [s.skins.length > 1 ? 1 : 0, 1] },
];
function checkAchievements() {
  for (const a of ACH) {
    if (save.achievements.includes(a.id)) continue;
    const [v, m] = a.prog(save);
    if (v >= m) {
      save.achievements.push(a.id); save.wallet += 30; save.totalCrystals += 30;
      if (a.id === 'boss3' && !save.skins.includes('ember')) save.skins.push('ember');
      setTimeout(() => { toast('🏆 ' + a.name + ' · +30', 3); Sound.play('achievement'); }, 600);
    }
  }
  persist();
}

/* ───────────── МАГАЗИН ───────────── */
const UPGRADES = [
  { key: 'light', name: 'Дальність світла', desc: 'Ліхтар світить далі, спалах ширший.', max: 5, price: [40, 80, 130, 190, 260], icon: 'sun' },
  { key: 'energy', name: 'Запас енергії', desc: '+25 енергії ліхтаря за рівень.', max: 5, price: [40, 80, 130, 190, 260], icon: 'bar' },
  { key: 'health', name: 'Серце мандрівника', desc: '+1 серце здоров’я.', max: 3, price: [100, 200, 320], icon: 'heart' },
];
const ABILITIES = [
  { key: 'double', name: 'Подвійний стрибок', desc: 'Стрибни ще раз у повітрі.', price: 140, icon: 'double' },
  { key: 'dash', name: 'Світловий ривок', desc: 'Кнопка ривка: стрімкий кидок крізь ворогів (15 енергії).', price: 200, icon: 'dash' },
  { key: 'magnet', name: 'Магніт кристалів', desc: 'Кристали самі летять до тебе.', price: 90, icon: 'magnet' },
  { key: 'nova', name: 'Сяйлива хвиля', desc: 'Утримай ✦ понад секунду й відпусти — хвиля світла б’є всіх довкола.', price: 240, icon: 'nova' },
];

function drawIcon(c, kind, extra) {
  const g = c.getContext('2d'), s = c.width / 56; g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, 56, 56);
  g.translate(28, 28); g.lineCap = 'round'; g.lineJoin = 'round';
  const glow = (col, b = 10) => { g.shadowColor = col; g.shadowBlur = b; };
  switch (kind) {
    case 'sun': glow('#ffd27a'); g.strokeStyle = '#ffd27a'; g.lineWidth = 2.5; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); g.stroke(); } g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(0, 0, 8, 0, 6.3); g.fill(); break;
    case 'bar': glow('#ffb347'); g.fillStyle = '#3a2a1a'; g.fillRect(-6, -16, 12, 4); g.fillStyle = '#ffd27a'; Art._rrect(g, -9, -12, 18, 24, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 3, 6, 0, 0, 6.3); g.fill(); break;
    case 'heart': glow('#ff4d8d'); g.scale(1.6, 1.6); heartPath(g); g.fillStyle = '#ff4d8d'; g.fill(); break;
    case 'double': glow('#7df9ff'); g.strokeStyle = '#7df9ff'; g.lineWidth = 3; for (const y of [2, -10]) { g.beginPath(); g.moveTo(-9, y + 8); g.lineTo(0, y); g.lineTo(9, y + 8); g.stroke(); } break;
    case 'dash': glow('#ffd27a'); g.strokeStyle = '#ffd27a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 0); g.lineTo(10, 0); g.moveTo(3, -8); g.lineTo(11, 0); g.lineTo(3, 8); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(-16, -6); g.lineTo(-6, -6); g.moveTo(-16, 6); g.lineTo(-6, 6); g.stroke(); break;
    case 'magnet': glow('#7df9ff'); g.strokeStyle = '#c84a6a'; g.lineWidth = 6; g.beginPath(); g.arc(0, -2, 10, Math.PI, 0); g.stroke(); g.strokeStyle = '#e8e8f0'; g.beginPath(); g.moveTo(-10, -2); g.lineTo(-10, 8); g.moveTo(10, -2); g.lineTo(10, 8); g.stroke(); Art.crystal(g, 0, 12, 0, 0.6); break;
    case 'nova': glow('#ffd27a', 14); for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,210,122,${1 - i * 0.3})`; g.lineWidth = 2.5 - i * 0.5; g.beginPath(); g.arc(0, 0, 6 + i * 7, 0, 6.3); g.stroke(); } break;
    case 'skin': { g.shadowBlur = 0; g.translate(0, 18); g.scale(0.95, 0.95);
      const fake = { x: 0, y: -36, h: 36, face: 1, squash: 1, onGround: true, inv: 0, scarf: [], runPhase: 0, vx: 0, lanternAng: 0.1, flare: false };
      for (let i = 0; i < 6; i++) fake.scarf.push([-2 - i * 3.5, -23 + i * 1.2]);
      const lgt = extra.light, gr = g.createRadialGradient(10, -14, 0, 10, -14, 26); gr.addColorStop(0, `rgba(${lgt[0]},${lgt[1]},${lgt[2]},.55)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-28, -46, 56, 56);
      Art.drawHero(g, fake, 1, extra); break; }
  }
}

/* ───────────── UI ───────────── */
const UI = {
  mode: 'loading', touch: false, prevScreen: 'menu', settingsFrom: 'menu', _hp: -1, _en: -1, _cr: -1, toastT: 0,
  screen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'scr-' + id));
    this.cur = id;
  },
  hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); this.cur = null; },
  showHUD(on) { $('hud').hidden = !on; $('touch').hidden = !(on && this.touch); if (on && window.stickHome) requestAnimationFrame(stickHome); if (!on) this.sign(null); },
  hearts(pop) {
    const box = $('hud-hearts'); let h = '';
    for (let i = 0; i < P.maxHp; i++) h += `<div class="heart ${i < P.hp ? '' : 'empty'} ${pop && i === P.hp ? 'pop' : ''}"><svg viewBox="-16 -14 32 26"><path d="M0 8C-14-2-8-12 0-5 8-12 14-2 0 8Z" fill="${i < P.hp ? '#ff4d8d' : '#3a2a50'}" stroke="#fff" stroke-opacity=".35"/></svg></div>`;
    box.innerHTML = h; this._hp = P.hp;
  },
  crystals() { $('hud-crystals').textContent = save.wallet; },
  tick() {
    if (!P) return;
    const e = Math.round(P.en / P.maxEn * 100);
    if (e !== this._en) { this._en = e; const f = $('hud-energy'); f.style.width = e + '%'; f.classList.toggle('low', e < 20); }
    if (P.hp !== this._hp) this.hearts();
    const dash = $('t-dash'); if (save.abilities.dash) { dash.hidden = false; dash.classList.toggle('cool', P.dashCd > 0 || P.en < 15); }
  },
  actReady(on) { if (on !== this._act) { this._act = on; $('t-act').classList.toggle('ready', on); } },
  sign(text) { const s = $('signbox'); if (text) { s.textContent = text; s.hidden = false; } else s.hidden = true; },
  bossBar(on, name, f) { $('boss-bar').hidden = !on; $('hud-level').hidden = on; if (on) { $('boss-name').textContent = name; $('boss-fill').style.width = (f * 100) + '%'; } },
  wallet() { document.querySelectorAll('.wallet-val').forEach(e => e.textContent = save.wallet); $('menu-wallet').textContent = save.wallet; },

  /* ─── ВСТУП ─── */
  intro() {
    this.mode = 'intro'; this.screen('intro'); this.introT = 0;
    const lines = ['Колись світ сяяв тисячею вогнів…', 'Та прийшов Морок — і поглинув сонце, зорі й сни.', 'Останнє світло вціліло в маленькому ліхтарі…', '…і в серці мандрівника, який не боїться темряви.', 'Поверни світло світові.'];
    const box = $('intro-text'); box.innerHTML = '';
    this.introLines = lines; this.introShown = -1;
    Sound.music('menu');
  },
  introUpdate(dt) {
    this.introT += dt;
    const idx = Math.min(this.introLines.length - 1, Math.floor(this.introT / 3.4));
    if (idx !== this.introShown) {
      this.introShown = idx;
      const box = $('intro-text'); box.innerHTML = `<span>${this.introLines[idx]}</span>`;
      requestAnimationFrame(() => requestAnimationFrame(() => { const s = box.querySelector('span'); if (s) s.classList.add('on'); }));
      if (idx === 2) Sound.play('checkpoint');
    }
    if (this.introT > this.introLines.length * 3.4 + 1.2) this.endIntro();
  },
  endIntro() { save.introSeen = true; persist(); this.menu(); },

  /* ─── МЕНЮ ─── */
  menu() {
    this.mode = 'menu'; this.screen('menu'); this.showHUD(false); this.wallet();
    $('btn-continue').textContent = Object.keys(save.levels).length ? `Продовжити · рівень ${save.lastLevel + 1}` : 'Почати пригоду';
    Sound.music('menu'); lv = null;
  },
  worlds() {
    this.screen('worlds'); this.wallet();
    const box = $('worlds'); box.innerHTML = '';
    WORLDS.forEach((W, wi) => {
      const unlocked = W.levels[0] <= save.unlocked;
      const el = document.createElement('div'); el.className = 'world' + (unlocked ? '' : ' locked');
      const art = document.createElement('div'); art.className = 'art';
      art.style.backgroundImage = `url(${this.worldThumb(wi)})`;
      el.appendChild(art);
      el.insertAdjacentHTML('beforeend', `<h3>${W.name}</h3><p class="wsub">${W.sub}</p>`);
      const lvls = document.createElement('div'); lvls.className = 'levels';
      W.levels.forEach((li, n) => {
        const L = LEVELS[li], ls = save.levels[li], open = li <= save.unlocked;
        const b = document.createElement('button');
        b.className = 'lvl' + (ls && ls.done ? ' done' : '') + (L.boss ? ' boss' : '') + (open ? '' : ' locked');
        b.innerHTML = `${li + 1}<small>${L.boss ? 'БОС' : (ls && ls.best ? ls.best + '◆' : '')}</small>${ls && ls.art ? '<i class="art-dot"></i>' : ''}`;
        b.title = L.name; b.setAttribute('aria-label', `Рівень ${li + 1}: ${L.name}`);
        b.disabled = !open;
        b.onclick = () => { Sound.play('click'); this.startLevel(li); };
        lvls.appendChild(b);
      });
      el.appendChild(lvls);
      if (!unlocked) el.insertAdjacentHTML('beforeend', `<div class="lock">🔒 Пройди попередній світ, щоб відкрити</div>`);
      box.appendChild(el);
    });
  },
  _thumbs: {},
  worldThumb(wi) {
    if (this._thumbs[wi]) return this._thumbs[wi];
    const c = makeCanvas(360, 160), g = c.getContext('2d'), bg = getBg(wi, true);
    const sc = 160 / 512;
    Art.drawSky(g, bg, wi, 360, 160, 0, 0, 3, sc * 1.6);
    for (const L of bg.layers) for (let x = 0; x < 360; x += L.w * sc * 1.6) g.drawImage(L.c, x - 40 * L.factor, -60 * sc, L.w * sc * 1.6, L.h * sc * 1.6);
    const gr = g.createRadialGradient(180, 120, 0, 180, 120, 120); gr.addColorStop(0, 'rgba(255,210,122,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 360, 160);
    return (this._thumbs[wi] = c.toDataURL('image/png'));
  },

  /* ─── МАГАЗИН ─── */
  shop(tab) {
    this.screen('shop'); this.wallet(); this.shopTab = tab || this.shopTab || 'up';
    document.querySelectorAll('#shop-tabs .tab').forEach(t => t.classList.toggle('on', t.dataset.tab === this.shopTab));
    const box = $('shop-list'); box.innerHTML = '';
    const add = (icon, extra, name, desc, pips, max, btnText, enabled, onBuy, owned) => {
      const it = document.createElement('div'); it.className = 'item';
      const c = makeCanvas(112, 112); drawIcon(c, icon, extra); it.appendChild(c);
      const inf = document.createElement('div'); inf.className = 'info';
      inf.innerHTML = `<h4>${name}</h4><p>${desc}</p>` + (max ? `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < pips ? 'on' : ''}"></i>`).join('')}</div>` : '');
      const b = document.createElement('button'); b.className = 'btn small' + (owned ? '' : ' primary'); b.innerHTML = btnText; b.disabled = !enabled;
      b.onclick = onBuy; inf.appendChild(b); it.appendChild(inf); box.appendChild(it);
    };
    const priceHtml = p => `<span class="price"><i class="ico-crystal"></i>${p}</span>`;
    const buy = (p, fn) => () => { if (save.wallet < p) { Sound.play('deny'); toast('Не вистачає кристалів'); return; } save.wallet -= p; fn(); Sound.play('buy'); persist(); checkAchievements(); this.shop(); };
    if (this.shopTab === 'up') {
      UPGRADES.forEach(u => {
        const l = save.upgrades[u.key], maxed = l >= u.max, p = u.price[l];
        add(u.icon, null, u.name, u.desc, l, u.max, maxed ? 'Максимум' : priceHtml(p), !maxed && save.wallet >= p, buy(p, () => save.upgrades[u.key]++), maxed);
      });
    } else if (this.shopTab === 'ab') {
      ABILITIES.forEach(a => {
        const own = save.abilities[a.key];
        add(a.icon, null, a.name, a.desc, 0, 0, own ? 'Відкрито' : priceHtml(a.price), !own && save.wallet >= a.price, buy(a.price, () => save.abilities[a.key] = true), own);
      });
    } else {
      SKINS.forEach(s => {
        const own = save.skins.includes(s.id), on = save.skin === s.id;
        let txt, en, fn;
        if (own) { txt = on ? 'Обрано' : 'Обрати'; en = !on; fn = () => { save.skin = s.id; persist(); Sound.play('click'); this.shop(); }; }
        else if (s.price < 0) { txt = 'Нагорода за перемогу'; en = false; fn = null; }
        else { txt = priceHtml(s.price); en = save.wallet >= s.price; fn = buy(s.price, () => { save.skins.push(s.id); save.skin = s.id; }); }
        add('skin', s, s.name, s.desc, 0, 0, txt, en, fn, own);
      });
    }
  },
  collection() {
    this.screen('collection');
    $('art-count').textContent = `${save.artifacts.length}/10`;
    const grid = $('art-grid'); grid.innerHTML = '';
    ARTIFACTS.forEach(a => {
      const own = save.artifacts.includes(a.id), b = document.createElement('button'); b.className = 'art';
      b.setAttribute('aria-label', own ? a.name : 'Невідомий артефакт');
      const c = makeCanvas(120, 120), g = c.getContext('2d'); g.scale(120 / 48, 120 / 48);
      if (own) Art.artifactIcon(g, a.id, 24, 24, 1.2, 0.3);
      else { g.globalAlpha = 0.6; g.fillStyle = '#2a2450'; g.beginPath(); g.arc(24, 24, 12, 0, 6.3); g.fill(); g.fillStyle = '#6a64a0'; g.font = '800 14px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 24, 25); }
      b.appendChild(c);
      b.onclick = () => {
        grid.querySelectorAll('.art').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); Sound.play('click');
        $('art-detail').innerHTML = own ? `<h4>${a.name}</h4><p>${a.desc}</p><p style="margin-top:6px;color:#7df9ff">Світ: ${WORLDS[LEVELS[a.id].world].name} · рівень ${a.id + 1}</p>` : `<h4>Невідомий артефакт</h4><p>Захований на рівні ${a.id + 1} «${LEVELS[a.id].name}»${LEVELS[a.id].boss ? ' — його охороняє бос' : ''}.</p>`;
      };
      grid.appendChild(b);
    });
    $('art-detail').innerHTML = `<p>Торкнися артефакта, щоб прочитати його історію. Бонус колекції: +${save.artifacts.length * 4} до радіуса світла.</p>`;
  },
  achievements() {
    this.screen('achievements');
    $('ach-count').textContent = `${save.achievements.length}/${ACH.length}`;
    $('ach-list').innerHTML = ACH.map(a => {
      const got = save.achievements.includes(a.id), [v, m] = a.prog(save), pct = Math.min(100, v / m * 100);
      return `<div class="ach ${got ? 'got' : ''}"><div class="medal">${got ? '★' : '☆'}</div><div><h4>${a.name}</h4><p>${a.desc}</p>${m > 1 && !got ? `<div class="prog"><i style="width:${pct}%"></i></div>` : ''}</div></div>`;
    }).join('');
  },
  settings(from) {
    this.settingsFrom = from || 'menu'; this.screen('settings');
    const st = save.settings;
    $('set-sfx').checked = st.sfx; $('set-music').checked = st.music; $('set-vibro').checked = st.vibro; $('set-quality').checked = st.quality === 'high'; $('set-lefty').checked = st.lefty;
  },
  dialog(title, html, buttons) {
    this.dlgFrom = this.cur; this.screen('dialog');
    $('dlg-title').textContent = title; $('dlg-body').innerHTML = html;
    const bb = $('dlg-btns'); bb.innerHTML = '';
    buttons.forEach(([label, cls, fn]) => { const b = document.createElement('button'); b.className = 'btn small ' + (cls || ''); b.textContent = label; b.onclick = () => { Sound.play('click'); fn ? fn() : this.screen(this.dlgFrom); }; bb.appendChild(b); });
  },
  howto() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const html = `<ol>${ios
      ? '<li>Відкрий гру в <b>Safari</b>.</li><li>Натисни кнопку <b>«Поділитися»</b> (квадрат зі стрілкою).</li><li>Обери <b>«На початковий екран»</b> і натисни «Додати».</li><li>Запускай гру з іконки — вона відкриється на весь екран і працюватиме без інтернету.</li>'
      : '<li>Відкрий гру в <b>Chrome</b>.</li><li>Натисни <b>⋮</b> → <b>«Установити додаток»</b> (або «Додати на головний екран»).</li><li>Запускай гру з іконки — на весь екран і без інтернету.</li>'}</ol>`;
    this.dialog('Як встановити гру', html, [['Зрозуміло', 'primary']]);
  },

  /* ─── ГРА ─── */
  startLevel(i) {
    Sound.unlock();
    this.hideScreens();
    loadLevel(i);
    this.mode = 'play'; this.showHUD(true); this.sign(null);
    $('hud-level').textContent = `${i + 1}. ${LEVELS[i].name}`; $('hud-level').hidden = false;
    this.bossBar(false); this.hearts(); this.crystals(); this._en = -1;
    $('t-dash').hidden = !save.abilities.dash;
    Sound.music(WORLDS[lv.wi].id);
    save.lastLevel = i; persist();
    goFullscreen();
    this.checkRotate();
    toast(LEVELS[i].name, 2.2);
  },
  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'paused'; this.screen('pause'); P.flare = false; Sound.flareStop(); Object.assign(input, { x: 0, jump: false, light: false });
    const m = Math.floor(levelTime / 60), s = Math.floor(levelTime % 60);
    $('pause-stats').innerHTML = `<span>◆ ${levelStats.crystals}</span><span>⏱ ${m}:${String(s).padStart(2, '0')}</span><span>✦ ${lv.artifact && lv.artifact.taken ? 'артефакт знайдено' : 'артефакт не знайдено'}</span>`;
    this.syncPauseSound();
  },
  syncPauseSound() { $('p-sound').textContent = 'Звук: ' + (save.settings.sfx ? 'увімк.' : 'вимк.'); $('p-music').textContent = 'Музика: ' + (save.settings.music ? 'увімк.' : 'вимк.'); },
  resume() { this.hideScreens(); this.mode = 'play'; last = performance.now(); },
  win({ reward, first }) {
    setTimeout(() => {
      this.showHUD(false); this.screen('win');
      const m = Math.floor(levelTime / 60), s = Math.floor(levelTime % 60), boss = LEVELS[lv.idx].boss;
      $('win-title').textContent = boss ? 'Бос переможений!' : 'Світло повернулося!';
      $('win-sub').textContent = `${lv.idx + 1}. ${LEVELS[lv.idx].name}`;
      const secretsTotal = lv.fgroups, chestsTotal = lv.chests.length;
      $('win-results').innerHTML = `
        <div class="res big"><b>+${levelStats.crystals + reward}</b><span>кристалів (${levelStats.crystals} зібрано + ${reward} ${first ? 'за перше проходження' : 'за проходження'})</span></div>
        <div class="res"><b>${levelStats.art ? '✦' : '—'}</b><span>${levelStats.art ? ARTIFACTS[lv.idx].name : 'артефакт не знайдено'}</span></div>
        <div class="res"><b>${m}:${String(s).padStart(2, '0')}</b><span>час</span></div>
        <div class="res"><b>${levelStats.secrets}/${secretsTotal}</b><span>таємниці · скрині ${levelStats.chests}/${chestsTotal}</span></div>
        <div class="res"><b>${levelStats.dmg === 0 ? '★' : levelStats.dmg}</b><span>${levelStats.dmg === 0 ? 'без жодної шкоди!' : 'отримано шкоди'}</span></div>`;
      const last = lv.idx >= LEVELS.length - 1;
      $('w-next').textContent = last ? 'Фінал' : 'Наступний рівень';
    }, 700);
  },
  lose() { this.mode = 'lose'; this.showHUD(false); this.screen('lose'); },
  finale() {
    this.dialog('Світ знову сяє', '<p>Королева Вічної Ночі переможена, і над крижаними вершинами вперше за тисячу років сходить сонце. Ліс шелестить, храм дзвенить дзеркалами, а маленький мандрівник нарешті може відпочити.</p><p style="color:#ffd27a">Дякуємо за гру! Збери всі артефакти й досягнення — у кожному рівні ще є таємниці.</p>', [['До меню', 'primary', () => this.menu()]]);
  },
  checkRotate() {
    const show = this.touch && portrait && this.mode === 'play' && !this.rotateDismissed;
    $('rotate').hidden = !show;
  },
};

let toastTimer = 0;
function toast(msg, dur = 1.8) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), dur * 1000); }

function goFullscreen() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  if (standalone || !UI.touch) return;
  const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
  if (rq && !document.fullscreenElement) {
    try { const p = rq.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {}); } catch (e) {}
  }
}

/* ───────────── КЕРУВАННЯ ───────────── */
const keys = {};
function keyAxis() { return (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); }
let stickX = 0, stickActive = false;
function syncInputX() { input.x = stickActive ? stickX : keyAxis(); }
window.addEventListener('keydown', e => {
  if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); return; }
  keys[e.code] = true; Sound.unlock();
  if (UI.mode === 'play') {
    if (['Space', 'KeyW', 'ArrowUp', 'KeyZ'].includes(e.code)) { input.jump = true; input.jumpPressed = true; e.preventDefault(); }
    if (['KeyJ', 'KeyX'].includes(e.code)) input.light = true;
    if (['KeyE', 'KeyC'].includes(e.code)) input.actPressed = true;
    if (['KeyK', 'ShiftLeft', 'ShiftRight', 'KeyL'].includes(e.code)) input.dashPressed = true;
    if (['Escape', 'KeyP'].includes(e.code)) UI.pause();
  } else if (UI.mode === 'paused' && ['Escape', 'KeyP'].includes(e.code)) UI.resume();
  else if (UI.mode === 'intro' && ['Escape', 'Space', 'Enter'].includes(e.code)) UI.endIntro();
  syncInputX();
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (['Space', 'KeyW', 'ArrowUp', 'KeyZ'].includes(e.code)) input.jump = !!(keys.Space || keys.KeyW || keys.ArrowUp || keys.KeyZ) || touchJump;
  if (['KeyJ', 'KeyX'].includes(e.code)) input.light = !!(keys.KeyJ || keys.KeyX) || touchLight;
  syncInputX();
});
let touchJump = false, touchLight = false;
function setupTouch() {
  const zone = $('stick-zone'), stick = $('stick'), knob = $('knob');
  let pid = null, ox = 0, oy = 0;
  const home = () => { const r = zone.getBoundingClientRect(); stick.style.left = (save.settings.lefty ? r.width - 110 : 110) + 'px'; stick.style.top = (r.height - 100) + 'px'; knob.style.transform = ''; stick.classList.remove('active'); };
  home(); window.stickHome = home;
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); Sound.unlock(); if (pid !== null) return;
    pid = e.pointerId; try { zone.setPointerCapture(pid); } catch (er) {}
    const r = zone.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
    stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.classList.add('active'); stickActive = true; stickX = 0; syncInputX();
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return; e.preventDefault();
    const r = zone.getBoundingClientRect(); let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy;
    const d = Math.hypot(dx, dy), m = 48; if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const v = dx / m; stickX = Math.abs(v) < 0.18 ? 0 : clamp((v - Math.sign(v) * 0.18) / 0.62, -1, 1); syncInputX();
  });
  const end = e => { if (e.pointerId !== pid) return; pid = null; stickActive = false; stickX = 0; syncInputX(); home(); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
  const btn = (id, down, up) => {
    const b = $(id); let bp = null;
    b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); bp = e.pointerId; try { b.setPointerCapture(bp); } catch (er) {} b.classList.add('down'); down(); });
    const rel = e => { if (e.pointerId !== bp) return; bp = null; b.classList.remove('down'); up && up(); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
    b.addEventListener('contextmenu', e => e.preventDefault());
  };
  btn('t-jump', () => { touchJump = true; input.jump = true; input.jumpPressed = true; }, () => { touchJump = false; input.jump = !!(keys.Space || keys.KeyW || keys.ArrowUp); });
  btn('t-light', () => { touchLight = true; input.light = true; }, () => { touchLight = false; input.light = !!(keys.KeyJ || keys.KeyX); });
  btn('t-act', () => { input.actPressed = true; });
  btn('t-dash', () => { input.dashPressed = true; });
  window.addEventListener('resize', home);
}

/* ───────────── КНОПКИ ІНТЕРФЕЙСУ ───────────── */
function bind() {
  const on = (id, fn) => $(id).addEventListener('click', e => { Sound.unlock(); Sound.play('click'); fn(e); });
  on('intro-skip', () => UI.endIntro());
  on('btn-play', () => UI.worlds());
  on('btn-continue', () => UI.startLevel(Math.min(save.lastLevel, save.unlocked)));
  on('btn-shop', () => UI.shop('up'));
  on('btn-collection', () => UI.collection());
  on('btn-achievements', () => UI.achievements());
  on('btn-settings', () => UI.settings('menu'));
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { Sound.play('click'); UI.menu(); }));
  document.querySelectorAll('#shop-tabs .tab').forEach(t => t.addEventListener('click', () => { Sound.play('click'); UI.shop(t.dataset.tab); }));
  on('settings-back', () => { if (UI.settingsFrom === 'pause') UI.screen('pause'); else UI.menu(); });
  const st = save.settings;
  $('set-sfx').onchange = e => { st.sfx = e.target.checked; Sound.setSfx(st.sfx); persist(); };
  $('set-music').onchange = e => { st.music = e.target.checked; Sound.setMusic(st.music); persist(); };
  $('set-vibro').onchange = e => { st.vibro = e.target.checked; persist(); if (st.vibro) vibrate(30); };
  $('set-quality').onchange = e => { st.quality = e.target.checked ? 'high' : 'low'; persist(); resize(); };
  $('set-lefty').onchange = e => { st.lefty = e.target.checked; document.body.classList.toggle('lefty', st.lefty); persist(); };
  on('set-intro', () => UI.intro());
  on('set-howto', () => UI.howto());
  on('set-reset', () => UI.dialog('Скинути прогрес?', '<p>Усі рівні, кристали, покращення, скіни, артефакти й досягнення буде видалено. Цю дію не можна скасувати.</p>', [
    ['Скасувати', ''], ['Скинути', 'danger', () => { const keep = save.settings; save = defaultSave(); save.settings = keep; save.introSeen = true; persist(); toast('Прогрес скинуто'); UI.menu(); }]]));
  on('btn-pause', () => UI.pause());
  on('p-resume', () => UI.resume());
  on('p-restart', () => UI.startLevel(lv.idx));
  on('p-map', () => { Sound.flareStop(); UI.showHUD(false); Sound.music('menu'); UI.mode = 'menu'; UI.worlds(); });
  on('p-sound', () => { save.settings.sfx = !save.settings.sfx; Sound.setSfx(save.settings.sfx); persist(); UI.syncPauseSound(); });
  on('p-music', () => { save.settings.music = !save.settings.music; Sound.setMusic(save.settings.music); persist(); UI.syncPauseSound(); });
  on('w-next', () => { if (lv.idx >= LEVELS.length - 1) UI.finale(); else UI.startLevel(lv.idx + 1); });
  on('w-retry', () => UI.startLevel(lv.idx));
  on('w-map', () => { UI.mode = 'menu'; Sound.music('menu'); UI.worlds(); });
  on('w-shop', () => { UI.mode = 'menu'; Sound.music('menu'); UI.shop('up'); });
  on('l-checkpoint', () => { UI.hideScreens(); UI.mode = 'play'; UI.showHUD(true); respawn(true); });
  on('l-restart', () => UI.startLevel(lv.idx));
  on('l-map', () => { UI.mode = 'menu'; Sound.music('menu'); UI.worlds(); });
  on('rotate-ok', () => { UI.rotateDismissed = true; UI.checkRotate(); });
  on('btn-install', async () => {
    if (deferredPrompt) { deferredPrompt.prompt(); try { await deferredPrompt.userChoice; } catch (e) {} deferredPrompt = null; $('btn-install').hidden = true; }
    else UI.howto();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { UI.pause(); Sound.suspend(true); } else Sound.suspend(false); });
  window.addEventListener('resize', () => { resize(); UI.checkRotate(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { resize(); UI.checkRotate(); }, 250));
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('contextmenu', e => e.preventDefault());
  // прокрутка в списках, але без «гумки» сторінки
  document.addEventListener('touchmove', e => { if (!e.target.closest('.worlds,.shop-list,.ach-list,.settings,.art-detail,.card')) e.preventDefault(); }, { passive: false });
}

/* ───────────── PWA ───────────── */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('btn-install').hidden = false; });
function setupPWA() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!standalone && ios) $('btn-install').hidden = false;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try { navigator.serviceWorker.register('service-worker.js').catch(() => {}); } catch (e) {}
  }
}

/* ───────────── СЦЕНИ МЕНЮ ТА ВСТУПУ ───────────── */
const menuHero = { x: 0, y: 0, h: 36, w: 16, face: -1, squash: 1, onGround: true, inv: 0, scarf: [], runPhase: 0, vx: 0, lanternAng: 0, lanternV: 0, flare: false };
for (let i = 0; i < 7; i++) menuHero.scarf.push([0, 0]);
let menuFlies = [];
function renderScene(dt, intro) {
  const wi = 0, bg = getBg(wi), Pl = PAL[wi];
  const camX = time * 14, s = cv.height / 512;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  Art.drawSky(ctx, bg, wi, cv.width, cv.height, camX, 0, time, s);
  Art.drawLayers(ctx, bg, camX, 0, s, cv.width, cv.height);
  // пагорб
  const wW = cv.width / s, gx = intro ? wW * 0.5 : wW * (portrait ? 0.5 : 0.68), gy = 420;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.fillStyle = '#0b0a1f'; ctx.beginPath(); ctx.moveTo(gx - 260, 560); ctx.quadraticCurveTo(gx - 120, gy - 6, gx, gy); ctx.quadraticCurveTo(gx + 140, gy - 4, gx + 300, 560); ctx.fill();
  ctx.fillStyle = '#1e5f78'; ctx.beginPath(); ctx.moveTo(gx - 150, gy + 14); ctx.quadraticCurveTo(gx, gy - 4, gx + 160, gy + 16); ctx.quadraticCurveTo(gx, gy + 4, gx - 150, gy + 14); ctx.fill();
  // герой
  const ig = intro ? clamp((UI.introT - 6.4) / 1.6, 0, 1) : 1;
  menuHero.x = gx; menuHero.y = gy - 36; menuHero.face = intro ? 1 : -1;
  menuHero.lanternAng = Math.sin(time * 1.3) * 0.15;
  menuHero.scarf[0] = [gx - menuHero.face * 2, gy - 23];
  for (let i = 1; i < 7; i++) { const a = menuHero.scarf[i - 1]; menuHero.scarf[i] = [a[0] - menuHero.face * 3.6 + Math.sin(time * 3 + i) * 0.6, a[1] + 0.8 + Math.sin(time * 4 + i * .7) * 0.8]; }
  if (!intro || UI.introT > 5.5) Art.drawHero(ctx, menuHero, time, skin());
  // світлячки
  while (menuFlies.length < 26) menuFlies.push({ x: gx + rnd(-300, 300), y: rnd(200, 420), ph: Math.random() * 6 });
  for (const f of menuFlies) { f.ph += dt; f.x += Math.sin(f.ph * 0.7) * 10 * dt; f.y += Math.cos(f.ph * 0.5) * 8 * dt; }
  // темрява
  const k = lc.width / cv.width;
  lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, lc.width, lc.height);
  lctx.fillStyle = `rgba(5,4,20,${intro ? 0.97 : 0.9})`; lctx.fillRect(0, 0, lc.width, lc.height);
  lctx.setTransform(s * k, 0, 0, s * k, 0, 0); lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => { const g = lctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.beginPath(); lctx.arc(x, y, r, 0, 6.3); lctx.fill(); };
  const lx = gx + menuHero.face * 9, ly = gy - 13;
  const lr = (150 + Math.sin(time * 7) * 4) * (intro ? ig : 1);
  if (lr > 1) hole(lx, ly, lr);
  for (const f of menuFlies) hole(f.x, f.y, 18 * (0.6 + 0.4 * Math.sin(f.ph * 3)) * (intro ? Math.max(ig, 0.4) : 1));
  hole(wW * 0.72, 60, 150);
  lctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0, cv.width, cv.height);
  ctx.setTransform(s, 0, 0, s, 0, 0); ctx.globalCompositeOperation = 'lighter';
  if (lr > 1) { const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 0.6); g.addColorStop(0, rgba(skin().light, 0.35)); g.addColorStop(1, rgba(skin().light, 0)); ctx.fillStyle = g; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2); }
  for (const f of menuFlies) { const a = 0.5 + 0.5 * Math.sin(f.ph * 3); ctx.fillStyle = `rgba(190,255,160,${a})`; ctx.beginPath(); ctx.arc(f.x, f.y, 1.8, 0, 6.3); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
}

/* ───────────── ГОЛОВНИЙ ЦИКЛ ───────────── */
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    if (UI.mode === 'play' && lv) {
      const n = dt > 1 / 70 ? 2 : 1;
      for (let i = 0; i < n; i++) update(dt / n);
      renderWorld(dt);
    } else if ((UI.mode === 'paused' || UI.mode === 'win' || UI.mode === 'lose') && lv) {
      time += dt * 0.3; if (UI.mode !== 'paused') { updateParts(dt); updateCamera(dt); }
      renderWorld(dt);
    } else {
      time += dt;
      if (UI.mode === 'intro') UI.introUpdate(dt);
      renderScene(dt, UI.mode === 'intro');
    }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}

function boot() {
  UI.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('lefty', save.settings.lefty);
  resize();
  Sound.setSfx(save.settings.sfx); Sound.setMusic(save.settings.music);
  bind(); setupTouch(); setupPWA();
  const startGame = () => { $('loading').classList.add('off'); if (save.introSeen) UI.menu(); else UI.intro(); };
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(startGame, 300));
  requestAnimationFrame(frame);
  // перший дотик розблоковує звук (iOS)
  const unlock = () => { Sound.unlock(); Sound.setSfx(save.settings.sfx); Sound.setMusic(save.settings.music); };
  ['pointerdown', 'pointerup', 'touchend', 'click'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));
  window.addEventListener('keydown', unlock, { once: true });
}
boot();
