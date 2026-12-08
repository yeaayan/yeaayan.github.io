/* Quiet interface sounds, made with the Web Audio API (no sound files).
   Soft card flicks, a small chime when a card is opened, and game sounds.
   A speaker button turns them off; the choice is remembered on this device.
   On Android phones, a very short vibration goes with the card flick. */
(function () {
  let ac = null, master = null, noiseBuf = null;
  let on = true;
  try { on = localStorage.getItem('ayan-sound') !== 'off'; } catch (e) { /* storage blocked */ }

  function ctx() {
    if (!on) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // browsers only allow sound after the visitor touches the page
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (on && ac && ac.state === 'suspended') ac.resume(); }, { passive: true }));

  function tone(f1, f2, dur, type, vol, delay = 0) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, freq, q, vol, type = 'bandpass', delay = 0) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + delay;
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  function buzz(ms) { if (on && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } }

  const sfx = {
    get on() { return on; },
    // a soft paper flick, like turning a card
    flick() { noise(0.05, 3200, 1.2, 0.09); tone(1300, 900, 0.04, 'triangle', 0.018); buzz(6); },
    // a small two-note chime when a card is opened
    open() { tone(660, 0, 0.09, 'sine', 0.05); tone(990, 0, 0.16, 'sine', 0.045, 0.07); buzz(10); },
    jump(second) { tone(second ? 560 : 400, second ? 940 : 720, 0.1, 'square', 0.022); },
    coin() { tone(988, 0, 0.06, 'square', 0.02); tone(1319, 0, 0.14, 'square', 0.02, 0.055); },
    level() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, 'triangle', 0.035, i * 0.07)); },
    crash() { noise(0.28, 500, 0.7, 0.14, 'lowpass'); tone(190, 55, 0.3, 'sine', 0.08); buzz(35); },
    // garage: a bright two-coin chime for a purchase, a soft low blip when short of coins
    buy() { [1047, 1319, 1568].forEach((f, i) => tone(f, 0, 0.12, 'square', 0.018, i * 0.06)); buzz(12); },
    nope() { tone(220, 160, 0.14, 'triangle', 0.04); buzz(20); },
    shield() { noise(0.12, 1800, 0.8, 0.07); tone(700, 1200, 0.16, 'sine', 0.04); buzz(15); },
    // a soft, low rumble for the storm map
    thunder() { noise(1.1, 160, 0.6, 0.11, 'lowpass'); noise(0.5, 90, 0.5, 0.08, 'lowpass', 0.25); },
    start() { tone(523, 0, 0.08, 'triangle', 0.03); tone(784, 0, 0.12, 'triangle', 0.03, 0.07); },
    toggle() {
      on = !on;
      try { localStorage.setItem('ayan-sound', on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
      if (!on && ac) ac.suspend();
      paint();
      if (on) tone(784, 0, 0.1, 'sine', 0.04);
      return on;
    }
  };
  window.sfx = sfx;

  function paint() {
    document.querySelectorAll('[data-sound]').forEach((b) => {
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on');
      b.title = on ? 'Sound on' : 'Sound off';
      b.classList.toggle('muted', !on);
    });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-sound]')) sfx.toggle(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
})();
