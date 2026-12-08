/* Night Drive: a small pixel tap game. Tap, click, Space or Up to jump (tap again in the air for a double jump).
   Opens from any [data-play] button. */
(function () {
  // wide screen on laptops, taller screen on phones; GROUND is the road line
  let W = 360, H = 140, GROUND = 112, DY = 0, phone = false;
  let dlg, cv, ctx, hud, msg, raf = 0, state = 'ready', last = 0;
  let car, obs, coins, birds, parts, pops, clouds = [], stars = [], shoot = null;
  let speed, dist, score, coinPts = 0, best = 0, spawnIn, coinIn, birdIn, t, holding = false, scroll = 0;
  let level = 1, banner = null, shake = 0, newBest = false;

  try { best = +localStorage.getItem('nightdrive-best') || 0; } catch (e) { best = 0; }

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
    clouds = Array.from({ length: phone ? 5 : 3 }, (_, i) => ({ x: Math.random() * (W + 80), y: 12 + Math.random() * (30 + DY * 0.6), w: 18 + Math.random() * 20, s: 0.05 + Math.random() * 0.06 }));
  }

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'game';
    dlg.setAttribute('aria-labelledby', 'game-title');
    dlg.innerHTML = `
      <div class="game-top">
        <div><h2 id="game-title">Night drive</h2><p>Jump the cones and cows, dodge the birds, grab the coins.</p></div>
        <button class="game-x" type="button" aria-label="Close the game"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
      </div>
      <div class="game-screen">
        <canvas aria-label="Game screen"></canvas>
        <p class="game-hud" aria-live="off"></p>
        <p class="game-msg"></p>
      </div>
      <p class="game-help"></p>`;
    document.body.appendChild(dlg);
    cv = dlg.querySelector('canvas'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    hud = dlg.querySelector('.game-hud'); msg = dlg.querySelector('.game-msg');
    dlg.querySelector('.game-x').addEventListener('click', close);
    dlg.addEventListener('close', stop);
    // tap anywhere on the game panel to jump; only the X (or Esc) closes it
    dlg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.game-x')) return;
      e.preventDefault(); press();
    });
    addEventListener('pointerup', () => { holding = false; });
    addEventListener('keydown', (e) => {
      if (!dlg.open) return;
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); if (!e.repeat) press(); }
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') holding = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') { state = 'paused'; show('Paused. Tap to keep driving.'); } });
  }

  function open() {
    if (!dlg) build();
    dlg.showModal();
    size();
    reset(); state = 'ready'; show('Tap to start');
    last = 0; loop(performance.now());
  }
  function close() { dlg.close(); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function show(text) { msg.textContent = text; msg.hidden = !text; }

  function reset() {
    car = { x: phone ? 26 : 34, y: GROUND - 12, vy: 0, w: 26, h: 12, on: true, jumps: 2 };
    obs = []; coins = []; birds = []; parts = []; pops = [];
    speed = 2.3; dist = 0; score = 0; coinPts = 0; spawnIn = 120; coinIn = 200; birdIn = 900; t = 0;
    level = 1; banner = null; shake = 0; newBest = false;
    hudText();
  }
  function hudText() { hud.textContent = `Score ${score}   Best ${best}`; }

  function press() {
    holding = true;
    if (state === 'ready' || state === 'over') { reset(); state = 'run'; show(''); window.sfx?.start(); jump(); return; }
    if (state === 'paused') { state = 'run'; show(''); return; }
    jump();
  }
  function jump() {
    if (car.jumps <= 0) return;
    const second = !car.on;
    car.vy = second ? -3.2 : -3.7; car.on = false; car.jumps--;
    window.sfx?.jump(second);
    puff(car.x + 4, car.y + car.h, second ? '#BFD0FF' : '#3A4A80', second ? 6 : 4);
  }
  function puff(x, y, col, n) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: -0.6 - Math.random() * 1.2, vy: -Math.random() * 0.9, life: 18 + Math.random() * 10, c: col });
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
    parts.forEach((p) => { p.x += p.vx * f; p.y += p.vy * f; p.vy += 0.04 * f; p.life -= f; }); parts = parts.filter((p) => p.life > 0);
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
      car.y = GROUND - car.h; car.vy = 0; car.on = true; car.jumps = 2;
    }
    spawnIn -= dx; if (spawnIn <= 0) spawn();
    coinIn -= dx;
    if (coinIn <= 0) { coins.push({ x: W + 6, y: GROUND - 30 - Math.random() * 34, got: false }); coinIn = 150 + Math.random() * 200; }
    // birds fly at jumping height once you have driven a while
    if (dist > 1400) {
      birdIn -= dx;
      if (birdIn <= 0) { birds.push({ x: W + 8, y: GROUND - 30 - Math.random() * 14, ph: Math.random() * 6 }); birdIn = 500 + Math.random() * 600; }
    }
    obs.forEach((o) => { o.x -= dx; }); obs = obs.filter((o) => o.x > -30);
    coins.forEach((c) => { c.x -= dx; }); coins = coins.filter((c) => c.x > -10 && !c.got);
    birds.forEach((b) => { b.x -= dx + 0.6 * f; b.y += Math.sin(t * 0.08 + b.ph) * 0.15 * f; }); birds = birds.filter((b) => b.x > -20);

    const cx = car.x + 3, cy = car.y + 2, cw = car.w - 6, ch = car.h - 3;
    for (const o of obs) {
      const oy = GROUND - o.h;
      if (cx < o.x + o.w - 2 && cx + cw > o.x + 2 && cy < oy + o.h && cy + ch > oy + 2) { crash(); return; }
    }
    for (const b of birds) {
      if (cx < b.x + 9 && cx + cw > b.x + 1 && cy < b.y + 5 && cy + ch > b.y) { crash(); return; }
    }
    for (const c of coins) {
      if (Math.abs(c.x - (car.x + car.w / 2)) < 12 && Math.abs(c.y - (car.y + car.h / 2)) < 12) {
        c.got = true; coinPts += 10; window.sfx?.coin();
        pops.push({ x: c.x - 6, y: c.y - 8, life: 34, txt: '+10' });
        for (let i = 0; i < 6; i++) parts.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.7) * 1.6, life: 16, c: '#FFE38A' });
      }
    }
    score = Math.floor(dist / 10) + coinPts;
    const lv = 1 + Math.floor(score / 300);
    if (lv > level) { level = lv; speed = Math.min(6.4, speed + 0.25); banner = { txt: 'Level ' + level, life: 90 }; window.sfx?.level(); }
    hudText();
  }

  function crash() {
    state = 'over';
    score = Math.floor(dist / 10) + coinPts;
    shake = 14; window.sfx?.crash();
    for (let i = 0; i < 14; i++) parts.push({ x: car.x + car.w, y: car.y + 6, vx: (Math.random() - 0.3) * 2.4, vy: -Math.random() * 2, life: 30, c: i % 2 ? '#FF8A3D' : '#FFE38A' });
    if (score > best) { best = score; newBest = true; try { localStorage.setItem('nightdrive-best', best); } catch (e) { /* storage blocked */ } }
    hudText();
    show(newBest ? `New best: ${score}! Tap to drive again` : `Crashed at ${score}. Tap to drive again`);
  }

  // ---------- drawing ----------
  const C = {
    sky1: '#071A55', sky2: '#0E2A8A', sky3: '#1B44D0', star: '#BFD0FF',
    mnt: '#0F2A86', mntFar: '#1638AE', snow: '#DDE6FF', hill: '#081C63', tea: '#0B3A5E', teaD: '#082C4A',
    road: '#0A143F', line: '#BFD0FF', edge: '#2453F0',
    car: '#3D68FF', carD: '#1A3FC4', glass: '#BFD0FF', wheel: '#05091F', hub: '#9AA8CC', light: '#FFE38A'
  };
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
    const c = 'rgba(191,208,255,0.10)';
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
    // moon (lower on tall phone screens)
    const my = 14 + Math.round(DY * 0.28), mx = phone ? W - 52 : 60;
    px(mx - 2, my - 2, 14, 14, 'rgba(238,242,255,0.08)');
    px(mx, my, 10, 10, '#EEF2FF'); px(mx - 1, my + 2, 12, 6, '#EEF2FF'); px(mx + 2, my - 1, 6, 12, '#EEF2FF');
    px(mx + 3, my + 2, 2, 2, '#C9D5FF'); px(mx + 6, my + 6, 2, 2, '#C9D5FF');
    clouds.forEach((c) => cloud(c.x, c.y, c.w));
    mountains(scroll * 0.04 + 900, 86 + DY, 46 + DY * 0.25, C.mntFar, true);
    mountains(scroll * 0.1, 96 + DY, 34 + DY * 0.15, C.mnt, true);
    mountains(scroll * 0.3 + 500, 106 + DY, 12, C.hill, false);
    tea(scroll * 0.55);
    // lamp posts
    const lp = 90, lo = (scroll * 0.9) % lp;
    for (let x = -lo; x < W; x += lp) {
      px(x, 84 + DY, 2, 28, '#13268A'); px(x - 4, 84 + DY, 8, 2, '#13268A'); px(x - 4, 86 + DY, 3, 2, C.light);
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
    const x = car.x, y = car.y, bump = car.on && state === 'run' && Math.floor(t / 6) % 2 ? 1 : 0;
    px(x + 26, y + 5 - bump, 30, 3, 'rgba(255,227,138,0.18)');
    px(x + 6, y - bump, 13, 5, C.carD); px(x + 8, y + 1 - bump, 4, 3, C.glass); px(x + 13, y + 1 - bump, 4, 3, C.glass);
    px(x, y + 5 - bump, 26, 5, C.car); px(x, y + 9 - bump, 26, 1, C.carD);
    px(x + 24, y + 6 - bump, 2, 2, C.light); px(x, y + 6 - bump, 1, 2, '#FF5A5A');
    const spin = Math.floor(dist / 4) % 2;
    [x + 4, x + 18].forEach((wx) => { px(wx, y + 9, 5, 4, C.wheel); px(wx + 1 + spin, y + 10, 2, 2, C.hub); });
    if (!car.on && car.y < GROUND - car.h - 2) px(x + 6, GROUND + 3, 14, 2, 'rgba(0,0,0,0.25)');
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

  function loop(now) {
    const f = Math.min(3, (now - (last || now)) / 16.67); last = now;
    update(f); draw();
    raf = requestAnimationFrame(loop);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-play]');
    if (!b) return;
    e.preventDefault();
    if (window.closeMenu) window.closeMenu();
    open();
  });
})();
