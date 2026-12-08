/* Night Drive: a small pixel tap game. Tap, click, Space or Up to jump (tap again in the air for a double jump).
   Coins go into a wallet that is kept between games; the garage spends them on cars and maps.
   Loaded on demand: site.js fetches this file only when a [data-play] button is used. */
(function () {
  // wide screen on laptops, taller screen on phones; GROUND is the road line
  let W = 360, H = 140, GROUND = 112, DY = 0, phone = false;
  let dlg, cv, ctx, hud, msg, raf = 0, state = 'ready', last = 0;
  let car, obs, coins, birds, parts, pops, clouds = [], stars = [], shoot = null;
  let speed, dist, score, coinPts = 0, best = 0, spawnIn, coinIn, birdIn, t, holding = false, scroll = 0;
  let level = 1, banner = null, shake = 0, newBest = false;

  try { best = +localStorage.getItem('nightdrive-best') || 0; } catch (e) { best = 0; }

  // ---------- garage: cars and maps bought with coins ----------
  const CARS = [
    { id: 'hatch', name: 'Hatchback', price: 0, perk: 'Your first ride. Quick and simple.' },
    { id: 'taxi', name: 'Yellow taxi', price: 100, perk: 'Coin magnet: nearby coins fly to you.' },
    { id: 'bike', name: 'Scooty bike', price: 150, perk: 'Triple jump: tap three times in the air.' },
    { id: 'jeep', name: 'Hill jeep', price: 200, perk: 'Big springs: every jump goes higher.' },
    { id: 'train', name: 'Toy train', price: 250, perk: 'Steam shield: survives one crash every run.' }
  ];
  const MAPS = [
    { id: 'night', name: 'Siliguri night', price: 0, perk: 'Tea gardens under the moon.' },
    { id: 'sunrise', name: 'Hill sunrise', price: 100, perk: 'Pink sky over the mountains.' },
    { id: 'storm', name: 'Monsoon storm', price: 150, perk: 'Heavy rain, thunder and lightning.' },
    { id: 'snow', name: 'Snowfall pass', price: 200, perk: 'Snow on the road up to the hills.' }
  ];
  let save = { coins: 0, cars: ['hatch'], maps: ['night'], car: 'hatch', map: 'night' };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem('nightdrive-save') || '{}')); } catch (e) { /* storage blocked */ }
  function store() { try { localStorage.setItem('nightdrive-save', JSON.stringify(save)); } catch (e) { /* storage blocked */ } }
  let runCoins = 0, shield = 0, flakes = [], drops = [], flash = 0, boltIn = 200, bolt = null, garage, gTab = 'cars', gChanged = false;

  function size() {
    phone = innerWidth < 600;
    W = phone ? 210 : 360; H = 140;
    if (phone && dlg) {
      // fill the whole game area on phones
      const r = dlg.querySelector('.game-screen').getBoundingClientRect();
      H = Math.max(200, Math.min(460, Math.round(W * r.height / Math.max(1, r.width))));
    }
    if (dlg) dlg.querySelector('.game-help').textContent = phone
      ? 'Tap to jump, tap again in the air for a double jump. Watch out for birds.'
      : 'Click or press Space to jump, press again in the air for a double jump. Watch out for birds.';
    GROUND = H - 28; DY = GROUND - 112;
    if (cv) { cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false; }
    stars = Array.from({ length: phone ? 50 : 34 }, () => ({ x: Math.random() * W, y: Math.random() * (60 + DY * 0.8), p: Math.random() * 6 }));
    drops = Array.from({ length: phone ? 170 : 200 }, () => ({ x: Math.random() * (W + 60), y: Math.random() * H, l: 3 + Math.floor(Math.random() * 3), s: 4 + Math.random() * 2.5 }));
    flakes = Array.from({ length: phone ? 70 : 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.25 + Math.random() * 0.45, d: Math.random() * 6 }));
    clouds = Array.from({ length: phone ? 5 : 3 }, (_, i) => ({ x: Math.random() * (W + 80), y: 12 + Math.random() * (30 + DY * 0.6), w: 18 + Math.random() * 20, s: 0.05 + Math.random() * 0.06 }));
  }

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'game';
    dlg.setAttribute('aria-labelledby', 'game-title');
    dlg.innerHTML = `
      <div class="game-top">
        <div><h2 id="game-title">Night drive</h2><p>Jump the cones and cows, dodge the birds, grab the coins.</p></div>
        <div class="game-acts">
          <button class="game-garage-btn" type="button" aria-haspopup="true"><span>Garage</span><span class="coin-count"><i class="coin-ico" aria-hidden="true"></i><b data-wallet>0</b><span class="sr-only"> coins</span></span></button>
          <button class="game-x" type="button" aria-label="Close the game"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
        </div>
      </div>
      <div class="game-screen">
        <canvas aria-label="Game screen"></canvas>
        <p class="game-hud" aria-live="off"></p>
        <p class="game-msg"></p>
        <div class="garage" hidden>
          <div class="garage-head">
            <div class="garage-tabs" role="tablist">
              <button type="button" role="tab" data-tab="cars">Cars</button>
              <button type="button" role="tab" data-tab="maps">Maps</button>
            </div>
            <p class="garage-wallet"><i class="coin-ico" aria-hidden="true"></i><b data-wallet>0</b> coins</p>
            <button type="button" class="garage-done">Back to the road</button>
          </div>
          <div class="garage-list"></div>
        </div>
      </div>
      <p class="game-help"></p>`;
    document.body.appendChild(dlg);
    cv = dlg.querySelector('canvas'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    hud = dlg.querySelector('.game-hud'); msg = dlg.querySelector('.game-msg');
    garage = dlg.querySelector('.garage');
    dlg.querySelector('.game-x').addEventListener('click', close);
    dlg.querySelector('.game-garage-btn').addEventListener('click', openGarage);
    garage.querySelector('.garage-done').addEventListener('click', closeGarage);
    garage.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { gTab = b.dataset.tab; window.sfx?.flick(); renderGarage(); }));
    garage.querySelector('.garage-list').addEventListener('click', (e) => { const b = e.target.closest('[data-item]'); if (b) pick(b); });
    dlg.addEventListener('close', stop);
    // tap anywhere on the game panel to jump; only the X (or Esc) closes it
    dlg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.game-x, .game-acts, .garage')) return;
      e.preventDefault(); press();
    });
    addEventListener('pointerup', () => { holding = false; });
    addEventListener('keydown', (e) => {
      if (!dlg.open || !garage.hidden) return;
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); if (!e.repeat) press(); }
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') holding = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') { state = 'paused'; show('Paused. Tap to keep driving.'); } });
  }

  function open() {
    if (!dlg) build();
    dlg.showModal();
    garage.hidden = true;
    size(); paint();
    reset(); state = 'ready'; show('Tap to start');
    last = 0; loop(performance.now());
  }
  function close() { dlg.close(); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function show(text) { msg.textContent = text; msg.hidden = !text; }

  function reset() {
    car = { x: phone ? 26 : 34, y: GROUND - 12, vy: 0, w: 26, h: 12, on: true, jumps: maxJumps() };
    runCoins = 0; shield = save.car === 'train' ? 1 : 0;
    obs = []; coins = []; birds = []; parts = []; pops = [];
    speed = 2.3; dist = 0; score = 0; coinPts = 0; spawnIn = 120; coinIn = 200; birdIn = 900; t = 0;
    level = 1; banner = null; shake = 0; newBest = false;
    hudText();
  }
  let hudLast = '';
  function hudText() {
    const h = `<span>Score ${score}</span><span>Best ${best}</span><span class="hud-coins"><i class="coin-ico" aria-hidden="true"></i>${save.coins}</span>`;
    if (h !== hudLast) { hud.innerHTML = h; hudLast = h; walletText(); }
  }
  function walletText() { dlg.querySelectorAll('[data-wallet]').forEach((el) => { el.textContent = save.coins; }); }

  // ---------- garage ----------
  function openGarage() {
    if (state === 'run') { state = 'paused'; }
    gChanged = false; garage.hidden = false; show('');
    window.sfx?.open(); renderGarage();
    garage.querySelector('.garage-done').focus();
  }
  function closeGarage() {
    garage.hidden = true; window.sfx?.flick();
    if (gChanged || state !== 'paused') { reset(); state = 'ready'; show('Tap to start'); }
    else show('Paused. Tap to keep driving.');
  }
  function renderGarage() {
    walletText();
    garage.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === gTab));
    const list = gTab === 'cars' ? CARS : MAPS, own = gTab === 'cars' ? save.cars : save.maps, sel = gTab === 'cars' ? save.car : save.map;
    const box = garage.querySelector('.garage-list'); box.innerHTML = '';
    list.forEach((it) => {
      const has = own.includes(it.id), on = sel === it.id;
      const row = document.createElement('div'); row.className = 'g-item' + (on ? ' on' : '');
      const pv = document.createElement('canvas'); pv.className = 'g-pv';
      if (gTab === 'cars') carPreview(pv, it.id); else mapPreview(pv, it.id);
      const label = on ? 'In use' : has ? 'Use' : `<i class="coin-ico" aria-hidden="true"></i>${it.price}`;
      row.innerHTML = `<div class="g-txt"><h3>${it.name}</h3><p>${it.perk}</p></div>
        <button type="button" class="g-btn${has ? '' : ' buy'}" data-item="${it.id}" ${on ? 'disabled' : ''} aria-label="${on ? it.name + ' is in use' : has ? 'Use ' + it.name : 'Buy ' + it.name + ' for ' + it.price + ' coins'}">${label}</button>`;
      row.prepend(pv); box.appendChild(row);
    });
  }
  function pick(b) {
    const id = b.dataset.item, cars = gTab === 'cars';
    const it = (cars ? CARS : MAPS).find((x) => x.id === id), own = cars ? save.cars : save.maps;
    if (!own.includes(id)) {
      if (save.coins < it.price) {
        window.sfx?.nope();
        b.textContent = `Need ${it.price - save.coins} more`; b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope');
        setTimeout(() => { if (b.isConnected) renderGarage(); }, 1400);
        return;
      }
      save.coins -= it.price; own.push(id); window.sfx?.buy();
    } else window.sfx?.flick();
    if (cars) save.car = id; else { save.map = id; paint(); }
    gChanged = true; store(); renderGarage(); hudText();
  }

  // map colours; the night map is the base
  const BASE = {};
  const PAL = {
    night: {},
    sunrise: {
      sky1: '#3A1F6E', sky2: '#B4467F', sky3: '#FF9467', star: 'rgba(0,0,0,0)', mnt: '#5A2E74', mntFar: '#8A4A8E', snow: '#FFD9C2', hill: '#33205A',
      tea: '#2D6B45', teaD: '#1E4A31', road: '#2A1A44', line: '#FFD2A8', edge: '#FF8A5A', cloud: 'rgba(255,214,226,0.22)', lamp: '#6E5A8A'
    },
    storm: {
      sky1: '#0B111E', sky2: '#151E2E', sky3: '#223047', star: 'rgba(0,0,0,0)', mnt: '#1E2A3E', mntFar: '#2A3852', snow: '#56657E', hill: '#111827',
      tea: '#1E3A31', teaD: '#152A24', road: '#0E131C', line: '#7F92AE', edge: '#3A4C68', cloud: 'rgba(95,110,140,0.45)', lamp: '#FFE38A'
    },
    snow: {
      sky1: '#14244A', sky2: '#2D4670', sky3: '#5E7CA6', mnt: '#AFC2DD', mntFar: '#7F98BE', snow: '#FFFFFF', hill: '#D9E4F2',
      tea: '#EEF3FA', teaD: '#C3D1E4', road: '#27324A', line: '#FFFFFF', edge: '#A9C1E4', cloud: 'rgba(230,238,255,0.16)'
    }
  };
  function paint() { Object.assign(C, BASE, PAL[save.map] || {}); }

  function press() {
    holding = true;
    if (state === 'ready' || state === 'over') { reset(); state = 'run'; show(''); window.sfx?.start(); jump(); return; }
    if (state === 'paused') { state = 'run'; show(''); return; }
    jump();
  }
  function maxJumps() { return save.car === 'bike' ? 3 : 2; }
  function jump() {
    if (car.jumps <= 0) return;
    const second = !car.on;
    const jeep = save.car === 'jeep';
    car.vy = second ? (jeep ? -3.6 : -3.2) : (jeep ? -4.15 : -3.7); car.on = false; car.jumps--;
    window.sfx?.jump(second);
    puff(car.x + 4, car.y + car.h, second ? '#BFD0FF' : '#3A4A80', second ? 6 : 4);
  }
  function puff(x, y, col, n) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: -0.6 - Math.random() * 1.2, vy: -Math.random() * 0.9, life: 18 + Math.random() * 10, c: col, g: 0.04 });
  }

  function spawn() {
    const r = Math.random();
    if (r < 0.48) obs.push({ k: 'cone', x: W + 4, w: 8, h: 11 });
    else if (r < 0.72) obs.push({ k: 'cone', x: W + 4, w: 8, h: 11 }, { k: 'cone', x: W + 14, w: 8, h: 11 });
    else if (r < 0.88 || dist < 600) obs.push({ k: 'drum', x: W + 4, w: 10, h: 13 });
    else obs.push({ k: 'cow', x: W + 4, w: 20, h: 14 });
    spawnIn = 95 + Math.random() * 130 + speed * 14;
  }

  function update(f) {
    t += f;
    clouds.forEach((c) => { c.x -= c.s * f * (state === 'run' ? 1 + speed * 0.2 : 1); if (c.x < -c.w - 10) { c.x = W + 10; c.y = 12 + Math.random() * (30 + DY * 0.6); } });
    if (!shoot && Math.random() < 0.003 * f) shoot = { x: 40 + Math.random() * W, y: 6 + Math.random() * (24 + DY * 0.4), life: 26 };
    if (shoot && --shoot.life <= 0) shoot = null;
    parts.forEach((p) => { p.x += p.vx * f; p.y += p.vy * f; p.vy += (p.g ?? 0.04) * f; p.life -= f; });
    if (save.map === 'storm') {
      drops.forEach((d) => { d.y += d.s * f; d.x -= (1.2 + (state === 'run' ? speed * 0.3 : 0)) * f; if (d.y > H) { d.y = -6; d.x = Math.random() * (W + 60); } });
      if (flash > 0) flash -= f;
      if (bolt && (bolt.life -= f) <= 0) bolt = null;
      boltIn -= f;
      if (boltIn <= 0) {
        boltIn = 260 + Math.random() * 420; flash = 14;
        const pts = []; let y = 0, x = 30 + Math.random() * (W - 60);
        while (y < 70 + DY) { pts.push([x, y]); y += 6 + Math.random() * 8; x += (Math.random() - 0.5) * 14; }
        bolt = { pts, life: 8 };
        setTimeout(() => { if (dlg.open) window.sfx?.thunder(); }, 120 + Math.random() * 380);
      }
    }
    if (save.map === 'snow') flakes.forEach((k) => { k.y += k.s * f; k.x += (Math.sin(t * 0.03 + k.d) * 0.15 - (state === 'run' ? speed * 0.12 : 0.05)) * f; if (k.y > H) { k.y = -2; k.x = Math.random() * (W + 40); } if (k.x < -2) k.x += W + 4; }); parts = parts.filter((p) => p.life > 0);
    pops.forEach((p) => { p.y -= 0.35 * f; p.life -= f; }); pops = pops.filter((p) => p.life > 0);
    if (banner && (banner.life -= f) <= 0) banner = null;
    if (shake > 0) shake -= f;
    if (state !== 'run') return;

    speed = Math.min(6.4, speed + 0.0009 * f);
    const dx = speed * f;
    dist += dx; scroll += dx;
    // car physics (holding the button gives a higher jump)
    const g = holding && car.vy < 0 ? 0.13 : 0.24;
    car.vy += g * f; car.y += car.vy * f;
    if (car.y >= GROUND - car.h) {
      if (!car.on) puff(car.x + 6, GROUND, '#3A4A80', 5);
      car.y = GROUND - car.h; car.vy = 0; car.on = true; car.jumps = maxJumps();
    }
    if (save.car === 'train' && Math.floor(t) % 7 === 0) parts.push({ x: car.x + 20, y: car.y - 3, vx: -0.5 - speed * 0.25, vy: -0.35 - Math.random() * 0.3, life: 26, c: 'rgba(225,232,255,0.55)', g: -0.004 });
    spawnIn -= dx; if (spawnIn <= 0) spawn();
    coinIn -= dx;
    if (coinIn <= 0) { coins.push({ x: W + 6, y: GROUND - 30 - Math.random() * 34, got: false }); coinIn = 150 + Math.random() * 200; }
    // birds fly at jumping height once you have driven a while
    if (dist > 1400) {
      birdIn -= dx;
      if (birdIn <= 0) { birds.push({ x: W + 8, y: GROUND - 30 - Math.random() * 14, ph: Math.random() * 6 }); birdIn = 500 + Math.random() * 600; }
    }
    obs.forEach((o) => { o.x -= dx; }); obs = obs.filter((o) => o.x > -30);
    coins.forEach((c) => {
      c.x -= dx;
      if (save.car === 'taxi') { // coin magnet
        const mx = car.x + car.w / 2 - c.x, my = car.y + car.h / 2 - c.y, d = Math.hypot(mx, my);
        if (d < 58) { c.x += mx / d * 2.4 * f; c.y += my / d * 2.4 * f; }
      }
    });
    coins = coins.filter((c) => c.x > -10 && !c.got);
    birds.forEach((b) => { b.x -= dx + 0.6 * f; b.y += Math.sin(t * 0.08 + b.ph) * 0.15 * f; }); birds = birds.filter((b) => b.x > -20);

    const cx = car.x + 3, cy = car.y + 2, cw = car.w - 6, ch = car.h - 3;
    for (const o of obs) {
      const oy = GROUND - o.h;
      if (cx < o.x + o.w - 2 && cx + cw > o.x + 2 && cy < oy + o.h && cy + ch > oy + 2) { if (shield) { blockHit(o); continue; } crash(); return; }
    }
    for (const b of birds) {
      if (cx < b.x + 9 && cx + cw > b.x + 1 && cy < b.y + 5 && cy + ch > b.y) { if (shield) { blockHit(b); continue; } crash(); return; }
    }
    for (const c of coins) {
      if (Math.abs(c.x - (car.x + car.w / 2)) < 12 && Math.abs(c.y - (car.y + car.h / 2)) < 12) {
        c.got = true; coinPts += 10; runCoins += 10; save.coins += 10; store(); window.sfx?.coin();
        pops.push({ x: c.x - 6, y: c.y - 8, life: 34, txt: '+10' });
        for (let i = 0; i < 6; i++) parts.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.7) * 1.6, life: 16, c: '#FFE38A' });
      }
    }
    score = Math.floor(dist / 10) + coinPts;
    const lv = 1 + Math.floor(score / 300);
    if (lv > level) { level = lv; speed = Math.min(6.4, speed + 0.25); banner = { txt: 'Level ' + level, life: 90 }; window.sfx?.level(); }
    hudText();
  }

  function blockHit(o) {
    shield = 0; o.x = -100; shake = 6; window.sfx?.shield();
    pops.push({ x: car.x, y: car.y - 10, life: 40, txt: 'Shield used' });
    for (let i = 0; i < 12; i++) parts.push({ x: car.x + car.w, y: car.y + 4, vx: (Math.random() - 0.2) * 2, vy: -Math.random() * 1.6, life: 24, c: '#DDE7FF', g: 0.04 });
  }
  function crash() {
    state = 'over';
    score = Math.floor(dist / 10) + coinPts;
    shake = 14; window.sfx?.crash();
    for (let i = 0; i < 14; i++) parts.push({ x: car.x + car.w, y: car.y + 6, vx: (Math.random() - 0.3) * 2.4, vy: -Math.random() * 2, life: 30, c: i % 2 ? '#FF8A3D' : '#FFE38A' });
    if (score > best) { best = score; newBest = true; try { localStorage.setItem('nightdrive-best', best); } catch (e) { /* storage blocked */ } }
    hudText();
    const got = runCoins ? ` +${runCoins} coins.` : '';
    show(newBest ? `New best: ${score}!${got} Tap to drive again` : `Crashed at ${score}.${got} Tap to drive again`);
  }

  // ---------- drawing ----------
  const C = {
    sky1: '#071A55', sky2: '#0E2A8A', sky3: '#1B44D0', star: '#BFD0FF',
    mnt: '#0F2A86', mntFar: '#1638AE', snow: '#DDE6FF', hill: '#081C63', tea: '#0B3A5E', teaD: '#082C4A',
    road: '#0A143F', line: '#BFD0FF', edge: '#2453F0',
    car: '#3D68FF', carD: '#1A3FC4', glass: '#BFD0FF', wheel: '#05091F', hub: '#9AA8CC', light: '#FFE38A',
    cloud: 'rgba(191,208,255,0.10)', lamp: '#FFE38A'
  };
  Object.assign(BASE, C);
  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  function mountains(off, base, amp, col, snow) {
    const tri = (v, p) => 1 - Math.abs(((((v % p) + p) % p) / p) * 2 - 1);
    for (let x = 0; x < W; x++) {
      const wx = x + off;
      const hgt = amp * (0.62 * tri(wx, 150) + 0.38 * tri(wx + 41, 57));
      const top = Math.round(base - hgt);
      px(x, top, 1, H - top, col);
      if (snow && hgt > amp * 0.72) px(x, top, 1, Math.max(2, Math.round((hgt - amp * 0.72) * 0.5)), C.snow);
    }
  }
  function cloud(x, y, w) {
    const c = C.cloud;
    px(x + 4, y, w - 8, 3, c); px(x, y + 3, w, 4, c); px(x + 6, y - 2, w * 0.4, 2, c);
  }
  // rows of tea bushes, a nod to the gardens around Siliguri
  function tea(off) {
    const y0 = GROUND - 10, step = 9, o = ((off % step) + step) % step;
    px(0, y0 + 3, W, 7, C.teaD);
    for (let x = -o - step; x < W + step; x += step) { px(x, y0 + 1, 8, 3, C.tea); px(x + 1, y0, 6, 1, C.tea); }
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 3));
    // sky bands
    px(-4, -4, W + 8, 44 + DY, C.sky1); px(-4, 40 + DY, W + 8, 30, C.sky2); px(-4, 70 + DY, W + 8, 40, C.sky3);
    for (let y = 38 + DY; y < 42 + DY; y += 2) for (let x = (y % 4); x < W; x += 4) px(x, y, 1, 1, C.sky2);
    for (let y = 68 + DY; y < 72 + DY; y += 2) for (let x = (y % 4); x < W; x += 4) px(x, y, 1, 1, C.sky3);
    stars.forEach((s) => { if (Math.sin(t * 0.05 + s.p) > -0.3) px(s.x, s.y, 1, 1, C.star); });
    if (shoot) { const k = 26 - shoot.life; for (let i = 0; i < 8; i++) px(shoot.x - k * 2 + i * 2, shoot.y + k - i, 1, 1, i > 5 ? '#FFFFFF' : 'rgba(191,208,255,0.6)'); }
    if (save.map === 'sunrise') {
      // a big low sun behind the mountains
      const sx = phone ? W - 60 : W - 110, sy = 64 + Math.round(DY * 0.86);
      ctx.fillStyle = 'rgba(255,214,150,0.18)'; ctx.beginPath(); ctx.arc(sx, sy, 24, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFD58A'; ctx.beginPath(); ctx.arc(sx, sy, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFE9B8'; ctx.beginPath(); ctx.arc(sx - 3, sy - 3, 8, 0, 7); ctx.fill();
    } else if (save.map !== 'storm') {
      // moon (lower on tall phone screens)
      const my = 14 + Math.round(DY * 0.28), mx = phone ? W - 52 : 60;
      px(mx - 2, my - 2, 14, 14, 'rgba(238,242,255,0.08)');
      px(mx, my, 10, 10, '#EEF2FF'); px(mx - 1, my + 2, 12, 6, '#EEF2FF'); px(mx + 2, my - 1, 6, 12, '#EEF2FF');
      px(mx + 3, my + 2, 2, 2, '#C9D5FF'); px(mx + 6, my + 6, 2, 2, '#C9D5FF');
    }
    clouds.forEach((c) => cloud(c.x, c.y, c.w));
    mountains(scroll * 0.04 + 900, 86 + DY, 46 + DY * 0.25, C.mntFar, true);
    mountains(scroll * 0.1, 96 + DY, 34 + DY * 0.15, C.mnt, true);
    mountains(scroll * 0.3 + 500, 106 + DY, 12, C.hill, false);
    tea(scroll * 0.55);
    // lamp posts
    const lp = 90, lo = (scroll * 0.9) % lp;
    for (let x = -lo; x < W; x += lp) {
      px(x, 84 + DY, 2, 28, '#13268A'); px(x - 4, 84 + DY, 8, 2, '#13268A'); px(x - 4, 86 + DY, 3, 2, C.lamp);
      if (save.map === 'sunrise') continue;
      ctx.fillStyle = 'rgba(255,227,138,0.07)'; ctx.beginPath(); ctx.moveTo(x - 4, 88 + DY); ctx.lineTo(x - 14, GROUND); ctx.lineTo(x + 6, GROUND); ctx.closePath(); ctx.fill();
    }
    // road
    px(0, GROUND, W, H - GROUND, C.road); px(0, GROUND, W, 2, C.edge);
    const dl = 26, d0 = scroll % dl;
    for (let x = -d0; x < W; x += dl) px(x, GROUND + 14, 12, 2, C.line);
    // coins
    coins.forEach((c) => {
      const s = Math.abs(Math.sin(t * 0.12 + c.x * 0.05));
      const w = Math.max(2, Math.round(8 * s));
      px(c.x - w / 2, c.y - 4, w, 8, '#FFD34D'); px(c.x - w / 2 + 1, c.y - 3, Math.max(1, w - 2), 1, '#FFF1B0');
    });
    // birds
    birds.forEach((b) => {
      const up = Math.floor(t / 7 + b.ph) % 2;
      px(b.x + 3, b.y + 2, 5, 2, '#E8EEFF'); px(b.x + 8, b.y + 1, 2, 2, '#E8EEFF'); px(b.x + 10, b.y + 2, 1, 1, '#FFB347');
      if (up) { px(b.x, b.y, 3, 1, '#E8EEFF'); px(b.x + 2, b.y + 1, 2, 1, '#E8EEFF'); } else { px(b.x, b.y + 4, 3, 1, '#E8EEFF'); px(b.x + 2, b.y + 3, 2, 1, '#E8EEFF'); }
    });
    // obstacles
    obs.forEach((o) => {
      const y = GROUND - o.h;
      if (o.k === 'cone') { px(o.x + 3, y, 2, 2, '#FF8A3D'); px(o.x + 2, y + 2, 4, 3, '#FF8A3D'); px(o.x + 2, y + 5, 4, 2, '#FFFFFF'); px(o.x + 1, y + 7, 6, 2, '#FF8A3D'); px(o.x, y + 9, 8, 2, '#C2561A'); }
      else if (o.k === 'drum') { px(o.x, y, o.w, o.h, '#E04848'); px(o.x, y + 3, o.w, 1, '#8E1F1F'); px(o.x, y + 9, o.w, 1, '#8E1F1F'); px(o.x + 2, y + 1, 2, 10, '#FF8A8A'); }
      else { // cow
        px(o.x + 2, y + 4, 14, 6, '#F4F4F4'); px(o.x + 5, y + 5, 3, 2, '#222'); px(o.x + 11, y + 6, 3, 3, '#222');
        px(o.x + 15, y + 2, 5, 4, '#F4F4F4'); px(o.x + 18, y + 3, 1, 1, '#222'); px(o.x + 15, y + 1, 1, 1, '#C9A36B'); px(o.x + 19, y + 1, 1, 1, '#C9A36B');
        px(o.x + 3, y + 10, 2, 4, '#DDD'); px(o.x + 13, y + 10, 2, 4, '#DDD'); px(o.x, y + 5, 2, 1, '#DDD');
      }
    });
    // particles
    parts.forEach((p) => px(p.x, p.y, 1, 1, p.c));
    // car
    const bump = car.on && state === 'run' && Math.floor(t / 6) % 2 ? 1 : 0;
    if (save.map !== 'sunrise') px(car.x + 26, car.y + 5 - bump, 30, 3, 'rgba(255,227,138,0.18)');
    drawCar(save.car, car.x, car.y, bump, Math.floor(dist / 4) % 2);
    if (shield) { ctx.strokeStyle = `rgba(191,208,255,${0.35 + 0.2 * Math.sin(t * 0.15)})`; ctx.strokeRect(Math.round(car.x) - 2.5, Math.round(car.y) - 4.5, car.w + 5, car.h + 7); }
    if (!car.on && car.y < GROUND - car.h - 2) px(car.x + 6, GROUND + 3, 14, 2, 'rgba(0,0,0,0.25)');
    // snow falls in front of everything
    if (save.map === 'snow') flakes.forEach((k) => px(k.x, k.y, 1, 1, 'rgba(255,255,255,0.85)'));
    if (save.map === 'storm') {
      drops.forEach((d) => { for (let i = 0; i < d.l; i++) px(d.x - i * 0.4, d.y + i, 1, 1, 'rgba(170,195,235,0.55)'); });
      if (bolt) { ctx.strokeStyle = '#F4F7FF'; ctx.lineWidth = 1.5; ctx.beginPath(); bolt.pts.forEach(([a, c], i) => (i ? ctx.lineTo(a, c) : ctx.moveTo(a, c))); ctx.stroke(); }
      if (flash > 0) { ctx.fillStyle = `rgba(220,230,255,${Math.min(0.45, flash / 14 * 0.45)})`; ctx.fillRect(-4, -4, W + 8, H + 8); }
    }
    // floating +10 and level banner
    ctx.font = 'bold 8px monospace'; ctx.textBaseline = 'top';
    pops.forEach((p) => { ctx.fillStyle = `rgba(255,227,138,${Math.min(1, p.life / 20)})`; ctx.fillText(p.txt, Math.round(p.x), Math.round(p.y)); });
    if (banner) {
      ctx.font = 'bold 12px monospace'; const tw = ctx.measureText(banner.txt).width;
      const a = Math.min(1, banner.life / 25);
      ctx.fillStyle = `rgba(7,26,85,${0.7 * a})`; ctx.fillRect(Math.round(W / 2 - tw / 2 - 8), 26 + Math.round(DY * 0.25), Math.round(tw + 16), 18);
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillText(banner.txt, Math.round(W / 2 - tw / 2), 29 + Math.round(DY * 0.25));
    }
    ctx.restore();
  }

  // cars are 26 x 13 pixels; wheels sit on y + 9 .. y + 13
  function drawCar(id, x, y, bump, spin) {
    const b = bump, wheels = (xs, s = 5) => xs.forEach((wx) => { px(wx, y + 9, s, 4, C.wheel); px(wx + 1 + spin, y + 10, 2, 2, C.hub); });
    if (id === 'taxi') {
      px(x + 10, y - 3 - b, 6, 2, '#FFF3C4'); px(x + 11, y - 2 - b, 4, 1, '#1E1E1E');
      px(x + 5, y - 1 - b, 15, 6, '#E0A100'); px(x + 7, y - b, 5, 4, C.glass); px(x + 13, y - b, 5, 4, C.glass);
      px(x, y + 5 - b, 26, 5, '#FFC93C'); px(x, y + 9 - b, 26, 1, '#B88200');
      for (let i = 0; i < 26; i += 4) px(x + i, y + 7 - b, 2, 1, '#1E1E1E');
      px(x + 24, y + 6 - b, 2, 2, C.light); px(x, y + 6 - b, 1, 2, '#FF5A5A');
      wheels([x + 4, x + 18]);
    } else if (id === 'jeep') {
      px(x + 4, y - 2 - b, 15, 1, '#244F32'); px(x + 4, y - 1 - b, 2, 6, '#244F32'); px(x + 17, y - 1 - b, 2, 6, '#244F32');
      px(x + 7, y - b, 4, 4, C.glass); px(x + 12, y - b, 4, 4, C.glass);
      px(x, y + 4 - b, 26, 6, '#4E9A5E'); px(x, y + 9 - b, 26, 1, '#2F6B3C'); px(x + 2, y + 6 - b, 22, 1, '#3D8250');
      px(x - 2, y + 3 - b, 3, 6, C.wheel); px(x - 1, y + 5 - b, 1, 2, C.hub);
      px(x + 24, y + 5 - b, 2, 2, C.light); px(x + 25, y + 8 - b, 2, 1, '#9AA8CC');
      wheels([x + 3, x + 18], 6);
    } else if (id === 'bike') {
      // a small scooty with a rider in a yellow helmet
      px(x + 9, y - 6 - b, 5, 4, '#FFD34D'); px(x + 12, y - 5 - b, 2, 2, C.glass);
      px(x + 8, y - 2 - b, 5, 5, '#2453F0'); px(x + 12, y - b, 5, 2, '#2453F0'); px(x + 7, y + 3 - b, 4, 3, '#1A3FC4');
      px(x + 3, y + 5 - b, 16, 3, '#E04848'); px(x + 16, y + 2 - b, 4, 6, '#E04848'); px(x + 4, y + 4 - b, 6, 1, '#222');
      px(x + 18, y + 1 - b, 2, 2, '#9AA8CC'); px(x + 20, y + 4 - b, 2, 2, C.light); px(x, y + 7 - b, 4, 1, '#9AA8CC');
      [x + 2, x + 17].forEach((wx) => { px(wx, y + 8, 6, 5, C.wheel); px(wx + 2 + spin, y + 10, 2, 2, C.hub); });
    } else if (id === 'train') {
      px(x, y - 1 - b, 10, 11, '#1D3FA8'); px(x - 1, y - 2 - b, 12, 2, '#13286E'); px(x + 2, y + 1 - b, 5, 3, C.glass);
      px(x + 10, y + 3 - b, 14, 7, '#2E5BD8'); px(x + 10, y + 3 - b, 14, 1, '#6E8DFF'); px(x + 12, y + 6 - b, 12, 1, '#FFD34D');
      px(x + 19, y - 2 - b, 3, 5, '#20242E'); px(x + 18, y - 3 - b, 5, 1, '#20242E'); px(x + 14, y + 1 - b, 3, 2, '#FFD34D');
      px(x + 24, y + 4 - b, 2, 2, C.light); px(x + 24, y + 8 - b, 3, 2, '#E04848');
      [x + 2, x + 10, x + 18].forEach((wx) => { px(wx, y + 9, 5, 4, '#B23A3A'); px(wx + 1 + spin, y + 10, 2, 2, '#FFD9D9'); });
      px(x + 3, y + 10, 18, 1, '#9AA8CC');
    } else {
      px(x + 6, y - b, 13, 5, C.carD); px(x + 8, y + 1 - b, 4, 3, C.glass); px(x + 13, y + 1 - b, 4, 3, C.glass);
      px(x, y + 5 - b, 26, 5, C.car); px(x, y + 9 - b, 26, 1, C.carD);
      px(x + 24, y + 6 - b, 2, 2, C.light); px(x, y + 6 - b, 1, 2, '#FF5A5A');
      wheels([x + 4, x + 18]);
    }
  }
  // small pictures for the garage
  function carPreview(cvs, id) {
    cvs.width = 34; cvs.height = 20; const keep = ctx; ctx = cvs.getContext('2d');
    px(0, 0, 34, 20, '#0E2A8A'); px(0, 17, 34, 3, '#0A143F'); px(0, 17, 34, 1, '#2453F0');
    drawCar(id, 4, 4, 0, 0); ctx = keep;
  }
  function mapPreview(cvs, id) {
    cvs.width = 64; cvs.height = 36; const keep = ctx; ctx = cvs.getContext('2d');
    const old = Object.assign({}, C); Object.assign(C, BASE, PAL[id]);
    px(0, 0, 64, 12, C.sky1); px(0, 12, 64, 8, C.sky2); px(0, 20, 64, 8, C.sky3);
    if (id === 'sunrise') { ctx.fillStyle = '#FFD58A'; ctx.beginPath(); ctx.arc(44, 22, 6, 0, 7); ctx.fill(); }
    else if (id === 'storm') {
      [[6, 3, 20], [28, 5, 24], [50, 2, 14]].forEach(([a, c, w]) => { px(a, c, w, 3, 'rgba(95,110,140,0.9)'); px(a + 3, c - 1, w - 6, 1, 'rgba(95,110,140,0.9)'); });
      ctx.strokeStyle = '#F4F7FF'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(40.5, 7); ctx.lineTo(37.5, 12); ctx.lineTo(41.5, 15); ctx.lineTo(38.5, 21); ctx.stroke();
    } else { [[6, 3], [19, 7], [31, 2], [55, 9], [12, 11]].forEach(([a, c]) => px(a, c, 1, 1, C.star)); px(46, 3, 5, 5, '#EEF2FF'); }
    const tri = (v, p) => 1 - Math.abs(((v % p) / p) * 2 - 1);
    for (let x = 0; x < 64; x++) {
      const h1 = 14 * tri(x + 9, 40), h2 = 8 * tri(x + 23, 26);
      px(x, 26 - h1, 1, h1 + 4, C.mntFar); if (h1 > 10) px(x, 26 - h1, 1, 2, C.snow);
      px(x, 28 - h2, 1, h2 + 2, C.mnt);
    }
    px(0, 27, 64, 3, C.teaD); for (let x = 0; x < 64; x += 5) px(x, 26, 4, 2, C.tea);
    px(0, 30, 64, 6, C.road); px(0, 30, 64, 1, C.edge); for (let x = 2; x < 64; x += 10) px(x, 33, 5, 1, C.line);
    if (id === 'storm') for (let i = 0; i < 26; i++) px((i * 23) % 64, (i * 13) % 34, 1, 2, 'rgba(170,195,235,0.7)');
    if (id === 'snow') [[4, 6], [14, 18], [27, 10], [38, 22], [50, 14], [58, 4], [21, 31], [45, 33], [9, 25]].forEach(([a, c]) => px(a, c, 1, 1, '#FFFFFF'));
    Object.assign(C, old); ctx = keep;
  }

  function loop(now) {
    const f = Math.min(3, (now - (last || now)) / 16.67); last = now;
    update(f); draw();
    raf = requestAnimationFrame(loop);
  }

  // site.js loads this file the first time someone presses Play, then calls open()
  window.nightDrive = { open };
})();
