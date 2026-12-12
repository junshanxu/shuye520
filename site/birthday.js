// A short welcome shower; no persistent overlay or motion for reduced-motion users.
const button = document.querySelector('#birthday-replay');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let stop = () => {};
export function celebrateBirthday() {
  stop();
  if (motion.matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'birthday-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  const colors = ['#dba59c', '#9db38c', '#e8c875', '#c5b5cf', '#b5cfd0'];
  let width, height, frame, start;
  function resize() {
    width = innerWidth; height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio; canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  resize();
  const pieces = Array.from({ length: width < 600 ? 75 : 125 }, () => ({
    x: Math.random(), y: -30 - Math.random() * height * .8,
    speed: 90 + Math.random() * 95, size: 5 + Math.random() * 6,
    angle: Math.random() * Math.PI, spin: (Math.random() - .5) * 5,
    sway: Math.random() * Math.PI * 2, color: colors[Math.floor(Math.random() * colors.length)]
  }));
  let previous;
  stop = () => {
    cancelAnimationFrame(frame); canvas.remove();
    removeEventListener('resize', resize);
  };
  addEventListener('resize', resize);
  function draw(now) {
    start ??= now; previous ??= now;
    const elapsed = (now - start) / 1000;
    const dt = Math.min((now - previous) / 1000, .05); previous = now;
    if (elapsed > 8 || motion.matches || document.hidden) { stop(); return; }
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, (8 - elapsed) / 1.5);
    for (const p of pieces) {
      p.y += p.speed * dt; p.angle += p.spin * dt;
      ctx.save();
      ctx.translate(p.x * width + Math.sin(elapsed * 1.6 + p.sway) * 35, p.y);
      ctx.rotate(p.angle); ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size * .55, p.size * 1.6);
      ctx.restore();
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}
button.addEventListener('click', celebrateBirthday);
addEventListener('pagehide', () => stop());
celebrateBirthday();
