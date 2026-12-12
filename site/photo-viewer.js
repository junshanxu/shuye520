const photoCounts = new Map();
const photoBadges = new Map();
const origin = location.hostname === 'junshanxu.github.io' ? 'https://shuye520.space' : location.origin;

export function resetBadges() {
  photoBadges.clear();
}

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
  for (const badge of photoBadges.get(photo) || []) badge.textContent = `浏览 ${value}`;
}

async function recordPhotoView(photo) {
  try {
    const response = await fetch(`${origin}/api/photo-views`, {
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
function normalDate(value) {
  const [year, month, day] = value.split('.');
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
}

export async function loadPhotos() {
  const response = await fetch(`${origin}/album/photos.json?v=20261213-book`);
  if (!response.ok) throw new Error('照片数据加载失败');
  const photos = await response.json();
  void loadCounts();
  // 两个站点都用原始大图路径作为浏览计数的键。
  return photos.map(photo => ({
    ...photo,
    date: normalDate(photo.date),
    preview: new URL(photo.thumb, origin).href,
    imageUrl: new URL(photo.large, origin).href
  }));
}

let photoSwipeModule;
async function showPhoto(items, index, button) {
  try {
    photoSwipeModule ||= import('./photoswipe/photoswipe.esm.js');
    const { default: PhotoSwipe } = await photoSwipeModule;
    const dataSource = items.map(photo => ({
      src: photo.imageUrl,
      msrc: photo.preview,
      width: photo.width,
      height: photo.height,
      alt: `${photo.city || photo.date}的照片`,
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
            const parts = photo.city ? [photo.city] : [];
            if (photo.taken) parts.push(`拍摄于 ${photo.taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1.$2.$3')}`);
            else parts.push(photo.date.replaceAll('-', '.'));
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

async function loadCounts() {
  try {
    const response = await fetch(`${origin}/api/photo-views`, { cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      for (const [photo, count] of Object.entries(data.counts)) updatePhotoCount(photo, count);
    }
  } catch (error) {
    console.error('照片浏览次数加载失败', error);
  }
}

export function photoButton(items, index) {
  const photo = items[index];
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', `查看${photo.city || ''} ${photo.date}，第 ${index + 1} 张照片`);
  const image = document.createElement('img');
  image.src = photo.preview;
  image.alt = '';
  image.draggable = false;
  image.loading = 'lazy';
  image.decoding = 'async';
  const badge = document.createElement('span');
  badge.className = 'photo-views';
  badge.textContent = `浏览 ${photoCounts.get(photo.large) || 0}`;
  if (!photoBadges.has(photo.large)) photoBadges.set(photo.large, []);
  photoBadges.get(photo.large).push(badge);
  button.append(image, badge);
  button.addEventListener('click', () => showPhoto(items, index, button));
  return button;
}
