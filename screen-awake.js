/* Keeps the phone's screen on while the shop page is open, because a locked phone can't ring.
   The phone drops the lock whenever the page is hidden, so the page calls keep() again every second. */
const ScreenAwake = (() => {
  function keeper(nav, doc) {
    let lock = null, wanted = false, asking = null;
    return async function keep(on) {
      wanted = on;
      if (asking) return asking;
      if (on && nav.wakeLock && doc.visibilityState === 'visible' && (!lock || lock.released)) {
        asking = nav.wakeLock.request('screen').then(l => { lock = l; }, () => {});   // refused, e.g. battery saver
        await asking;
        asking = null;
      }
      if (!wanted && lock) { const l = lock; lock = null; await l.release().catch(() => {}); }
    };
  }
  return { keeper, keep: typeof document === 'undefined' ? null : keeper(navigator, document) };
})();
if (typeof module !== 'undefined') module.exports = ScreenAwake;
