import { config } from './config.js?v=20261213-calendar';
import { calendarDate, nextOccurrence } from './dates.js';
import { initDouniMotion } from './douni-motion.js?v=20261210-persistent-cat';
import { initNameArrows } from './name-arrows.js';
import { createCountUp } from './count-up.js';

const byId = id => document.getElementById(id);
const dotted = date => date.replaceAll('-', '.');
let renderedDate;
const { setNumber } = createCountUp();

byId('name-one').textContent = config.names[0];
byId('name-two').textContent = config.names[1];
document.title = `${config.title} · ${config.names.join('与')}的恋爱纪念页`;
byId('hero-title').setAttribute('aria-label', config.names.join('与'));
initNameArrows();

function whenNear(element, load) {
  if (!('IntersectionObserver' in window)) return load();
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    load();
  }, { rootMargin: '120px 0px' });
  observer.observe(element);
}

whenNear(byId('blessing-action'), () => import('./blessing.js?v=20261210-grouped'));

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const entrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entrance.unobserve(entry.target);
      entry.target.classList.add('entering');
    }
  });
  for (const section of document.querySelectorAll('#main > section')) {
    if (section.getBoundingClientRect().top >= innerHeight) entrance.observe(section);
  }
}

const sticker = document.querySelector('.sticker-trigger');
if (sticker && 'IntersectionObserver' in window) {
  const companion = byId('douni-companion');
  const avatar = sticker.querySelector('img');
  const greet = () => avatar.classList.add('is-greeting');
  const stickerVisibility = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    companion.classList.toggle('near-sticker', entry.isIntersecting);
    if (entry.intersectionRatio >= .5 && matchMedia('(hover: none)').matches) {
      if (avatar.complete) greet();
      else avatar.addEventListener('load', greet, { once: true });
    }
  }, { threshold: [0, .5] });
  stickerVisibility.observe(sticker);
}

function renderDates() {
  const today = calendarDate();
  if (today === renderedDate) return;
  const animate = renderedDate === undefined;
  byId('today-date').textContent = dotted(today);
  byId('today-date').dateTime = today;
  if (config.metDate) {
    byId('met-date').textContent = dotted(config.metDate);
    byId('met-date').dateTime = config.metDate;
  } else if (config.metYear) {
    byId('met-date').textContent = `${config.metYear} 年`;
    byId('met-date').dateTime = String(config.metYear);
  }
  const anniversary = nextOccurrence(config.specialDay, today);
  byId('anniversary-label').textContent = anniversary.days === 0 ? '今天真好' : '特别的日子';
  setNumber(byId('anniversary-days'), anniversary.days === 0 ? '今' : anniversary.days, { animate });
  byId('anniversary-unit').textContent = '天';
  byId('anniversary-date').textContent = dotted(anniversary.date);
  byId('anniversary-date').dateTime = anniversary.date;
  const container = byId('birthday-content');
  container.replaceChildren();
  for (const person of config.birthdays) {
    const row = document.createElement('div');
    row.className = 'birthday-row';
    const label = document.createElement('p');
    label.textContent = person.name;
    const count = document.createElement('p');
    count.className = 'birthday-count';
    if (person.date) {
      const next = nextOccurrence(person.date, today);
      const date = document.createElement('small');
      date.textContent = person.date.replace('-', '.');
      label.append(date);
      if (next.days === 0) count.textContent = '生日快乐';
      else {
        const number = document.createElement('strong');
        count.append(number, document.createTextNode(' 天'));
        setNumber(number, next.days, { animate });
      }
    } else count.textContent = '待补';
    row.append(label, count);
    container.append(row);
  }
  renderedDate = today;
}

renderDates();
setInterval(renderDates, 30_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    renderDates();
  }
});
initDouniMotion();

let petTimer;
byId('pet-cats').addEventListener('click', () => {
  byId('cat-speech').textContent = byId('cat-speech').textContent ? '' : '豆泥送来一个抱抱。';
  const cats = byId('hero-cats');
  clearTimeout(petTimer);
  cats.classList.remove('is-petted');
  requestAnimationFrame(() => {
    cats.classList.add('is-petted');
    petTimer = setTimeout(() => cats.classList.remove('is-petted'), 650);
  });
});

