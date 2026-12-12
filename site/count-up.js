// Cubic ease-out: quick at the start, then gently settling on the exact value.
export function countValueAt(progress, target) {
  const t = Math.min(1, Math.max(0, progress));
  return Math.round(target * (1 - (1 - t) ** 3));
}

export function createCountUp() {
  const states = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (!state || state.played || !entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
      state.played = true;
      state.start = performance.now();
      state.phase = 'running';
      entry.target.dataset.countState = 'running';
      observer.unobserve(entry.target);
      if (!frame) frame = requestAnimationFrame(tick);
    }
  }, { threshold: 0.5 }) : null;

  function finish(element, state) {
    element.textContent = String(state.target);
    element.dataset.countState = 'done';
    state.phase = 'done';
    state.played = true;
    observer?.unobserve(element);
  }

  function discard(element, state) {
    observer?.unobserve(element);
    state.label.remove();
    states.delete(element);
  }

  function tick(now) {
    frame = 0;
    let running = false;
    for (const [element, state] of states) {
      if (!element.isConnected) {
        discard(element, state);
        continue;
      }
      if (state.phase !== 'running') continue;
      const progress = Math.min(1, (now - state.start) / state.duration);
      const value = countValueAt(progress, state.target);
      if (element.textContent !== String(value)) element.textContent = String(value);
      if (progress >= 1) finish(element, state);
      else running = true;
    }
    if (running) frame = requestAnimationFrame(tick);
  }

  function setNumber(element, value, { animate = true } = {}) {
    const previous = states.get(element);
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      if (previous) discard(element, previous);
      element.removeAttribute('aria-hidden');
      delete element.dataset.countTarget;
      delete element.dataset.countState;
      element.style.removeProperty('--count-width');
      element.textContent = String(value);
      return;
    }

    // Discard old birthday nodes after a calendar-date refresh.
    for (const [node, state] of states) if (!node.isConnected && node !== element) discard(node, state);
    const label = previous?.label || document.createElement('span');
    label.className = 'sr-only';
    label.textContent = String(value);
    element.after(label);
    element.setAttribute('aria-hidden', 'true');
    element.dataset.countTarget = String(value);
    element.style.setProperty('--count-width', `${String(value).length}ch`);
    const state = { target: value, label, phase: 'waiting', played: false, start: 0, duration: 900 + Math.min(650, Math.log10(value + 1) * 220) };
    states.set(element, state);
    if (!animate || previous?.played || reducedMotion.matches || !observer || value === 0) finish(element, state);
    else {
      element.textContent = '0';
      element.dataset.countState = 'waiting';
      observer.observe(element);
    }
  }

  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    cancelAnimationFrame(frame);
    frame = 0;
    for (const [element, state] of states) finish(element, state);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    cancelAnimationFrame(frame);
    frame = 0;
    for (const [element, state] of states) if (state.phase === 'running') finish(element, state);
  });
  return { setNumber };
}
