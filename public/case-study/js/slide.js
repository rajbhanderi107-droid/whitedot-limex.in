export function bindSlide(grid, move, enabled, signal) {
  let pointer = null, x = 0, dragged = false, resumeAt = 0;
  const touch = grid.style.touchAction;
  grid.style.touchAction = 'pan-y pinch-zoom';
  signal.addEventListener('abort', () => { grid.style.touchAction = touch; }, { once: true });
  const slide = distance => {
    resumeAt = performance.now() + 2000;
    move(distance);
  };
  grid.addEventListener('dragstart', e => { if (enabled()) e.preventDefault(); }, { signal });
  grid.addEventListener('pointerdown', e => {
    dragged = false;
    if (!enabled() || !e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    x = e.clientX;
  }, { signal });
  grid.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer || !enabled()) return;
    const delta = x - e.clientX;
    if (!dragged && Math.abs(delta) < 6) return;
    if (!dragged) grid.setPointerCapture(pointer);
    dragged = true;
    slide(delta);
    x = e.clientX;
  }, { signal });
  function release(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (dragged) resumeAt = performance.now() + 2000;
  }
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
  grid.addEventListener('lostpointercapture', release, { signal });
  grid.addEventListener('click', e => {
    if (dragged && e.detail) {
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }
  }, { capture: true, signal });
  grid.addEventListener('wheel', e => {
    const distance = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    if (!enabled() || !distance || (!e.shiftKey && Math.abs(distance) < Math.abs(e.deltaY))) return;
    e.preventDefault();
    slide(distance * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerWidth : 1));
  }, { passive: false, signal });
  grid.addEventListener('keydown', e => {
    if (!enabled() || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const cards = Array.from(grid.children);
    const index = cards.indexOf(e.target.closest('a'));
    const step = e.key === 'ArrowRight' ? 1 : -1;
    slide(step * (cards[1].offsetLeft - cards[0].offsetLeft));
    cards[(index + step + cards.length) % cards.length].focus({ preventScroll: true });
  }, { signal });
  return () => pointer !== null || performance.now() < resumeAt;
}
