const timeline = document.querySelector('.timeline');
const timelineDetails = document.querySelector('.timeline-details');
let loaded = false;
const photoCounts = new Map();
const photoBadges = new Map();

function preventPhotoSaving(event) {
  if (event.target instanceof Element && event.target.closest('.album-grid, .trip-cover, .pswp')) {
    event.preventDefault();
  }
}

document.addEventListener('contextmenu', preventPhotoSaving);
document.addEventListener('dragstart', preventPhotoSaving);

function updatePhotoCount(photo, count) {
  const value = Math.max(photoCounts.get(photo) || 0, count);
  photoCounts.set(photo, value);
  const badge = photoBadges.get(photo);
  if (badge) badge.textContent = `浏览 ${value}`;
}

async function recordPhotoView(photo) {
  try {
    const response = await fetch('https://shuye520.space/api/photo-views', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Photo-View': 'record' },
      body: JSON.stringify({ photo })
    });
    if (!response.ok) return;
    const result = await response.json();
    updatePhotoCount(photo, result.count);
  } catch (error) {
    console.error('照片浏览次数记录失败', error);
  }
}
const provinces = { 日照: '山东', 上饶: '江西', 郑州: '河南', 开封: '河南', 衢州: '浙江', 杭州: '浙江', 婺源: '江西', 义乌: '浙江' };

function normalDate(value) {
  const [year, month, day] = value.split('.');
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
}

let photoSwipeModule;
async function showPhoto(items, index, city, button) {
  try {
    photoSwipeModule ||= import('./photoswipe/photoswipe.esm.js');
    const { default: PhotoSwipe } = await photoSwipeModule;
    const dataSource = items.map(photo => ({
      src: photo.imageUrl,
      msrc: photo.thumb,
      width: photo.width,
      height: photo.height,
      alt: `${city}的照片`,
      photo
    }));
    const viewer = new PhotoSwipe({
      dataSource,
      index,
      bgOpacity: 0.93,
      showHideAnimationType: 'fade',
      returnFocus: true,
      closeTitle: '关闭',
      zoomTitle: '缩放',
      arrowPrevTitle: '上一张',
      arrowNextTitle: '下一张',
      errorMsg: '照片加载失败，请重试'
    });
    viewer.on('uiRegister', () => {
      viewer.ui.registerElement({
        name: 'photo-caption',
        order: 9,
        appendTo: 'root',
        onInit: (element, pswp) => {
          pswp.on('change', () => {
            const photo = pswp.currSlide.data.photo;
            const parts = [city];
            if (photo.taken) parts.push(`拍摄于 ${photo.taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1.$2.$3')}`);
            if (photo.location) parts.push(`拍摄地 ${photo.location}`);
            element.textContent = parts.join(' · ');
          });
        }
      });
    });
    viewer.on('change', () => {
      const photo = viewer.currSlide?.data?.photo;
      if (photo) recordPhotoView(photo.large);
    });
    viewer.on('destroy', () => button.focus());
    viewer.init();
  } catch (error) {
    console.error(error);
    window.location.href = items[index].imageUrl;
  }
}

const panel = document.querySelector('#trip-photos');
const grid = panel.querySelector('.album-grid');
const statusLine = document.querySelector('.trip-status');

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

async function loadCounts() {
    try {
      const countsResponse = await fetch('https://shuye520.space/api/photo-views', { cache: 'no-store' });
      if (countsResponse.ok) {
        const data = await countsResponse.json();
        for (const [photo, count] of Object.entries(data.counts)) updatePhotoCount(photo, count);
      }
    } catch (error) {
      console.error('照片浏览次数加载失败', error);
    }
}

// 保留原始相册顺序，优先使用风景、食物等作为时间线封面。
const coverNames = new Set(['005','007','008','012','015','017','020','022','028','031','036','039','042']
  .map(id => '/album/' + id + '-thumb.jpg'));

async function loadTimeline() {
  if (loaded) return;
  loaded = true;
  statusLine.textContent = '正在翻开相册…';
  try {
    const response = await fetch('https://shuye520.space/album/photos.json?v=20261213-trips');
    if (!response.ok) throw new Error('照片数据加载失败');
    const photos = await response.json();
    void loadCounts();
    const groups = new Map();
    for (const photo of photos) {
      // The counter uses the original path as its key on both domains.
      photo.imageUrl = new URL(photo.large, response.url).href;
      photo.preferredCover = coverNames.has(photo.thumb);
      photo.thumb = new URL(photo.thumb, response.url).href;
      const date = normalDate(photo.date);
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
      preview.src = (items.find(photo => photo.preferredCover) || items[0]).thumb;
      cover.append(preview);
      cover.addEventListener('click', () => {
        const closing = cover.getAttribute('aria-expanded') === 'true';
        timeline.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
        panel.hidden = closing;
        grid.replaceChildren();
        photoBadges.clear();
        if (closing) return;
        cover.setAttribute('aria-expanded', 'true');
        panel.querySelector('h3').textContent = displayCity + ' · ' + date.replaceAll('-', '.');
        cover.scrollIntoView({block:'nearest', inline:'nearest'});
        for (const [index, photo] of items.entries()) {
          const button = document.createElement('button');
          button.type = 'button';
          button.setAttribute('aria-label', `查看${city}第 ${index + 1} 张照片`);
          const image = document.createElement('img');
          image.src = photo.thumb;
          image.alt = '';
          image.draggable = false;
          image.loading = 'lazy';
          image.decoding = 'async';
          const badge = document.createElement('span');
          badge.className = 'photo-views';
          badge.textContent = `浏览 ${photoCounts.get(photo.large) || 0}`;
          photoBadges.set(photo.large, badge);
          button.append(image, badge);
          button.addEventListener('click', () => showPhoto(items, index, city, button));
          grid.append(button);
        }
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
