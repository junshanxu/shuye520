const photoCounts = new Map();
const photoBadges = new Map();
const origin = location.hostname === 'junshanxu.github.io' ? 'https://shuye520.space' : location.origin;
const turnstileSiteKey = '0x4AAAAAAGlclp5zlCfkv98O';
let turnstileScript;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  turnstileScript ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable'));
    script.onerror = () => reject(new Error('Turnstile failed to load'));
    document.head.append(script);
  });
  return turnstileScript;
}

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
  const response = await fetch(`${origin}/album/photos.json?v=20261213-lock`);
  if (!response.ok) throw new Error('照片数据加载失败');
  const photos = await response.json();
  void loadCounts();
  // 两个站点都用原始大图路径作为浏览计数的键。
  return photos.map(photo => ({
    ...photo,
    date: normalDate(photo.date),
    preview: photo.locked ? null : new URL(photo.thumb, origin).href,
    imageUrl: photo.locked ? null : new URL(photo.large, origin).href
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
    if (!items[index].locked) window.location.href = items[index].imageUrl;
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

function unlockPhoto(photo, button) {
  if (location.hostname === 'junshanxu.github.io') {
    const dialog = document.createElement('dialog');
    dialog.className = 'photo-unlock';
    dialog.innerHTML = '<p>为保护这张照片，请在主站完成安全验证。</p><a href="https://shuye520.space/memories/">打开主站相册</a><button type="button">关闭</button>';
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-unlock';
  dialog.setAttribute('aria-label', '解锁照片');
  dialog.innerHTML = `
    <form>
      <span class="douni douni-shy" aria-hidden="true"></span>
      <label>输入密码查看照片
        <input type="password" inputmode="numeric" autocomplete="off" autofocus
               required pattern="[0-9]{4}" maxlength="4" placeholder="4 位数字">
      </label>
      <div class="turnstile-check" aria-label="安全验证"></div>
      <p role="status"></p>
      <button type="button">取消</button>
      <button type="submit">解锁</button>
    </form>`;
  const input = dialog.querySelector('input');
  const submit = dialog.querySelector('[type=submit]');
  const status = dialog.querySelector('[role=status]');
  const controller = new AbortController();
  let turnstile;
  let widgetId;
  let challengeToken = '';
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  dialog.onclose = () => {
    controller.abort();
    input.value = '';
    dialog.remove();
  };
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!challengeToken) {
      status.textContent = '请先完成安全验证';
      return;
    }
    submit.disabled = true;
    status.textContent = '正在解锁…';
    try {
      const response = await fetch(`${origin}/api/locked-photo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo: photo.large, pin: input.value, 'cf-turnstile-response': challengeToken }),
        signal: controller.signal,
        cache: 'no-store'
      });
      if (response.status === 403 || response.status === 429) {
        const result = await response.json().catch(() => ({}));
        if (result.error === 'challenge_failed') {
          challengeToken = '';
          if (turnstile && widgetId !== undefined) turnstile.reset(widgetId);
          status.textContent = '安全验证未通过，请重试';
        } else {
          status.textContent = response.status === 403 ? '密码不正确，请重试' : '尝试次数过多，请 5 分钟后再试';
        }
        input.value = '';
        input.focus();
        return;
      }
      if (!response.ok || response.headers.get('content-type') !== 'image/jpeg') throw new Error();
      const reader = new FileReader();
      reader.onload = () => {
        if (!dialog.open) return;
        dialog.close();
        showPhoto([{ ...photo, imageUrl: reader.result }], 0, button);
      };
      reader.readAsDataURL(await response.blob());
    } catch {
      status.textContent = '照片加载失败，请重试';
    } finally {
      submit.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
  loadTurnstile().then(api => {
    if (!dialog.open) return;
    turnstile = api;
    widgetId = api.render(dialog.querySelector('.turnstile-check'), {
      sitekey: turnstileSiteKey,
      action: 'locked_photo',
      theme: 'light',
      callback: token => { challengeToken = token; status.textContent = ''; },
      'expired-callback': () => { challengeToken = ''; },
      'error-callback': () => { challengeToken = ''; status.textContent = '安全验证加载失败，请刷新后重试'; }
    });
  }).catch(() => {
    if (dialog.open) status.textContent = '安全验证暂时不可用，请刷新后重试';
  });
}

export function photoButton(items, index) {
  const photo = items[index];
  const button = document.createElement('button');
  button.type = 'button';
  if (photo.locked) {
    button.className = 'locked-photo';
    button.setAttribute('aria-label', `${photo.date} 照片已锁定，点击输入密码`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => unlockPhoto(photo, button);
    return button;
  }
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
  button.addEventListener('click', () => {
    const visible = items.filter(item => !item.locked);
    showPhoto(visible, visible.indexOf(photo), button);
  });
  return button;
}
