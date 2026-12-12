import { clamp, pointerPose, scrollPose, followerPosition } from './motion-state.js';

export function initDouniMotion() {
  const companion = document.getElementById('douni-companion');
  const hero = document.getElementById('hero-cats');
  const reactiveCats = document.querySelectorAll('[data-douni-react]');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let heroVisible = true;
  let active = false;
  let pose = 'shy';
  let poseAt = -Infinity;
  let pressedUntil = 0;
  let settleTimer;
  let idleTimer;
  let frame = 0;
  let pointer = null;
  let scrollY = window.scrollY;
  let scrollAt = performance.now();
  let current = null;
  let target = null;

  let hintShown = false;
  let flying = false;
  let flightTimer;
  function updateVisibility() {
    const visible = !document.hidden;
    companion.classList.toggle('is-visible', visible);
    if (visible && !hintShown) {
      hintShown = true;
      companion.classList.add('hint-visible');
      setTimeout(() => companion.classList.remove('hint-visible'), 3500);
    }
  }
  companion.addEventListener('click', () => {
    companion.classList.remove('hint-visible');
    flying = true;
    companion.classList.add('is-flying');
    updateVisibility();
    clearTimeout(flightTimer);
    flightTimer = setTimeout(() => {
      flying = false;
      companion.classList.remove('is-flying');
      updateVisibility();
    }, 2200);
  });

  function setPose(next, force = false) {
    const now = performance.now();
    // Keep gestures readable rather than flickering through every input sample.
    if (!force && (now < pressedUntil || now - poseAt < 160)) return;
    if (next === pose) return;
    pose = next;
    poseAt = now;
    for (const cat of reactiveCats) cat.dataset.pose = pose;
  }

  function resetLean() {
    hero.style.setProperty('--react-x', '0px');
    hero.style.setProperty('--react-y', '0px');
    hero.style.setProperty('--react-lean', '0deg');
    companion.style.setProperty('--react-lean', '0deg');
  }

  function wake() {
    active = true;
    updateVisibility();
    clearTimeout(settleTimer);
    clearTimeout(idleTimer);
    settleTimer = setTimeout(() => {
      setPose('shy', true);
      resetLean();
    }, 650);
    idleTimer = setTimeout(() => {
      active = false;
      updateVisibility();
    }, 2400);
  }

  function animateFollower() {
    frame = 0;
    if (!current || !target || !finePointer.matches || reducedMotion.matches || document.hidden) return;
    current.x += (target.x - current.x) * 0.17;
    current.y += (target.y - current.y) * 0.17;
    companion.style.setProperty('--follow-x', `${current.x.toFixed(1)}px`);
    companion.style.setProperty('--follow-y', `${current.y.toFixed(1)}px`);
    if (Math.hypot(target.x - current.x, target.y - current.y) > 0.3) frame = requestAnimationFrame(animateFollower);
  }

  function follow(x, y) {
    if (!finePointer.matches || reducedMotion.matches) return;
    target = followerPosition(x, y, innerWidth, innerHeight);
    if (!current) current = { ...target };
    if (!frame) frame = requestAnimationFrame(animateFollower);
  }

  function lean(x, y, tilt) {
    if (reducedMotion.matches) return;
    hero.style.setProperty('--react-x', `${x.toFixed(1)}px`);
    hero.style.setProperty('--react-y', `${y.toFixed(1)}px`);
    hero.style.setProperty('--react-lean', `${tilt.toFixed(1)}deg`);
    companion.style.setProperty('--react-lean', `${tilt.toFixed(1)}deg`);
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !finePointer.matches) return;
    const now = performance.now();
    const previous = pointer;
    pointer = { x: event.clientX, y: event.clientY, at: now };
    follow(event.clientX, event.clientY);
    if (!previous) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    const elapsed = Math.max(16, now - previous.at);
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    setPose(pointerPose(dx, dy, Math.hypot(dx, dy) / elapsed));
    lean((event.clientX / innerWidth - 0.5) * 12, (event.clientY / innerHeight - 0.5) * 8, clamp(dx * 0.15, -7, 7));
    wake();
  }, { passive: true });

  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    follow(event.clientX, event.clientY);
    pressedUntil = performance.now() + 200;
    setPose('paw', true);
    wake();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    const now = performance.now();
    const nextY = window.scrollY;
    const delta = nextY - scrollY;
    const elapsed = Math.max(16, now - scrollAt);
    scrollY = nextY;
    scrollAt = now;
    updateVisibility();
    if (Math.abs(delta) < 0.5) return;
    setPose(scrollPose(delta, Math.abs(delta) / elapsed));
    lean(0, clamp(-delta * 0.12, -7, 7), clamp(delta * 0.13, -7, 7));
    // Scrolling without moving the mouse still gets a sensible resting position.
    if (!current) follow(innerWidth - 115, innerHeight - 115);
    wake();
  }, { passive: true });

  const observer = new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting && entry.intersectionRatio > 0.2;
    updateVisibility();
  }, { threshold: [0, 0.2, 1] });
  observer.observe(hero);

  function resetInputMode() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = current = target = null;
    active = false;
    resetLean();
    updateVisibility();
    setPose('shy', true);
  }

  finePointer.addEventListener('change', resetInputMode);
  reducedMotion.addEventListener('change', resetInputMode);
  window.addEventListener('resize', resetInputMode, { passive: true });
  window.addEventListener('blur', resetInputMode);
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = null;
    active = false;
    updateVisibility();
    resetLean();
    setPose('shy', true);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInputMode(); else updateVisibility(); });
  updateVisibility();
}
