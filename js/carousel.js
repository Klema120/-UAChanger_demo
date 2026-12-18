'use strict';

// One track for both paged slides and continuously draggable logos.
function carousel(view, track, update = () => {}) {
  let drag, playing, commit;
  const continuous = view.hasAttribute('data-continuous');
  let holdFrame, wheelTimer;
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
    ], {duration: offset && continuous ? 180 : count ? 500 : 220, easing: 'ease'});
    playing.onfinish = finish;
  }
  function step(count, automatic = false) {
    if (drag || !view.offsetWidth) return;
    if (automatic && (playing || performance.now() < pauseUntil || view.matches(':hover,:focus-within'))) return;
    if (!automatic) pauseUntil = performance.now() + 5200;
    finish();
    slideBy(count);
  }
  // Recycle each fully traversed item and keep only the fractional offset.
  // The track stays within one stride of the viewport, even after many laps.
  function scrollByPixels(delta) {
    const distance = drag.distance;
    drag.dx += delta;
    const crossed = Math.trunc(drag.dx / distance);
    if (crossed) {
      prepare(0);
      const rotations = Math.abs(crossed) % track.childElementCount;
      for (let i = 0; i < rotations; i++) {
        if (crossed > 0) track.prepend(track.lastElementChild);
        else track.append(track.firstElementChild);
      }
      drag.dx -= crossed * distance;
      drag.long = true;
    }
    prepare(drag.dx > 0 ? 1 : 0);
    position(drag.dx - before * distance);
  }
  function hold(time) {
    if (!drag?.active || !drag.direction) return;
    // Let the pointer lead. Resume motion when it rests after a swipe.
    const elapsed = Math.min(40, Math.max(0, time - drag.resumeAt));
    if (elapsed) {
      drag.resumeAt = time;
      drag.long = true;
      scrollByPixels(drag.direction * drag.distance * 1.6 * elapsed / 1000);
    }
    holdFrame = requestAnimationFrame(hold);
  }
  function settle(cancelled) {
    cancelAnimationFrame(holdFrame);
    clearTimeout(wheelTimer);
    const {active, dx, distance, long} = drag;
    drag = null;
    view.classList.remove('dragging');
    if (!active) return;
    pauseUntil = performance.now() + 5200;
    const threshold = long ? distance / 2 : Math.min(42, distance * .16);
    const passed = !cancelled && Math.abs(dx) >= threshold;
    slideBy(passed ? -Math.sign(dx) : 0, dx, distance);
  }
  function down(event) {
    blockClick = false;
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.arrow')) return;
    if (drag?.wheel) settle(false);
    finish();
    const distance = stride();
    if (!distance) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, lastX:event.clientX, dx:0, distance, active:false};
    const target = continuous ? view : event.target;
    target.setPointerCapture(event.pointerId);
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
    if (continuous) {
      const delta = event.clientX - drag.lastX;
      if (!delta) return;
      drag.lastX = event.clientX;
      scrollByPixels(delta);
      drag.resumeAt = performance.now() + 140;
      if (Math.abs(dx) >= 16 || drag.long) {
        if (!drag.direction) holdFrame = requestAnimationFrame(hold);
        drag.direction = Math.sign(delta);
      } else {
        cancelAnimationFrame(holdFrame);
        drag.direction = 0;
      }
      return;
    }
    const distance = drag.distance;
    drag.dx = Math.max(-distance, Math.min(distance, dx));
    prepare(drag.dx > 0 ? 1 : 0);
    position(drag.dx - before * distance);
  }
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.type === 'lostpointercapture' && event.target !== view && view.hasPointerCapture(event.pointerId)) return;
    settle(event.type !== 'pointerup');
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
    if (continuous) {
      if (drag && !drag.wheel) return;
      if (!drag) {
        finish();
        const distance = stride();
        if (!distance) return;
        drag = {wheel:true, active:true, dx:0, distance};
      }
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? drag.distance : 1;
      scrollByPixels(-dx * unit);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => settle(false), 120);
      return;
    }
    const now = performance.now();
    if (Math.abs(dx) > 2 && now - lastWheel > 360) step(Math.sign(dx));
    lastWheel = now;
  }, {passive:false});

  function reset() {
    cancelAnimationFrame(holdFrame);
    clearTimeout(wheelTimer);
    finish();
    prepare(0);
    drag = null;
    view.classList.remove('dragging');
    track.style.transform = '';
  }
  if (continuous) {
    window.addEventListener('blur', reset);
    window.addEventListener('hashchange', reset);
    document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  }
  return {step, finish, reset};
}
