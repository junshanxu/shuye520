import { loadPhotos, photoButton, resetBadges } from './photo-viewer.js?v=paper1';
import { cityStamp, setupGacha } from './gacha.js?v=20261225-coin';

const timeline = document.querySelector('.timeline');
let loaded = false;
const provinces = { 日照: '山东', 上饶: '江西', 郑州: '河南', 开封: '河南', 衢州: '浙江', 杭州: '浙江', 婺源: '江西', 义乌: '浙江' };

const panel = document.querySelector('#trip-photos');
const grid = panel.querySelector('.album-grid');
const statusLine = document.querySelector('.trip-status');

const coverObserver = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const image = entry.target;
    image.src = image.dataset.src;
    coverObserver.unobserve(image);
  }
}, { root: timeline, rootMargin: '0px 140px' });

timeline.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const direction = event.key === 'ArrowLeft' ? -1 : 1;
  const row = event.target.closest('li');
  const target = direction > 0 ? row?.nextElementSibling : row?.previousElementSibling;
  const button = target?.querySelector('button');
  if (button) {
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest', inline:'nearest'});
  }
});

// 桌面端也支持像手机一样直接拖动画布。
let dragStartX = 0;
let dragStartScroll = 0;
let dragging = false;
timeline.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' || event.button !== 0) return;
  dragStartX = event.clientX;
  dragStartScroll = timeline.scrollLeft;
  dragging = true;
});
timeline.addEventListener('pointermove', event => {
  if (!dragging) return;
  const distance = event.clientX - dragStartX;
  if (!timeline.hasPointerCapture(event.pointerId)) {
    if (Math.abs(distance) <= 4) return;
    timeline.setPointerCapture(event.pointerId);
  }
  event.preventDefault();
  timeline.scrollLeft = dragStartScroll - distance;
});
timeline.addEventListener('pointerleave', event => {
  if (!timeline.hasPointerCapture(event.pointerId)) dragging = false;
});
timeline.addEventListener('pointerup', () => { dragging = false; });
timeline.addEventListener('pointercancel', () => { dragging = false; });

// 保留原始相册顺序，优先使用风景、食物等作为时间线封面。
const coverNames = new Set(['005','007','008','012','015','017','020','022','028','031','036','039','042']
  .map(id => '/album/' + id + '-thumb.jpg'));

async function loadTimeline() {
  if (loaded) return;
  loaded = true;
  statusLine.textContent = '正在翻开相册…';
  try {
    const photos = await loadPhotos();
    setupGacha(photos);
    const groups = new Map();
    for (const photo of photos) {
      if (photo.locked || photo.travel === false) continue;
      const date = photo.date;
      const key = `${date}|${photo.city}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(photo);
    }
    for (const [key, items] of groups) {
      const [date, city] = key.split('|');
      const displayCity = `${provinces[city] || ''}${city}`;
      let row = [...timeline.querySelectorAll('li')].find(li =>
        li.querySelector('time')?.dateTime === date && li.querySelector('h3')?.textContent.trim() === displayCity);
      if (!row) {
        row = document.createElement('li');
        const dot = document.createElement('span');
        dot.className = 'timeline-dot filled';
        dot.setAttribute('aria-hidden', 'true');
        const time = document.createElement('time');
        time.dateTime = date;
        time.textContent = date.replaceAll('-', '.');
        const heading = document.createElement('h3');
        heading.textContent = displayCity;
        row.append(dot, time, heading);
        const next = [...timeline.querySelectorAll('li')].find(li => {
          const existing = li.querySelector('time')?.dateTime;
          return !existing || existing > date;
        });
        timeline.insertBefore(row, next || null);
      }
      const cover = document.createElement('button');
      cover.type = 'button';
      cover.className = 'trip-cover';
      cover.setAttribute('aria-controls', 'trip-photos');
      cover.setAttribute('aria-expanded', 'false');
      cover.setAttribute('aria-label', displayCity + ' ' + date + '，查看 ' + items.length + ' 张照片');
      const preview = new Image();
      preview.alt = '';
      preview.draggable = false;
      preview.loading = 'lazy';
      preview.decoding = 'async';
      const visible = items.filter(photo => !photo.locked);
      const coverPhoto = visible.find(photo => coverNames.has(photo.thumb)) || visible[0];
      if (coverPhoto) {
        cover.append(preview);
        if (coverObserver) {
          preview.dataset.src = coverPhoto.preview;
          coverObserver.observe(preview);
        } else {
          preview.src = coverPhoto.preview;
        }
      } else {
        cover.classList.add('locked-photo');
      }
      cover.addEventListener('click', () => {
        const closing = cover.getAttribute('aria-expanded') === 'true';
        timeline.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
        panel.hidden = closing;
        grid.replaceChildren();
        resetBadges();
        if (closing) return;
        cover.setAttribute('aria-expanded', 'true');
        panel.querySelector('h3').replaceChildren(cityStamp(city), displayCity + ' · ' + date.replaceAll('-', '.'));
        cover.scrollIntoView({block:'nearest', inline:'nearest'});
        items.forEach((photo, index) => grid.append(photoButton(items, index)));
        const bottom = panel.getBoundingClientRect().bottom;
        if (bottom > window.innerHeight) {
          const distance = Math.min(bottom - window.innerHeight + 16, panel.getBoundingClientRect().top - 76);
          if (distance > 0) window.scrollBy({top:distance});
        }
      });
      row.append(cover);
    }
    statusLine.textContent = '';
  } catch (error) {
    loaded = false;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'timeline-toggle';
    retry.textContent = '相册加载失败，点此重试';
    retry.onclick = loadTimeline;
    statusLine.replaceChildren(retry);
    console.error(error);
  }
}
loadTimeline();
