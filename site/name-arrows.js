import { clamp } from './motion-state.js';

// Keep the whole name inside the hero, including when it is near an edge.
export function constrainNameOffset(proposed, base, container, padding = 8) {
  const minX = container.left + padding - base.left;
  const maxX = Math.max(minX, container.right - padding - base.right);
  const minY = container.top + padding - base.top;
  const maxY = Math.max(minY, container.bottom - padding - base.bottom);
  return { x: clamp(proposed.x, minX, maxX), y: clamp(proposed.y, minY, maxY) };
}

export function initNameArrows() {
  const hero = document.querySelector('.hero');
  const art = document.getElementById('pet-cats');
  const svg = document.getElementById('name-arrows');
  const names = [document.getElementById('name-one'), document.getElementById('name-two')];
  const offsets = new Map(names.map(name => [name, { x: 0, y: 0 }]));
  let frame;
  let drag;
  let layoutWidth = hero.clientWidth;

  function textBounds(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
  }

  function sourceAnchor(rect, end, origin, mobile) {
    const centerX = rect.left - origin.left + rect.width / 2;
    const centerY = rect.top - origin.top + rect.height / 2;
    const dx = end.x - centerX;
    const dy = end.y - centerY;
    if ((mobile && Math.abs(dy) > rect.height / 2 + 20) || Math.abs(dy) > Math.abs(dx)) {
      return { x: centerX, y: (dy > 0 ? rect.bottom : rect.top) - origin.top + Math.sign(dy) * 7, nx: 0, ny: Math.sign(dy) };
    }
    return { x: (dx >= 0 ? rect.right : rect.left) - origin.left + (dx >= 0 ? 12 : -12), y: centerY, nx: dx >= 0 ? 1 : -1, ny: 0 };
  }

  function curve(name, end, origin, mobile, isShuye) {
    const start = sourceAnchor(textBounds(name), end, origin, mobile);
    const reach = clamp(Math.hypot(end.x - start.x, end.y - start.y) * 0.32, 36, 170);
    const firstX = start.x + start.nx * reach + (start.nx === 0 ? (isShuye ? 22 : 42) : 0);
    const firstY = start.y + start.ny * reach + (start.ny === 0 ? (isShuye ? -44 : 54) : 0);
    const secondX = end.x + (isShuye ? (mobile ? 23 : -40) : (mobile ? -71 : -53));
    const secondY = end.y + (isShuye ? (mobile ? -68 : -83) : (mobile ? -60 : 34));
    return `M${start.x},${start.y} C${firstX},${firstY} ${secondX},${secondY} ${end.x},${end.y}`;
  }

  function draw() {
    frame = null;
    const bounds = hero.getBoundingClientRect();
    const cats = art.getBoundingClientRect();
    const x = cats.left - bounds.left;
    const y = cats.top - bounds.top;
    const mobile = matchMedia('(max-width: 600px)').matches;
    svg.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    const shuyeEnd = { x: x + cats.width * 0.76, y: y + cats.height * 0.33 };
    const junshanEnd = { x: x + cats.width * 0.29, y: y + cats.height * (mobile ? 0.56 : 0.59) };
    document.getElementById('shuye-arrow').setAttribute('d', curve(names[0], shuyeEnd, bounds, mobile, true));
    document.getElementById('junshan-arrow').setAttribute('d', curve(names[1], junshanEnd, bounds, mobile, false));
  }

  function schedule() {
    if (frame == null) frame = requestAnimationFrame(draw);
  }

  function baseBounds(name) {
    const rect = textBounds(name);
    const offset = offsets.get(name);
    return { left: rect.left - offset.x, right: rect.right - offset.x, top: rect.top - offset.y, bottom: rect.bottom - offset.y };
  }

  function place(name, proposed, base = baseBounds(name)) {
    const offset = constrainNameOffset(proposed, base, hero.getBoundingClientRect());
    offsets.set(name, offset);
    name.style.setProperty('--name-x', `${offset.x}px`);
    name.style.setProperty('--name-y', `${offset.y}px`);
    schedule();
  }

  function finishDrag(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.pointerId)) return;
    const current = drag;
    drag = null;
    current.name.classList.remove('is-dragging');
    if (current.name.hasPointerCapture(current.pointerId)) current.name.releasePointerCapture(current.pointerId);
    schedule();
  }

  for (const name of names) {
    name.classList.add('draggable-name');
    name.tabIndex = 0;
    name.setAttribute('role', 'button');
    name.setAttribute('aria-label', `${name.textContent}，可拖动；方向键移动，Home 复位`);
    name.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      event.preventDefault();
      const offset = offsets.get(name);
      drag = { name, pointerId: event.pointerId, x: event.clientX, y: event.clientY, offset: { ...offset }, base: baseBounds(name) };
      name.setPointerCapture(event.pointerId);
      name.classList.add('is-dragging');
    });
    name.addEventListener('lostpointercapture', finishDrag);
    name.addEventListener('keydown', event => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (direction) {
        event.preventDefault();
        const offset = offsets.get(name);
        const step = event.shiftKey ? 24 : 8;
        place(name, { x: offset.x + direction[0] * step, y: offset.y + direction[1] * step });
      } else if (['Home', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        place(name, { x: 0, y: 0 });
      }
    });
  }

  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    place(drag.name, { x: drag.offset.x + event.clientX - drag.x, y: drag.offset.y + event.clientY - drag.y }, drag.base);
  }, { passive: false });
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);

  const observer = new ResizeObserver(schedule);
  observer.observe(hero);
  observer.observe(art);
  for (const name of names) observer.observe(name);
  document.fonts.ready.then(schedule);
  window.addEventListener('resize', () => {
    if (Math.abs(hero.clientWidth - layoutWidth) < 1) {
      schedule();
      return;
    }
    layoutWidth = hero.clientWidth;
    finishDrag();
    // A new breakpoint gets a fresh layout, so names never end up off-screen.
    for (const name of names) place(name, { x: 0, y: 0 });
    schedule();
  }, { passive: true });
  window.addEventListener('blur', () => finishDrag());
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishDrag(); });
  schedule();
}
