const units = [
  ['new-year-days', 'days'],
  ['new-year-hours', 'hours'],
  ['new-year-minutes', 'minutes'],
  ['new-year-seconds', 'seconds'],
];

export function newYearState(now = new Date()) {
  const target = new Date(2027, 0, 1).getTime();
  let remaining = Math.max(0, target - now.getTime());
  const arrived = remaining === 0;
  const days = Math.floor(remaining / 86_400_000);
  remaining %= 86_400_000;
  const hours = Math.floor(remaining / 3_600_000);
  remaining %= 3_600_000;
  const minutes = Math.floor(remaining / 60_000);
  remaining %= 60_000;
  return { days, hours, minutes, seconds: Math.floor(remaining / 1000), arrived };
}

function padded(value) { return String(value).padStart(2, '0'); }

function render() {
  const state = newYearState();
  const count = document.getElementById('new-year-count');
  if (state.arrived) {
    document.getElementById('new-year-heading').textContent = '新年快乐，往后也一起';
    count.textContent = '你好，2027！';
  } else {
    for (const [id, key] of units) {
      const node = document.getElementById(id);
      const value = key === 'days' ? String(state[key]) : padded(state[key]);
      if (node.textContent !== value) {
        node.textContent = value;
        node.classList.remove('is-ticking');
        requestAnimationFrame(() => node.classList.add('is-ticking'));
      }
    }
  }
}
if (typeof document !== 'undefined') {
  render();
  setInterval(render, 250);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
}
