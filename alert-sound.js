/* UMakan's alert sounds, made from code so the shop page and the phone apps sound the same.
   "U-ma-KAN!" (three rising honks), twice, then a rattle. The shop page plays 'ring' in a loop until
   the order is answered. scripts/make-sounds.mjs writes 'job' and 'update' as files for the apps. */
const AlertSound = (() => {
  // [start, length, frequency, or two frequencies to rattle between] in seconds and Hz.
  const CALL = [[0, 0.13, 988], [0.15, 0.13, 1319], [0.30, 0.26, 1976]];
  const at = (notes, t) => notes.map(([s, ...rest]) => [s + t, ...rest]);
  const RING = [...CALL, ...at(CALL, 0.62), [1.26, 0.8, [2349, 1760]]];
  const RING_SECONDS = 2.3;
  const SOUNDS = {
    ring: [RING, RING_SECONDS],
    job: [[0, 1, 2].flatMap(i => at(RING, i * RING_SECONDS)), 3 * RING_SECONDS],
    update: [CALL, 0.62],
  };

  function samples(kind, rate) {
    const [notes, seconds] = SOUNDS[kind], out = new Float32Array(Math.round(seconds * rate));
    for (const [start, length, freq] of notes) {
      let phase = 0;
      const from = Math.round(start * rate), n = Math.round(length * rate);
      for (let i = 0; i < n; i++) {
        const t = i / rate, f = Array.isArray(freq) ? freq[Math.floor(t / 0.045) % 2] : freq;
        phase += 2 * Math.PI * f / rate;
        // A driven sine is close to a square wave: harsh, and easy to hear in a noisy kitchen.
        const v = Math.tanh(4 * (Math.sin(phase) + 0.35 * Math.sin(phase / 2)));
        out[from + i] = 0.95 * v * Math.min(1, t / 0.004, (length - t) / 0.02);
      }
    }
    return out;
  }

  // Is an order still waiting for this shop to accept or reject it?
  const waiting = (orders, acceptSeconds, now) =>
    orders.some(o => o.status === 'paid' && now < new Date(o.paid_at).getTime() + acceptSeconds * 1000);

  // Playing in the browser, which allows sound only after the person has tapped the page once.
  let ctx, ringing, changed = () => {};
  const ready = () => ctx?.state === 'running';
  function play(kind, loop = false) {
    const s = samples(kind, ctx.sampleRate), b = ctx.createBuffer(1, s.length, ctx.sampleRate), src = ctx.createBufferSource();
    b.copyToChannel(s, 0);
    src.buffer = b; src.loop = loop; src.connect(ctx.destination); src.start();
    return src;
  }
  // Call with tapped = true from a tap: that is when a phone lets a page turn its sound on.
  function start(onChange, tapped) {
    changed = onChange || changed;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: ring even when switched to silent
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.onstatechange = () => changed(); }
      if (ready()) return;
      const mine = ctx;
      mine.resume().catch(() => {});
      // After a phone call or a long sleep an iPhone may never resume the old one: make the next tap start afresh.
      if (tapped) setTimeout(() => {
        if (ctx !== mine || ready()) return;
        mine.onstatechange = null; mine.close().catch(() => {});
        ctx = null; ringing = null; changed();
      }, 1000);
    } catch { /* no sound on this browser: ready() stays false and the page says so */ }
  }
  const once = kind => { if (ready() && !ringing) play(kind); };
  // The loop runs in the audio system, not on a timer, so a tab in the background keeps ringing.
  function ring(on) {
    if (on && ready() && !ringing) ringing = play('ring', true);
    if (!on && ringing) { ringing.stop(); ringing = null; }
  }
  return { samples, waiting, start, ready, once, ring, isRinging: () => !!ringing };
})();
if (typeof module !== 'undefined') module.exports = AlertSound;
