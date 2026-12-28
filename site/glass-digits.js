const artwork = document.querySelector('.countdown-art img');
const count = document.querySelector('#new-year-count');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const solid = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');

function drawDigit(text, box) {
  const scene = artwork.getBoundingClientRect();
  if (!box.width || !box.height || !scene.width || !artwork.naturalWidth) return;

  const scale = Math.max(2, Math.min(3, devicePixelRatio));
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const width = canvas.width = Math.round(box.width * scale);
  const height = canvas.height = Math.round(box.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  // Match the illustration's object-fit: cover and bottom-centred crop.
  const zoom = Math.max(scene.width / artwork.naturalWidth, scene.height / artwork.naturalHeight);
  const left = scene.left + (scene.width - artwork.naturalWidth * zoom) / 2;
  const top = scene.bottom - artwork.naturalHeight * zoom;
  ctx.drawImage(artwork, (box.left - left) / zoom, (box.top - top) / zoom,
    box.width / zoom, box.height / zoom, 0, 0, width, height);
  const background = ctx.getImageData(0, 0, width, height).data;

  ctx.clearRect(0, 0, width, height);
  ctx.font = '800 ' + height + 'px ui-rounded, system-ui, sans-serif';
  ctx.textAlign = 'center';
  const metrics = ctx.measureText(text);
  const baseline = (height + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  ctx.fillText(text, width / 2, baseline, width * .91);
  const glyph = ctx.getImageData(0, 0, width, height);
  const pixels = glyph.data;

  // Estimate the slope of the curved rim from the surrounding glyph coverage.
  const radius = Math.max(2, Math.round(height * .052));
  function alpha(x, y) {
    if (x < 0 || x >= width || y < 0 || y >= height) return 0;
    return pixels[(y * width + x) * 4 + 3] / 255;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      if (!pixels[index + 3]) continue;
      let dx = 0;
      let dy = 0;
      for (let r = 1; r <= radius; r++) {
        dx += alpha(x + r, y) - alpha(x - r, y);
        dy += alpha(x, y + r) - alpha(x, y - r);
      }
      dx /= radius;
      dy /= radius;
      const sx = Math.max(0, Math.min(width - 1, Math.round(x + dx * height * .18)));
      const sy = Math.max(0, Math.min(height - 1, Math.round(y + dy * height * .18)));
      const sample = (sy * width + sx) * 4;
      const slope = .54 * dx + .84 * dy;
      const highlight = Math.pow(Math.min(1, Math.abs(slope)), 3);
      const light = 52 * slope + 172 * highlight + 30 * (1 - y / height);
      for (let channel = 0; channel < 3; channel++) {
        pixels[index + channel] = background[sample + channel] * .48 + light;
      }
    }
  }
  ctx.putImageData(glyph, 0, 0);
  return canvas;
}

function renderWheels(node, previous) {
  const box = node.getBoundingClientRect();
  const value = node.textContent;
  const width = Math.min(box.height * .69, box.width * .94 / value.length);
  const start = (box.width - width * value.length) / 2;
  const wheels = document.createDocumentFragment();
  for (let i = 0; i < value.length; i++) {
    const offset = start + i * width;
    const old = previous[i];
    if (old?.dataset.digit === value[i]) {
      old.className = '';
      wheels.append(old);
      continue;
    }
    const digit = drawDigit(value[i], {
      left: box.left + offset, top: box.top, width, height: box.height,
    });
    if (!digit) return;
    digit.dataset.digit = value[i];
    digit.style.left = offset + 'px';
    digit.style.width = width + 'px';
    if (old && !reducedMotion.matches) {
      const delay = (value.length - 1 - i) * 55 + 'ms';
      old.style.animationDelay = digit.style.animationDelay = delay;
      old.className = 'rolling-out';
      digit.className = 'rolling-in';
      old.addEventListener('animationend', () => old.remove(), { once: true });
      digit.addEventListener('animationend', () => digit.classList.remove('rolling-in'), { once: true });
      wheels.append(old);
    }
    wheels.append(digit);
  }
  node.append(wheels);
}

function setupGlass() {
  const digits = [...count.querySelectorAll('strong')];
  const redraw = (node, previous = []) => {
    node.querySelectorAll('canvas').forEach(canvas => canvas.remove());
    if (solid.matches || document.hidden || !artwork.complete) return;
    try {
      renderWheels(node, previous);
    } catch {
      // Text stays visible when the browser restricts canvas readback.
    }
  };
  const refresh = () => digits.forEach(node => redraw(node));
  const resize = new ResizeObserver(refresh);
  resize.observe(artwork);
  resize.observe(count);
  const changes = new MutationObserver(records => {
    if (!count.contains(digits[0])) {
      resize.disconnect();
      changes.disconnect();
      artwork.removeEventListener('load', refresh);
      solid.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      return;
    }
    for (const record of records) {
      if (record.addedNodes[0]?.nodeType !== Node.TEXT_NODE) continue;
      // The timer replaces textContent, detaching the previous wheels with it.
      const previous = [...record.removedNodes].filter(node => node.matches?.('canvas:not(.rolling-out)'));
      redraw(record.target, previous.length === record.target.textContent.length ? previous : []);
    }
  });
  changes.observe(count, { childList: true, subtree: true });
  artwork.addEventListener('load', refresh);
  solid.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
}

if (artwork && count?.querySelector('strong') && 'ResizeObserver' in window && CSS.supports('selector(:has(canvas))')) {
  setupGlass();
}
