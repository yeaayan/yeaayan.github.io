/* Project cards: data + the canvas drawing used by the 3D hand
   (and by the flat fallback when 3D is not available). */
(function () {
  const CARDS = [
    { id: 'uniqou', name: 'Uniqou', kind: 'Live product', place: 'uniqou.in', year: '2026',
      art: 'img/uniqou.webp',
      c: { frame: '#0E1424', bg: '#151C30', ink: '#F2F5FF', muted: '#97A3C2', accent: '#4D9BFF', line: 'rgba(255,255,255,.12)' },
      line: 'Students across Indian colleges find teammates for projects, hackathons and startups.',
      stats: [['Students', '200+'], ['Built', 'Solo, idea to launch'], ['Status', 'Live']] },
    { id: 'poseclick', name: 'PoseClick', kind: 'Android app', place: 'Google Play', year: '2026',
      art: 'img/poseclick.webp', artFit: 'center',
      c: { frame: '#0F0F0F', bg: '#1A1918', ink: '#EFE3D2', muted: '#A69886', accent: '#F2A7B8', line: 'rgba(239,227,210,.14)' },
      line: 'Pick a pose, see it over your camera, line up and shoot.',
      stats: [['Poses', '133, solo to friends'], ['Platform', 'Android'], ['Status', 'Launching on Play']] },
    { id: 'mehrsar', name: 'Mehrsar Palace', kind: 'Concept site', place: 'Udaipur', year: '2026',
      art: 'img/mehrsar-palace.webp',
      c: { frame: '#2B1D13', bg: '#F4ECDF', ink: '#2B1D13', muted: '#7A6654', accent: '#9A7434', line: 'rgba(43,29,19,.14)' },
      line: 'A lake palace hotel with rooms, dining, spa and a full booking engine.',
      stats: [['Pages', '4'], ['Booking', 'Rates, GST, add-ons'], ['Extra', '3D palace model']] },
    { id: 'shanti', name: 'Shanti Niwas', kind: 'Concept site', place: 'Kolkata', year: '2026',
      art: 'img/shanti-niwas.webp',
      c: { frame: '#1D3557', bg: '#F3F6FA', ink: '#1D3557', muted: '#5A6A82', accent: '#C8484E', line: 'rgba(29,53,87,.14)' },
      line: 'A nursing home site for doctors, tests, home visits and long-stay care.',
      stats: [['Pages', '5'], ['Booking', 'Doctors, tests, visits'], ['Doctors', '9 with OPD times']] },
    { id: 'lanterns', name: 'Little Lanterns', kind: 'Concept site', place: 'Siliguri', year: '2026',
      art: 'img/little-lanterns.webp',
      c: { frame: '#EE7A2E', bg: '#FFF6EA', ink: '#2A2340', muted: '#756F87', accent: '#E0621A', line: 'rgba(42,35,64,.13)' },
      line: 'A playful kindergarten site that answers what parents ask first.',
      stats: [['Pages', '1'], ['Sections', 'Classes, admissions, FAQ'], ['Style', 'Hand-drawn stickers']] },
    { id: 'maplewood', name: 'Maplewood', kind: 'Concept site', place: 'Siliguri', year: '2026',
      art: 'img/maplewood.webp',
      c: { frame: '#1F3D2B', bg: '#FBF9F2', ink: '#1F3D2B', muted: '#66705F', accent: '#B8870F', line: 'rgba(31,61,43,.14)' },
      line: 'A calm Montessori school site with notices, programmes and admissions.',
      stats: [['Pages', '1'], ['Sections', 'Programmes, notices'], ['Style', 'Notebook paper']] },
    { id: 'puddle', name: 'Puddle Jumpers', kind: 'Concept site', place: 'Kolkata', year: '2026',
      art: 'img/puddle-jumpers.webp',
      c: { frame: '#1E2A5A', bg: '#E8F5FD', ink: '#1E2A5A', muted: '#556090', accent: '#2C6FB7', line: 'rgba(30,42,90,.14)' },
      line: 'A bright preschool site with a form to book a school visit.',
      stats: [['Pages', '1'], ['Booking', 'School visit form'], ['Style', 'Illustrated town']] },
    { id: 'yours', name: 'Your business', kind: 'Open slot', place: 'Anywhere', year: '2027',
      c: { frame: '#2453F0', bg: '#F4F7FF', ink: '#0B1530', muted: '#56617A', accent: '#2453F0', line: 'rgba(11,21,48,.12)' },
      line: 'The next card in the deck. Tell me about your business.',
      stats: [['Websites', 'from ₹15,000'], ['Add-ons', 'Booking, WhatsApp, SEO'], ['Based in', 'Siliguri']] }
  ];

  const W = 720, H = 1008, F = '"Bricolage Grotesque", system-ui, sans-serif';
  const imgs = {};

  function load(src) {
    return new Promise((res) => {
      const i = new Image();
      i.decoding = 'async';
      i.onload = () => res(i);
      i.onerror = () => res(null);
      i.src = src;
    });
  }

  const ready = (async () => {
    const fontLoads = [
      document.fonts.load('700 56px "Bricolage Grotesque"'),
      document.fonts.load('400 30px "Bricolage Grotesque"'),
      document.fonts.load('600 26px "Bricolage Grotesque"')
    ];
    await Promise.race([Promise.all(fontLoads), new Promise((r) => setTimeout(r, 2500))]);
    await Promise.all(CARDS.filter((c) => c.art).map(async (c) => { imgs[c.id] = await load(c.art); }).concat(load('img/ayan-logo@2x.webp').then((i) => { imgs.__me = i; })));
  })();

  const K = innerWidth >= 900 ? Math.min(1.5, Math.max(1, (devicePixelRatio || 1) * 1.1)) : 1;
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function wrap(ctx, text, maxW) {
    const words = text.split(' '); const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawCard(card, i, n) {
    // draw sharper on large and high-resolution screens (the chosen card is shown big there)
    const cv = document.createElement('canvas'); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
    const ctx = cv.getContext('2d'); ctx.scale(K, K); const c = card.c;
    rr(ctx, 0, 0, W, H, 40); ctx.fillStyle = c.frame; ctx.fill();
    rr(ctx, 20, 20, W - 40, H - 40, 26); ctx.fillStyle = c.bg; ctx.fill();

    // name + collector number
    ctx.textBaseline = 'alphabetic';
    let size = 58; ctx.font = `700 ${size}px ${F}`;
    while (ctx.measureText(card.name).width > 520 && size > 36) { size -= 2; ctx.font = `700 ${size}px ${F}`; }
    ctx.fillStyle = c.ink; ctx.fillText(card.name, 48, 98);
    ctx.font = `500 26px ${F}`; ctx.fillStyle = c.muted; ctx.textAlign = 'right';
    ctx.fillText(String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0'), W - 48, 96);
    ctx.textAlign = 'left';

    // art window
    const ax = 48, ay = 126, aw = W - 96, ah = 404;
    ctx.save(); rr(ctx, ax, ay, aw, ah, 16); ctx.clip();
    const im = imgs[card.id];
    if (im) {
      const s = Math.max(aw / im.width, ah / im.height);
      const dw = im.width * s, dh = im.height * s;
      const dx = card.artFit === 'center' ? ax + (aw - dw) / 2 : ax;
      const dy = card.artFit === 'center' ? ay + (ah - dh) / 2 : ay;
      ctx.drawImage(im, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = c.frame === '#2453F0' ? '#E6ECFB' : c.line; ctx.fillRect(ax, ay, aw, ah);
      if (card.id === 'yours') {
        ctx.setLineDash([14, 12]); ctx.lineWidth = 4; ctx.strokeStyle = c.accent;
        rr(ctx, ax + 26, ay + 26, aw - 52, ah - 52, 12); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(W / 2, ay + ah / 2, 62, 0, Math.PI * 2); ctx.fillStyle = c.accent; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(W / 2 - 26, ay + ah / 2); ctx.lineTo(W / 2 + 26, ay + ah / 2);
        ctx.moveTo(W / 2, ay + ah / 2 - 26); ctx.lineTo(W / 2, ay + ah / 2 + 26); ctx.stroke();
      }
    }
    ctx.restore();
    rr(ctx, ax, ay, aw, ah, 16); ctx.lineWidth = 2; ctx.strokeStyle = c.line; ctx.stroke();

    // type line
    ctx.font = `700 27px ${F}`; ctx.fillStyle = c.accent; ctx.fillText(card.kind, 48, 580);
    ctx.font = `500 27px ${F}`; ctx.fillStyle = c.muted; ctx.textAlign = 'right'; ctx.fillText(card.place, W - 48, 580);
    ctx.textAlign = 'left';
    ctx.fillStyle = c.line; ctx.fillRect(48, 602, W - 96, 2);

    // description
    ctx.font = `400 30px ${F}`; ctx.fillStyle = c.ink;
    wrap(ctx, card.line, W - 96).slice(0, 2).forEach((l, k) => ctx.fillText(l, 48, 652 + k * 40));

    // stats
    card.stats.forEach(([k, v], j) => {
      const y = 762 + j * 56;
      ctx.fillStyle = c.line; ctx.fillRect(48, y - 38, W - 96, 2);
      ctx.font = `500 25px ${F}`; ctx.fillStyle = c.muted; ctx.fillText(k, 48, y);
      ctx.font = `650 25px ${F}`; ctx.fillStyle = c.ink; ctx.textAlign = 'right'; ctx.fillText(v, W - 48, y);
      ctx.textAlign = 'left';
    });

    // footer
    ctx.font = `600 22px ${F}`; ctx.fillStyle = c.muted; ctx.fillText('Ayan Sarkar', 48, 958);
    ctx.textAlign = 'right'; ctx.fillText(card.year, W - 48, 958); ctx.textAlign = 'left';
    return cv;
  }

  function drawBack() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    rr(ctx, 0, 0, W, H, 40); ctx.fillStyle = '#F4F7FF'; ctx.fill();
    rr(ctx, 20, 20, W - 40, H - 40, 26); ctx.fillStyle = '#2453F0'; ctx.fill();
    ctx.save(); rr(ctx, 20, 20, W - 40, H - 40, 26); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 2;
    for (let k = -H; k < W + H; k += 34) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k, H); ctx.lineTo(k + H, 0); ctx.stroke();
    }
    ctx.restore();
    rr(ctx, 46, 46, W - 92, H - 92, 16); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2 - 40, 156, 0, Math.PI * 2); ctx.fillStyle = '#F4F7FF'; ctx.fill();
    if (imgs.__me) {
      ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2 - 40, 146, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(imgs.__me, W / 2 - 146, H / 2 - 186, 292, 292); ctx.restore();
    } else {
      ctx.fillStyle = '#2453F0'; ctx.font = `800 190px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('A', W / 2, H / 2 - 30);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = `700 44px ${F}`; ctx.textBaseline = 'alphabetic';
    ctx.fillText('Ayan Sarkar', W / 2, H / 2 + 190);
    ctx.font = `400 28px ${F}`; ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.fillText('Websites and apps', W / 2, H / 2 + 236);
    return cv;
  }

  window.CARDS = CARDS;
  window.cardKit = { ready, drawCard, drawBack, W, H };
})();
