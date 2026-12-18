'use strict';

// Keep all cards in one track. Rotate them only when the slide settles.
function carousel(view, track, update = () => {}) {
  let drag, playing, commit;
  let before = 0;
  let blockClick = false;
  let lastWheel = -Infinity;
  let pauseUntil = 0;
  const stride = () => track.children[1].offsetLeft - track.children[0].offsetLeft;
  function position(x) {
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
  }
  function prepare(count) {
    while (before < count) {
      track.prepend(track.lastElementChild);
      before++;
    }
    while (before > count) {
      track.append(track.firstElementChild);
      before--;
    }
  }
  function finish() {
    if (!playing) return;
    playing.onfinish = null;
    playing.cancel();
    playing = null;
    commit();
  }
  function slideBy(count, offset = 0, distance = stride()) {
    if (!distance || drag) return;
    const keepFocus = track.contains(document.activeElement);
    prepare(Math.max(0, -count, offset > 0 ? 1 : 0));
    const x = offset - before * distance;
    const end = -(before + count) * distance;
    commit = () => {
      for (let n = 0; n < before + count; n++) track.append(track.firstElementChild);
      before = 0;
      track.style.transform = '';
      update();
      if (keepFocus && track.firstElementChild.matches('button')) {
        track.firstElementChild.focus({preventScroll: true});
      }
    };
    if (reducedMotion.matches || Math.abs(end - x) < 1) return commit();
    position(end);
    playing = track.animate([
      {transform: 'translateX(' + x + 'px)'},
      {transform: 'translateX(' + end + 'px)'}
    ], {duration: count ? 500 : 220, easing: 'ease'});
    playing.onfinish = finish;
  }
  function step(count, automatic = false) {
    if (drag || !view.offsetWidth) return;
    if (automatic && (playing || performance.now() < pauseUntil || view.matches(':hover,:focus-within'))) return;
    if (!automatic) pauseUntil = performance.now() + 5200;
    finish();
    slideBy(count);
  }
  function down(event) {
    blockClick = false;
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.arrow')) return;
    finish();
    const distance = stride();
    if (!distance) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, dx:0, distance, active:false};
    event.target.setPointerCapture(event.pointerId);
  }
  function move(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; }
      drag.active = blockClick = true;
      view.classList.add('dragging');
      view.setPointerCapture(event.pointerId);
    }
    const distance = drag.distance;
    drag.dx = Math.max(-distance, Math.min(distance, dx));
    prepare(drag.dx > 0 ? 1 : 0);
    position(drag.dx - before * distance);
  }
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.type === 'lostpointercapture' && event.target !== view && view.hasPointerCapture(event.pointerId)) return;
    const {active, dx, distance} = drag;
    drag = null;
    view.classList.remove('dragging');
    if (!active) return;
    pauseUntil = performance.now() + 5200;
    const passed = event.type === 'pointerup' && Math.abs(dx) >= Math.min(42, distance * .16);
    slideBy(passed ? -Math.sign(dx) : 0, dx, distance);
  }
  view.addEventListener('pointerdown', down);
  view.addEventListener('pointermove', move);
  for (const name of ['pointerup','pointercancel','lostpointercapture']) view.addEventListener(name, release);
  view.addEventListener('dragstart', e => e.preventDefault());
  view.addEventListener('click', event => {
    if (blockClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      blockClick = false;
    }
  }, true);
  view.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  view.addEventListener('wheel', event => {
    if (event.ctrlKey) return;
    const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
    if (!dx || (!event.shiftKey && Math.abs(dx) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    const now = performance.now();
    if (Math.abs(dx) > 2 && now - lastWheel > 360) step(Math.sign(dx));
    lastWheel = now;
  }, {passive:false});

  function reset() {
    finish();
    prepare(0);
    drag = null;
    view.classList.remove('dragging');
    track.style.transform = '';
  }
  return {step, finish, reset};
}
