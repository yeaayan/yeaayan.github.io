/* Home hero: a hand of project cards in real 3D (Three.js).
   Click a card to pick it, click it again to open it. Drag, swipe, arrow keys
   or the arrows under the hand also flip through. */
let THREE;

const stage = document.querySelector('[data-hand]');
const caption = document.querySelector('[data-hand-caption]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function start() {
  // only on a very slow (2G) or data-saving connection, skip the 3D library and show the light flat hand instead
  const net = navigator.connection;
  if (net && (net.saveData || net.effectiveType === '2g' || net.effectiveType === 'slow-2g')) throw new Error('very slow connection, using the flat hand');
  THREE = await import('three');
  const { ready, drawCard, drawBack } = window.cardKit;
  const CARDS = window.CARDS;
  await ready;
  if (window.__noHand) return;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.6, 15);
  camera.lookAt(0, -0.2, 0);

  const world = new THREE.Group(); scene.add(world);
  const hand = new THREE.Group(); world.add(hand);
  const mirror = new THREE.Group(); world.add(mirror);

  const CW = 2.5, CH = 3.5;
  const geo = new THREE.PlaneGeometry(CW, CH);
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const tex = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };

  // ---- soft round sprite (used for shadows and the floating lights) ----
  function blob(color, inner = 0, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); const g = x.createRadialGradient(size / 2, size / 2, inner, size / 2, size / 2, size / 2);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size); return tex(c);
  }
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 330;
  const sx = sc.getContext('2d'); sx.filter = 'blur(16px)'; sx.fillStyle = 'rgb(3,10,45)';
  sx.beginPath(); sx.roundRect(40, 40, 176, 250, 18); sx.fill();
  const shadowTex = tex(sc);
  const shadowGeo = new THREE.PlaneGeometry(CW * 1.45, CH * 1.32);

  // floating lights far behind the cards, for depth
  const lights = new THREE.Group(); scene.add(lights);
  const lightTex = blob('rgba(170,200,255,0.9)', 0);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const floaters = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lightTex, transparent: true, depthWrite: false, opacity: rnd(0.08, 0.22), blending: THREE.AdditiveBlending }));
    const s = rnd(0.6, 2.6); m.scale.setScalar(s);
    m.position.set(rnd(-12, 12), rnd(-5, 6), rnd(-9, -3));
    m.userData = { ox: m.position.x, oy: m.position.y, sp: rnd(0.15, 0.45), ph: rnd(0, 6.28) };
    lights.add(m); return m;
  });

  const backTex = tex(drawBack());
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, alphaTest: 0.5 });

  // gentle light band that moves with the tilt (same for every card)
  const sheen = (u) => (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uTilt; uniform float uGlow;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 q = vMapUv;
        float d = (q.x * 0.9 + (1.0 - q.y) * 0.55) - (0.62 + uTilt.x * 0.55 - uTilt.y * 0.35);
        diffuseColor.rgb += exp(-d * d * 26.0) * (0.035 + 0.06 * uGlow);`);
  };
  // reflection: fades out with distance below the floor
  const fade = (u) => (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWY; uniform float uFloor; uniform float uLen;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        diffuseColor.a *= 0.26 * smoothstep(uFloor - uLen, uFloor, vWY);`);
  };

  const n = CARDS.length;
  const floorU = { uFloor: { value: -3 }, uLen: { value: 2.6 } };
  const cards = CARDS.map((data, i) => {
    const u = { uTilt: { value: new THREE.Vector2() }, uGlow: { value: 0 } };
    const map = tex(drawCard(data, i, n));
    const mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 });
    mat.onBeforeCompile = sheen(u); mat.customProgramCacheKey = () => 'card-sheen';
    const g = new THREE.Group();
    const front = new THREE.Mesh(geo, mat);
    const back = new THREE.Mesh(geo, backMat); back.rotation.y = Math.PI; back.position.z = -0.004;
    const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.34 }));
    shadow.position.set(0.14, -0.2, -0.035); shadow.renderOrder = -1;
    g.add(shadow, back, front);
    front.userData.index = i;
    hand.add(g);
    // mirrored copy for the glossy floor
    const rmat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    rmat.onBeforeCompile = fade(floorU); rmat.customProgramCacheKey = () => 'card-reflect';
    const rg = new THREE.Group(); const rf = new THREE.Mesh(geo, rmat); rg.add(rf); mirror.add(rg);
    const st = { x: 0, y: 0, z: 0, rz: 0, ry: Math.PI, rx: 0, s: 1, lift: 0 };
    return { data, g, rg, rf, front, shadow, u, cur: { ...st }, tgt: { ...st }, dealAt: 0, flipAt: 0 };
  });

  // ---------- layout ----------
  let W = 1, H = 1; const view = { w: 1, h: 1 }; let L = {};
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
    camera.aspect = W / H; camera.updateProjectionMatrix();
    view.h = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    view.w = view.h * camera.aspect;
    const wide = W >= 900;
    // on very tall/large monitors the cards would keep growing while the headline stays the same size,
    // so hold them at the size they have on a 980px-tall screen
    const k = wide ? Math.min(1, 980 / H) : 1;
    const scale = wide ? Math.min(0.86, view.h / 9) * k : Math.min((view.w * 0.5) / CW, (view.h * 0.5) / CH);
    const spread = wide ? 0.078 : 0.11;
    const R = wide ? Math.min(7, Math.max(5, view.w * 0.45)) * k : 7.2 * scale;
    L = {
      wide, scale, spread, R,
      gapL: 0.02,
      cx: wide ? view.w * 0.17 : 0,
      cy: wide ? -view.h * 0.05 : 0.1 * scale,
      deck: { x: view.w * 0.5 + 2.5, y: -view.h * 0.55, z: 1.2 }
    };
    // open a gap to the right of the chosen card, wide enough that the next card's
    // visible strip is never hidden behind it (this is what made clicks miss)
    L.gapR = Math.max(0.02, (1.12 * CW * scale - R * spread) / R);
    L.floor = L.floorT = L.cy - CH * scale * 0.5 - 0.4 * scale - (1 - Math.cos(spread * (n / 2 + 1))) * R - L.gapR * 2;
    floorU.uLen.value = CH * scale * 0.75;
    setTargets(); wake();
  }

  let selected = -1, hovered = -1;
  function angleOf(i) {
    // cards open up around the chosen one so its neighbours stay easy to click
    let a = (i - (n - 1) / 2) * L.spread;
    if (selected >= 0) { if (i > selected) a += L.gapR; else if (i < selected) a -= L.gapL; }
    return a;
  }
  function setTargets() {
    const now = performance.now();
    let ox = 0, oy = 0;
    if (!L.wide) {
      const as = angleOf(selected < 0 ? 0 : selected);
      ox = -L.R * Math.sin(as); oy = -(L.R * Math.cos(as) - L.R);
    } else if (selected >= 0) {
      ox = -L.R * Math.sin((L.gapR - L.gapL) / 2);
    }
    cards.forEach((c, i) => {
      const a = angleOf(i);
      const sel = i === selected;
      const lift = sel ? 0.7 : 0;
      const T = c.tgt;
      T.x = L.cx + ox + L.R * Math.sin(a);
      T.y = L.cy + oy + (L.R * Math.cos(a) - L.R) + lift * L.scale;
      T.z = i * 0.06 + (sel ? 0.6 : 0);
      T.rz = sel ? 0 : -a;
      T.s = L.scale * (sel ? 1.08 : 1);
      T.lift = lift;
      if (now < c.dealAt) { T.x = L.deck.x; T.y = L.deck.y; T.z = L.deck.z + i * 0.01; T.rz = 0.5; }
      T.ry = now < c.flipAt ? Math.PI : 0;
    });
    // the glossy floor sits just under the lowest card corner
    let low = Infinity;
    cards.forEach((c) => {
      const T = c.tgt, hh = CH * T.s / 2, hw = CW * T.s / 2;
      low = Math.min(low, T.y - hh * Math.cos(T.rz) - hw * Math.abs(Math.sin(T.rz)));
    });
    if (low < Infinity && now >= dealDone) L.floorT = low - 0.12 * L.scale;
  }

  // ---------- deal ----------
  const t0 = performance.now() + 250;
  cards.forEach((c, i) => {
    c.dealAt = reduce ? 0 : t0 + i * 95;
    c.flipAt = reduce ? 0 : t0 + n * 95 + 200 + i * 70;
    if (!reduce) Object.assign(c.cur, { x: 9, y: -6, z: 1.2 + i * 0.01, rz: 0.5, ry: Math.PI, s: 1 });
    else c.cur.ry = 0;
  });
  const dealDone = reduce ? 0 : t0 + n * 95 + 200 + n * 70 + 450;
  setTimeout(() => { if (selected < 0) select(0, true); }, Math.max(0, dealDone - performance.now()));

  // ---------- picking ----------
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2(), tilt = new THREE.Vector2(), tiltT = new THREE.Vector2();
  const fronts = cards.map((c) => c.front);
  const cvs = renderer.domElement;
  function pick(e) {
    const r = cvs.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    scene.updateMatrixWorld();
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(fronts, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  function select(i, silent) {
    const prev = selected;
    selected = ((i % n) + n) % n;
    if (!silent && selected !== prev) window.sfx?.flick();
    setTargets(); wake();
    const d = cards[selected].data;
    if (!caption) return;
    caption.querySelector('[data-cap-num]').textContent = String(selected + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
    caption.querySelector('[data-cap-name]').textContent = d.name;
    caption.querySelector('[data-cap-kind]').textContent = d.kind;
    const b = caption.querySelector('[data-cap-go]');
    b.textContent = d.id === 'yours' ? "Let's talk" : 'Open ' + d.name;
    b.href = d.id === 'yours' ? 'contact.html' : 'work.html#work-' + d.id;
    caption.classList.add('on');
  }
  function go(i) {
    const d = cards[i].data;
    window.sfx?.open();
    // a short pause so the chime is heard before the next page loads
    setTimeout(() => { location.href = d.id === 'yours' ? 'contact.html' : 'work.html#work-' + d.id; }, window.sfx?.on ? 160 : 0);
  }
  caption?.querySelector('[data-cap-go]')?.addEventListener('click', (e) => {
    if (selected < 0) return;
    e.preventDefault(); go(selected);
  });

  // pointer: a tap picks, a horizontal drag flips through
  let down = null, dragged = false, lastMove = 0;
  cvs.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, acc: 0, last: e.clientX }; dragged = false; });
  addEventListener('pointerup', (e) => {
    if (!down) return;
    const wasDrag = dragged; down = null;
    if (wasDrag || e.target !== cvs) return;
    const i = pick(e);
    if (i < 0) return;
    if (i === selected) go(i); else select(i);
  });
  addEventListener('pointercancel', () => { down = null; });
  cvs.addEventListener('pointermove', (e) => {
    const r = cvs.getBoundingClientRect();
    tiltT.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    lastMove = performance.now();
    if (down) {
      const tx = Math.abs(e.clientX - down.x), ty = Math.abs(e.clientY - down.y);
      if (!dragged && tx > 10 && tx > ty) dragged = true;
      if (dragged) {
        down.acc += e.clientX - down.last;
        const step = L.wide ? 70 : 46;
        while (Math.abs(down.acc) >= step) { select(selected + (down.acc < 0 ? 1 : -1)); down.acc -= Math.sign(down.acc) * step; }
      }
      down.last = e.clientX;
    }
    if (e.pointerType === 'mouse' && !down) {
      const h = pick(e);
      if (h !== hovered) { hovered = h; cvs.style.cursor = h >= 0 ? 'pointer' : 'default'; }
    }
    wake();
  });
  cvs.addEventListener('pointerleave', () => { hovered = -1; tiltT.set(0, 0); wake(); });
  // sideways scrolling (trackpads, shift + wheel) flips one card at a time
  let wheelAt = 0;
  cvs.addEventListener('wheel', (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!dx) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 220 || Math.abs(dx) < 4) return;
    wheelAt = now; select(selected + (dx > 0 ? 1 : -1));
  }, { passive: false });

  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { select(selected + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { select(selected - 1); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { if (selected >= 0) go(selected); e.preventDefault(); }
  });
  caption?.querySelector('[data-cap-prev]')?.addEventListener('click', () => select(selected - 1));
  caption?.querySelector('[data-cap-next]')?.addEventListener('click', () => select(selected + 1));

  // ---------- loop ----------
  let running = false, visible = true, last = performance.now();
  function wake() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  const k = (dt, s) => 1 - Math.exp(-dt * s);
  const zero = new THREE.Vector2();

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    if (now < dealDone + 120) setTargets();
    let moving = false;
    if (L.floorT !== undefined) { L.floor += (L.floorT - L.floor) * k(dt, 4); floorU.uFloor.value = L.floor; }
    tilt.lerp(reduce ? zero : tiltT, k(dt, 5));
    world.rotation.y = tilt.x * 0.12;
    world.rotation.x = tilt.y * 0.05;
    lights.position.x = -tilt.x * 0.8; lights.position.y = tilt.y * 0.5;
    if (!reduce) for (const f of floaters) {
      const u = f.userData;
      f.position.x = u.ox + Math.sin(t * u.sp + u.ph) * 0.6;
      f.position.y = u.oy + Math.cos(t * u.sp * 0.8 + u.ph) * 0.4;
    }
    cards.forEach((c, i) => {
      const C = c.cur, T = c.tgt, a = k(dt, 9), f = k(dt, 8);
      for (const p of ['x', 'y', 'z', 'rz', 's', 'lift']) {
        const d = T[p] - C[p]; C[p] += d * a; if (Math.abs(d) > 0.0005) moving = true;
      }
      const dr = T.ry - C.ry; C.ry += dr * f; if (Math.abs(dr) > 0.001) moving = true;
      const sel = i === selected;
      // the chosen card turns a little toward the mouse, the rest breathe
      const rxT = sel && !reduce ? -tilt.y * 0.16 : 0;
      const ryT = sel && !reduce ? tilt.x * 0.22 : 0;
      C.rx += (rxT - C.rx) * a;
      const bob = reduce || now < dealDone ? 0 : Math.sin(t * 1.2 + i * 0.8) * 0.03 * L.scale;
      c.g.position.set(C.x, C.y + bob, C.z);
      c.g.rotation.set(C.rx, C.ry + ryT, C.rz);
      c.g.scale.setScalar(C.s);
      // reflection: mirror the card through the floor line
      c.rg.position.set(C.x, 2 * L.floor - (C.y + bob), C.z);
      c.rg.rotation.set(-C.rx, C.ry + ryT, -C.rz);
      c.rg.scale.set(C.s, -C.s, C.s);
      c.rf.visible = Math.abs(C.ry) < 1.2;
      c.shadow.position.set(0.14 + C.lift * 0.3, -0.2 - C.lift * 0.35, -0.035);
      c.shadow.material.opacity = 0.34 - C.lift * 0.1;
      c.u.uTilt.value.set(tilt.x + C.rz * 0.6 + ryT, tilt.y);
      const glow = sel ? 1 : i === hovered ? 0.8 : 0;
      c.u.uGlow.value += (glow - c.u.uGlow.value) * a;
    });
    renderer.render(scene, camera);
    if (Math.abs(tilt.x - tiltT.x) > 0.002 || Math.abs(tilt.y - tiltT.y) > 0.002) moving = true;
    // keeps a gentle idle motion while the hero is on screen; stops when hidden
    if (!reduce || moving || now - lastMove < 300 || now < dealDone) requestAnimationFrame(frame);
    else running = false;
  }

  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else running = false; }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else wake(); });
  // screen position of a point on card i (local units -0.5..0.5); used by automated tests
  stage.cardPoint = (i, lx, ly) => {
    scene.updateMatrixWorld();
    const v = new THREE.Vector3(lx * CW, ly * CH, 0).applyMatrix4(cards[i].front.matrixWorld).project(camera);
    const r = cvs.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  };
  layout();
  document.documentElement.classList.add('has-3d');
  stage.classList.add('ready');
}

if (stage) start().catch((err) => {
  console.warn('3D hand unavailable:', err);
  window.dispatchEvent(new Event('hand3d-failed'));
});
