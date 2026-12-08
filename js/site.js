(function () {
  const S = window.SITE || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- toast ----------
  const toast = $('#toast'); let tt;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2600);
  }

  // ---------- header ----------
  const top = $('.top');
  const heroEl = document.querySelector('.hero');
  const onScroll = () => {
    if (!top) return;
    top.classList.toggle('scrolled', scrollY > 24);
    if (top.hasAttribute('data-dark-hero') && heroEl) top.classList.toggle('light', scrollY > heroEl.offsetHeight - 90);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const menuBtn = $('#menuBtn'), nav = $('#nav');
  const scrim = document.createElement('div'); scrim.className = 'menu-scrim'; document.body.appendChild(scrim);
  function setMenu(open) {
    if (!nav || !menuBtn) return;
    nav.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
  }
  window.closeMenu = () => setMenu(false);
  menuBtn?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  scrim.addEventListener('click', () => setMenu(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  addEventListener('resize', () => { if (innerWidth > 860) setMenu(false); });

  // ---------- links from config: empty ones are hidden ----------
  $$('[data-link]').forEach((a) => {
    const key = a.dataset.link;
    const url = S.links && key in S.links ? S.links[key] : S[key];
    const box = a.closest('[data-link-box]') || a;
    if (!url) { box.hidden = true; return; }
    a.href = url;
    if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
  });

  // ---------- email (main) ----------
  const mail = S.email || '';
  $$('[data-email]').forEach((a) => {
    const subject = a.dataset.subject ? '?subject=' + encodeURIComponent(a.dataset.subject) : '';
    a.href = 'mailto:' + mail + subject;
    if (a.hasAttribute('data-email-text')) a.textContent = mail;
  });
  $$('[data-copy-email]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(mail); say('Email copied: ' + mail); }
    catch { say(mail); }
  }));

  // ---------- WhatsApp (second option) ----------
  const wa = (S.whatsapp || '').replace(/\D/g, '');
  $$('[data-wa]').forEach((a) => {
    const box = a.closest('[data-link-box]') || a;
    if (!wa) { box.hidden = true; return; }
    a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent("Hi Ayan, I saw your portfolio and I'd like to talk about a website.");
    a.target = '_blank'; a.rel = 'noopener';
  });

  // ---------- contact form: writes an email ----------
  const form = $('#contactForm');
  function compose() {
    const d = new FormData(form);
    const name = (d.get('name') || '').trim();
    const biz = (d.get('business') || '').trim();
    const msg = (d.get('msg') || '').trim();
    const lines = ['Hi Ayan,', ''];
    if (msg) lines.push(msg, '');
    lines.push('What I need: ' + d.get('need'));
    if (biz) lines.push('Business: ' + biz);
    lines.push('Name: ' + name);
    return { name, subject: 'Project enquiry from ' + (biz || name || 'your website'), body: lines.join('\n') };
  }
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = compose();
    if (!m.name) { say('Add your name so I know who is writing.'); form.name.focus(); return; }
    location.href = 'mailto:' + mail + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
  });
  $('[data-form-wa]')?.addEventListener('click', (e) => {
    const m = compose();
    if (!m.name) { e.preventDefault(); say('Add your name so I know who is writing.'); form.name.focus(); return; }
    e.currentTarget.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(m.body);
  });

  // ---------- the game file loads only when someone wants to play ----------
  let gameFile;
  function loadGame() {
    return gameFile || (gameFile = new Promise((ok, fail) => {
      const sc = document.createElement('script'); sc.src = 'js/game.js?v=2d6d7d95';
      sc.onload = ok; sc.onerror = () => { gameFile = null; fail(); };
      document.head.appendChild(sc);
    }));
  }
  // start fetching early when the pointer comes near a Play button
  document.addEventListener('pointerover', (e) => { if (e.target.closest && e.target.closest('[data-play]')) loadGame(); }, { passive: true });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-play]');
    if (!b) return;
    e.preventDefault();
    if (window.closeMenu) window.closeMenu();
    b.classList.add('is-loading');
    loadGame().then(() => window.nightDrive.open()).catch(() => {}).finally(() => b.classList.remove('is-loading'));
  });

  // ---------- flat fallback when 3D cannot run (home only) ----------
  let fellBack = false;
  async function fallback() {
    if (fellBack || document.documentElement.classList.contains('has-3d')) return;
    const stage = $('[data-hand]'); if (!stage || !window.cardKit) return;
    fellBack = true; window.__noHand = true;
    await window.cardKit.ready;
    const wrap = document.createElement('div'); wrap.className = 'flat-hand';
    const n = CARDS.length;
    CARDS.forEach((c, i) => {
      const a = document.createElement('a');
      a.className = 'flat-card'; a.style.setProperty('--i', i - (n - 1) / 2);
      a.href = c.id === 'yours' ? 'contact.html' : 'work.html#work-' + c.id;
      a.setAttribute('aria-label', c.name + ', ' + c.kind);
      a.appendChild(window.cardKit.drawCard(c, i, n));
      wrap.appendChild(a);
    });
    stage.appendChild(wrap); stage.classList.add('ready', 'flat');
    const cap = $('[data-hand-caption]'); if (cap) cap.hidden = true;
  }
  addEventListener('hand3d-failed', fallback);
  if ($('[data-hand]')) setTimeout(fallback, 15000); // give slow connections time to fetch the 3D library

  // ---------- gentle 3D tilt on work images ----------
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('[data-tilt]').forEach((el) => {
      let raf = 0;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          el.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg');
          el.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg');
        });
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }

  $$('[data-availability]').forEach((el) => { if (S.availability) el.textContent = S.availability; });
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
