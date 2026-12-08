/* Night Drive: a tiny pixel tap game. Tap, click, Space or Up to jump.
   Opens from any [data-play] button. */
(function () {
  // wide screen on laptops, taller screen on phones; GROUND is the road line
  let W = 360, H = 140, GROUND = 112, DY = 0;
  function size() {
    const phone = innerWidth < 600;
    W = phone ? 210 : 360; H = 140;
    if (phone && dlg) {
      // fill the whole game area on phones
      const r = dlg.querySelector('.game-screen').getBoundingClientRect();
      H = Math.max(200, Math.min(460, Math.round(W * r.height / Math.max(1, r.width))));
      dlg.querySelector('.game-help').textContent = 'Tap anywhere to jump. Hold for a higher jump.';
    } else if (dlg) {
      dlg.querySelector('.game-help').textContent = 'Click anywhere in the game, or press Space or the Up arrow to jump. Hold for a higher jump.';
    }
    GROUND = H - 28; DY = GROUND - 112;
    if (cv) { cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false; }
    stars = Array.from({ length: phone ? 46 : 34 }, () => ({ x: Math.random() * W, y: Math.random() * (60 + DY), p: Math.random() * 6 }));
  }
  let dlg, cv, ctx, hud, msg, raf = 0, state = 'ready', last = 0;
  let car, obs, coins, speed, dist, score, coinPts = 0, best = 0, spawnIn, coinIn, t, holding = false, scroll = 0;

  try { best = +localStorage.getItem('nightdrive-best') || 0; } catch (e) { best = 0; }

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'game';
    dlg.setAttribute('aria-labelledby', 'game-title');
    dlg.innerHTML = `
      <div class="game-top">
        <div><h2 id="game-title">Night drive</h2><p>Jump the cones and cows, grab the coins.</p></div>
        <button class="game-x" type="button" aria-label="Close the game"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
      </div>
      <div class="game-screen">
        <canvas aria-label="Game screen"></canvas>
        <p class="game-hud" aria-live="off"></p>
        <p class="game-msg"></p>
      </div>
      <p class="game-help">Tap the screen, or press Space or the Up arrow to jump. Hold for a higher jump.</p>`;
    document.body.appendChild(dlg);
    cv = dlg.querySelector('canvas'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    hud = dlg.querySelector('.game-hud'); msg = dlg.querySelector('.game-msg');
    dlg.querySelector('.game-x').addEventListener('click', close);
    dlg.addEventListener('close', stop);
    // tap anywhere on the game panel (or the dimmed area around it) to jump; only the X closes it
    dlg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.game-x')) return;
      e.preventDefault(); press();
    });
    dlg.addEventListener('cancel', () => {}); // Esc still closes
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
    loop(performance.now());
  }
  function close() { dlg.close(); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function show(text) { msg.textContent = text; msg.hidden = !text; }

  function reset() {
    car = { x: 34, y: GROUND - 12, vy: 0, w: 26, h: 12, on: true };
    obs = []; coins = []; speed = 2.3; dist = 0; score = 0; coinPts = 0; spawnIn = 120; coinIn = 200; t = 0;
    hudText();
  }
  function hudText() { hud.textContent = `Score ${score}   Best ${best}`; }

  function press() {
    holding = true;
    if (state === 'ready' || state === 'over') { reset(); state = 'run'; show(''); jump(); return; }
    if (state === 'paused') { state = 'run'; show(''); return; }
    jump();
  }
  function jump() { if (car.on) { car.vy = -3.7; car.on = false; } }

  function spawn() {
    const r = Math.random();
    if (r < 0.5) obs.push({ k: 'cone', x: W + 4, w: 8, h: 11 });
    else if (r < 0.75) obs.push({ k: 'cone', x: W + 4, w: 8, h: 11 }, { k: 'cone', x: W + 14, w: 8, h: 11 });
    else if (r < 0.9 || dist < 600) obs.push({ k: 'drum', x: W + 4, w: 10, h: 13 });
    else obs.push({ k: 'cow', x: W + 4, w: 20, h: 14 });
    spawnIn = 95 + Math.random() * 130 + speed * 14;
  }

  function update(f) {
    t += f;
    if (state !== 'run') return;
    speed = Math.min(6.2, speed + 0.0009 * f);
    const dx = speed * f;
    dist += dx; scroll += dx;
    // car physics (holding the button gives a higher jump)
    const g = holding && car.vy < 0 ? 0.13 : 0.24;
    car.vy += g * f; car.y += car.vy * f;
    if (car.y >= GROUND - car.h) { car.y = GROUND - car.h; car.vy = 0; car.on = true; }
    spawnIn -= dx; if (spawnIn <= 0) spawn();
    coinIn -= dx;
    if (coinIn <= 0) { coins.push({ x: W + 6, y: GROUND - 34 - Math.random() * 26, got: false }); coinIn = 160 + Math.random() * 220; }
    obs.forEach((o) => { o.x -= dx; }); obs = obs.filter((o) => o.x > -30);
    coins.forEach((c) => { c.x -= dx; }); coins = coins.filter((c) => c.x > -10 && !c.got);
    const cx = car.x + 3, cy = car.y + 2, cw = car.w - 6, ch = car.h - 3;
    for (const o of obs) {
      const oy = GROUND - o.h;
      if (cx < o.x + o.w - 2 && cx + cw > o.x + 2 && cy < oy + o.h && cy + ch > oy + 2) { crash(); return; }
    }
    for (const c of coins) {
      if (Math.abs(c.x - (car.x + car.w / 2)) < 12 && Math.abs(c.y - (car.y + car.h / 2)) < 12) { c.got = true; coinPts += 10; }
    }
    score = Math.floor(dist / 10) + coinPts;
    hudText();
  }

  function crash() {
    state = 'over';
    score = Math.floor(dist / 10) + coinPts;
    if (score > best) { best = score; try { localStorage.setItem('nightdrive-best', best); } catch (e) { /* storage blocked */ } }
    hudText();
    show(`Crashed at ${score}. Tap to drive again`);
  }

  // ---------- drawing ----------
  const C = {
    sky1: '#071A55', sky2: '#0E2A8A', sky3: '#1B44D0', star: '#BFD0FF',
    mnt: '#0F2A86', mntFar: '#1638AE', snow: '#DDE6FF', hill: '#081C63', road: '#0A143F', line: '#BFD0FF', edge: '#2453F0',
    car: '#3D68FF', carD: '#1A3FC4', glass: '#BFD0FF', wheel: '#05091F', hub: '#9AA8CC', light: '#FFE38A'
  };
  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  let stars = [];
  function mountains(off, base, amp, col, snow) {
    for (let x = 0; x < W; x++) {
      const wx = x + off;
      const tri = (v, p) => 1 - Math.abs(((((v % p) + p) % p) / p) * 2 - 1);
      const hgt = amp * (0.62 * tri(wx, 150) + 0.38 * tri(wx + 41, 57));
      const top = Math.round(base - hgt);
      px(x, top, 1, H - top, col);
      if (snow && hgt > amp * 0.72) px(x, top, 1, Math.max(2, Math.round((hgt - amp * 0.72) * 0.5)), C.snow);
    }
  }
  function draw() {
    // sky bands
    px(0, 0, W, 40 + DY, C.sky1); px(0, 40 + DY, W, 30, C.sky2); px(0, 70 + DY, W, 40, C.sky3);
    for (let y = 38 + DY; y < 42 + DY; y += 2) for (let x = (y % 4); x < W; x += 4) px(x, y, 1, 1, C.sky2);
    for (let y = 68 + DY; y < 72 + DY; y += 2) for (let x = (y % 4); x < W; x += 4) px(x, y, 1, 1, C.sky3);
    stars.forEach((s) => { if (Math.sin(t * 0.05 + s.p) > -0.3) px(s.x, s.y, 1, 1, C.star); });
    // moon
    px(60, 14, 8, 8, '#EEF2FF'); px(59, 16, 10, 4, '#EEF2FF'); px(62, 15, 2, 2, '#C9D5FF');
    mountains(scroll * 0.04 + 900, 86 + DY, 46 + DY * 0.25, C.mntFar, true);
    mountains(scroll * 0.1, 96 + DY, 34 + DY * 0.15, C.mnt, true);
    mountains(scroll * 0.3 + 500, 108 + DY, 12, C.hill, false);
    // lamp posts
    const lp = 90, lo = (scroll * 0.9) % lp;
    for (let x = -lo; x < W; x += lp) { px(x, 84 + DY, 2, 28, '#13268A'); px(x - 4, 84 + DY, 8, 2, '#13268A'); px(x - 4, 86 + DY, 3, 2, C.light); }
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
    // car
    const x = car.x, y = car.y, bump = car.on && state === 'run' && Math.floor(t / 6) % 2 ? 1 : 0;
    px(x + 26, y + 5 - bump, 30, 3, 'rgba(255,227,138,0.18)');
    px(x + 6, y - bump, 13, 5, C.carD); px(x + 8, y + 1 - bump, 4, 3, C.glass); px(x + 13, y + 1 - bump, 4, 3, C.glass);
    px(x, y + 5 - bump, 26, 5, C.car); px(x, y + 9 - bump, 26, 1, C.carD);
    px(x + 24, y + 6 - bump, 2, 2, C.light); px(x, y + 6 - bump, 1, 2, '#FF5A5A');
    const spin = Math.floor(dist / 4) % 2;
    [x + 4, x + 18].forEach((wx) => { px(wx, y + 9, 5, 4, C.wheel); px(wx + 1 + spin, y + 10, 2, 2, C.hub); });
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
