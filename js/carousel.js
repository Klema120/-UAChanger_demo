'use strict';

// Circular slides with direct manipulation and a single snap animation.
function carousel(view, track, update = () => {}) {
  let drag, playing, commit;
  const multi = view.hasAttribute('data-multi');
  let wheelTimer;
  let parked = 0;
  let before = 0;
  let blockClick = false;
  let lastWheel = -Infinity;
  let pauseUntil = 0;
  const stride = () => track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left;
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
  // When the user grabs an advancing review, pick it up at the visible pixel.
  function interrupt() {
    if (!multi || !playing) return finish();
    const offset = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
    playing.onfinish = null;
    playing.cancel();
    playing = null;
    parked = offset + before * stride();
    position(offset);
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
    ], {duration: 500, easing: 'ease'});
    playing.onfinish = finish;
  }
  function step(count, automatic = false) {
    if (drag || !view.offsetWidth) return;
    if (automatic && (playing || performance.now() < pauseUntil || view.matches(':hover,:focus-within'))) return;
    if (!automatic) pauseUntil = performance.now() + 5000;
    finish();
    const offset = parked;
    parked = 0;
    slideBy(count, offset);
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
  function settle(cancelled) {
    clearTimeout(wheelTimer);
    if (multi && !drag.active && parked) {
      drag.active = drag.long = true;
      scrollByPixels(0);
    }
    const {active, dx, distance, long, started, wheel} = drag;
    drag = null;
    view.classList.remove('dragging');
    if (!active) return;
    pauseUntil = performance.now() + 5000;
    parked = 0;
    const slow = !wheel && performance.now() - started > 300;
    const threshold = long || slow ? distance / 2 : Math.min(wheel ? 26 : 8, distance * .16);
    const passed = !cancelled && Math.abs(dx) >= threshold;
    slideBy(passed ? -Math.sign(dx) : 0, dx, distance);
  }
  function down(event) {
    blockClick = false;
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.arrow') || (drag && !drag.wheel)) return;
    if (drag?.wheel) settle(false);
    interrupt();
    const distance = stride();
    if (!distance) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, lastX:event.clientX, dx:parked, distance, active:false};
    drag.started = performance.now();
    const target = multi ? view : event.target;
    target.setPointerCapture(event.pointerId);
  }
  function move(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dx) <= Math.abs(dy)) { settle(true); return; }
      drag.active = blockClick = true;
      view.classList.add('dragging');
      view.setPointerCapture(event.pointerId);
    }
    if (multi) {
      const delta = event.clientX - drag.lastX;
      if (!delta) return;
      drag.lastX = event.clientX;
      scrollByPixels(delta);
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
    if (multi && event.type === 'pointerup' && event.clientX !== drag.lastX) move(event);
    if (!drag) return;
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
    if (multi) {
      if (drag && !drag.wheel) return;
      if (!drag) {
        interrupt();
        const distance = stride();
        if (!distance) return;
        drag = {wheel:true, active:true, dx:parked, distance};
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
    clearTimeout(wheelTimer);
    finish();
    prepare(0);
    parked = 0;
    drag = null;
    view.classList.remove('dragging');
    track.style.transform = '';
  }
  if (multi) {
    const stop = () => { if (drag) settle(true); };
    view.addEventListener('contextmenu', event => { if (drag) event.preventDefault(); });
    window.addEventListener('blur', stop);
    window.addEventListener('hashchange', reset);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  }
  return {step, finish, reset};
}

// The two featured cards have real endpoints. They do not wrap or repeat.
function pairPager(view, track, indicators) {
  let drag = null;
  let page = 0;
  let travel = 0;
  let blockClick = false;
  function show(offset) {
    track.style.transform = offset ? 'translate3d(' + -offset + 'px,0,0)' : '';
  }
  function goTo(next) {
    page = next && travel > 0 ? 1 : 0;
    show(page * travel);
    for (const dot of indicators.children) {
      dot.disabled = !travel;
      dot.setAttribute('aria-pressed', Number(dot.dataset.page) === page);
    }
  }
  function reset() {
    drag = null;
    view.classList.remove('dragging');
    goTo(0);
  }
  function refresh() {
    if (!view.clientWidth) return;
    drag = null;
    view.classList.remove('dragging');
    travel = Math.max(0, track.offsetWidth - view.clientWidth);
    view.classList.toggle('scrollable', travel > 0);
    goTo(page);
  }
  view.addEventListener('pointerdown', event => {
    blockClick = false;
    if (!travel || !event.isPrimary || event.button !== 0) return;
    const shift = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, shift, started:performance.now()};
    event.target.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.active) {
      if (Math.abs(dx) < 5) return;
      if (Math.abs(dx) < Math.abs(event.clientY - drag.y)) { drag = null; return; }
      drag.active = blockClick = true;
      view.classList.add('dragging');
    }
    show(Math.max(0, Math.min(travel, -drag.shift - dx)));
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const {x, active, started, shift} = drag;
    drag = null;
    view.classList.remove('dragging');
    if (!active || event.type !== 'pointerup') return goTo(page);
    const delta = x - event.clientX;
    const flick = performance.now() - started < 300 && Math.abs(delta) >= 8;
    goTo(flick ? delta > 0 : delta - shift > travel / 2);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, release);
  view.addEventListener('click', event => {
    if (blockClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      blockClick = false;
    }
  }, true);
  view.addEventListener('wheel', event => {
    if (!travel || event.ctrlKey) return;
    const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
    if (!dx || (!event.shiftKey && Math.abs(dx) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    goTo(dx > 0);
  }, {passive:false});
  view.addEventListener('keydown', event => {
    if (!travel || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    goTo(event.key === 'ArrowRight');
    track.children[page].focus({preventScroll:true});
  });
  view.addEventListener('focusin', event => {
    if (!drag && event.target.matches(':focus-visible')) goTo(Number(event.target.dataset.pair));
  });
  new ResizeObserver(refresh).observe(view);
  return {refresh, reset, goTo};
}
