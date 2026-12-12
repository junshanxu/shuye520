import { calendarDate } from './dates.js';

const pair = document.querySelector('.hug-pair');
const hint = pair.querySelector('.hug-hint');
const tip = document.querySelector('.birthday-tip');
const content = document.querySelector('#birthday-content');
const defaultTip = tip.textContent;
const defaultHint = hint.textContent;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let hugTimer, partyTimer, hugs = 0;

reduced.addEventListener('change', () => {
  document.querySelectorAll('#days .burst').forEach(node => node.remove());
});

function burst(button, hearts) {

  const card = button.closest('.day-card');
  card.querySelectorAll('.burst').forEach(node => node.remove());
  if (reduced.matches) return;
  const colors = hearts ? ['#f14f60','#ce364f','#ff8580'] : ['#e55e50','#4ba899','#f6ac26','#cb7daf','#ee8145'];
  const bounds = card.getBoundingClientRect();
  const origin = button.getBoundingClientRect();
  for (let i = 0; i < 16; i++) {
    const particle = document.createElement('span');
    particle.className = 'burst';
    particle.setAttribute('aria-hidden', 'true');
    particle.textContent = hearts ? '♥' : ['★','●','✦','▰'][i % 4];
    particle.style.color = colors[i % colors.length];
    particle.style.left = origin.left - bounds.left + origin.width * .5 + 'px';
    particle.style.top = origin.top - bounds.top + origin.height * .5 + 'px';
    particle.style.setProperty('--x', (Math.random() - (hearts ? .5 : .18)) * bounds.width * .75 + 'px');
    particle.style.setProperty('--y', (hearts ? -45 - Math.random()*115 : Math.random()*210-130) + 'px');
    particle.style.setProperty('--r', (Math.random()-.5)*(hearts ? 70 : 480)+'deg');
    particle.addEventListener('animationend', () => particle.remove(), {once:true});
    particle.addEventListener('animationcancel', () => particle.remove(), {once:true});
    card.append(particle);
  }
}

pair.addEventListener('click', () => {
  clearTimeout(hugTimer);
  pair.classList.add('is-hugging');
  hint.textContent = ['抱紧泥啦！','再贴贴～','最喜欢泥 ♡'][hugs++ % 3];
  burst(pair, true);
  hugTimer = setTimeout(() => {
    pair.classList.remove('is-hugging');
    hint.textContent = defaultHint;
  }, 2200);
});

// 日期切换时首页会重新创建生日行。
function addPartyButtons() {
  content.querySelectorAll('.birthday-row').forEach((row, index) => {
    if (row.querySelector('button')) return;
    const name = row.querySelector('p').firstChild.textContent;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'party-cat';
    button.title = '给' + name + '撒彩带';
    button.setAttribute('aria-label', button.title);
    const cat = document.createElement('span');
    cat.className = 'douni';
    cat.setAttribute('aria-hidden', 'true');
    if (index === 0) cat.dataset.pose = 'happy';
    else cat.classList.add('party-hat');
    button.append(cat);
    button.addEventListener('click', () => {
      clearTimeout(partyTimer);
      content.querySelector('.celebrating')?.classList.remove('celebrating');
      button.classList.add('celebrating');
      tip.textContent = name + (index === 0 ? '，愿泥天天笑得甜甜的！' : '，愿泥的小愿望都成真！');
      burst(button, false);
      partyTimer = setTimeout(() => {
        button.classList.remove('celebrating');
        tip.textContent = defaultTip;
      }, 3000);
    });
    row.prepend(button);
  });
}
new MutationObserver(addPartyButtons).observe(content, {childList:true});
addPartyButtons();

const note = document.querySelector('.love-note');
document.querySelector('.letter-open').addEventListener('click', () => {
  const today = calendarDate();
  const date = note.querySelector('time');
  date.dateTime = today;
  date.textContent = today.replaceAll('-', '.');
  note.showModal();
});
note.querySelector('.note-close').addEventListener('click', () => note.close());
note.addEventListener('click', event => {
  if (event.target !== note) return;
  const box = note.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) note.close();
});

// 浮动豆泥只在挡到卡片时让位。
const companion = document.querySelector('#douni-companion');
const cards = document.querySelector('.countdown-grid');
if (companion && 'IntersectionObserver' in window) {
  let observer;
  function watchCards() {
    observer?.disconnect();
    const top = Math.max(0, window.innerHeight - 158);
    const overlapping = new Set();
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) overlapping.add(entry.target);
        else overlapping.delete(entry.target);
      }
      companion.classList.toggle('cards-overlap', overlapping.size > 0);
    }, {rootMargin:'-' + top + 'px 0px 0px 0px'});
    observer.observe(cards);
    observer.observe(document.querySelector('#trip-track'));
    observer.observe(document.querySelector('#trip-photos'));
  }
  watchCards();
  window.addEventListener('resize', watchCards);
}
