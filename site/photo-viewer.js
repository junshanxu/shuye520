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
    const timeout = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.onload = script.onerror = null;
      script.remove();
      turnstileScript = undefined;
      reject(new Error('Turnstile failed to load'));
    }
    script.onload = () => {
      clearTimeout(timeout);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });
  return turnstileScript;
}

export function resetBadges() {
  photoBadges.clear();
}

function preventPhotoSaving(event) {
  if (event.target instanceof Element && event.target.closest('.album-grid, .trip-cover, .pswp, .memory-print')) {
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
  if (!value) return '';
  const [year, month, day] = value.split('.');
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
}

export async function loadPhotos() {
  const response = await fetch(`${origin}/album/photos.json?v=20261224-private`);
  if (!response.ok) throw new Error('照片数据加载失败');
  const photos = await response.json();
  // 两个站点都用原始大图路径作为浏览计数的键。
  return photos.map(photo => ({
    ...photo,
    date: normalDate(photo.date),
    live: !photo.locked && photo.live ? new URL(photo.live, origin).href : null,
    preview: photo.locked ? null : new URL(photo.thumb, origin).href,
    imageUrl: photo.locked ? null : new URL(photo.large, origin).href
  }));
}

function attachLivePlayer(button, viewer) {
  let video;
  const label = button.querySelector('span');
  function stop() {
    if (video) {
      const current = video;
      video = null;
      current.pause();
      current.removeAttribute('src');
      current.load();
      current.remove();
    }
    label.textContent = '实况';
    button.setAttribute('aria-pressed', 'false');
  }
  function resize() {
    if (!video) return;
    const { content } = viewer.currSlide;
    video.width = content.displayedImageWidth;
    video.height = content.displayedImageHeight;
  }
  viewer.on('change', () => {
    stop();
    button.hidden = !viewer.currSlide.data.photo.live;
  });
  viewer.on('imageSizeChange', resize);
  viewer.on('close', stop);
  viewer.on('destroy', stop);
  button.onclick = async () => {
    if (video) return stop();
    const slide = viewer.currSlide;
    if (!slide.data.photo.live) return;
    const player = document.createElement('video');
    video = player;
    player.className = 'live-frame';
    player.playsInline = true;
    player.muted = true;
    player.disablePictureInPicture = true;
    player.src = slide.data.photo.live;
    resize();
    slide.container.append(player);
    button.setAttribute('aria-pressed', 'true');
    player.onended = () => {
      if (player === video) stop();
    };
    player.onerror = () => {
      if (player !== video) return;
      stop();
      label.textContent = '播放失败，重试';
    };
    try {
      await player.play();
      if (player === video) player.classList.add('playing');
    } catch {
      player.onerror();
    }
  };
}

let photoSwipeModule;
async function showPhoto(items, index, button) {
  try {
    photoSwipeModule ||= import('./photoswipe/photoswipe.esm.js');
    const { default: PhotoSwipe } = await photoSwipeModule;
    const useHDR = window.matchMedia('(dynamic-range: high)').matches;
    const dataSource = items.map(photo => ({
      src: useHDR && photo.hdr && !photo.locked ? new URL(photo.hdr, origin).href : photo.imageUrl,
      msrc: photo.preview,
      width: photo.width,
      height: photo.height,
      alt: photo.caption || `${photo.city || photo.date}的照片`,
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
        name: 'live',
        order: 8,
        isButton: true,
        title: '播放或停止实况照片',
        html: '<i class="live-icon" aria-hidden="true"></i><span aria-live="polite">实况</span>',
        onInit: attachLivePlayer
      });
      viewer.ui.registerElement({
        name: 'photo-caption',
        order: 9,
        appendTo: 'root',
        onInit: (element, pswp) => {
          pswp.on('change', () => {
            const photo = pswp.currSlide.data.photo;
            const parts = [photo.caption, photo.city].filter(Boolean);
            if (photo.taken) parts.push(`拍摄于 ${photo.taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1.$2.$3')}`);
            else if (photo.date) parts.push(photo.date.replaceAll('-', '.'));
            if (photo.location) parts.push(`拍摄地 ${photo.location}`);
            element.textContent = parts.join(' · ');
          });
        }
      });
    });
    viewer.on('change', () => {
      const photo = viewer.currSlide?.data?.photo;
      if (photo && !photo.locked) recordPhotoView(photo.large);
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
    dialog.innerHTML = '<p>为保护这张照片，请在主站完成安全验证。</p><a href="https://shuye520.space/memories/#private">打开主站相册</a><button type="button">关闭</button>';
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
      <button type="button" class="retry-check" hidden>重新验证</button>
      <button type="button" class="cancel">取消</button>
      <button type="submit" disabled>解锁</button>
    </form>`;
  const input = dialog.querySelector('input');
  const submit = dialog.querySelector('[type=submit]');
  const status = dialog.querySelector('[role=status]');
  const controller = new AbortController();
  let turnstile;
  let widgetId;
  let challengeToken = '';
  const check = dialog.querySelector('.turnstile-check');
  const retry = dialog.querySelector('.retry-check');
  function clearChallenge() {
    challengeToken = '';
    submit.disabled = true;
  }
  function challengeFailed() {
    clearChallenge();
    status.textContent = '安全验证加载失败';
    retry.hidden = false;
  }
  function removeWidget() {
    if (widgetId !== undefined) turnstile.remove(widgetId);
    widgetId = undefined;
  }
  async function startChallenge(message = '正在加载安全验证…') {
    clearChallenge();
    retry.hidden = true;
    status.textContent = message;
    try {
      removeWidget();
      turnstile = await loadTurnstile();
      if (!dialog.open) return;
      widgetId = turnstile.render(check, {
        sitekey: turnstileSiteKey,
        action: 'locked_photo',
        theme: 'light',
        size: check.clientWidth < 300 ? 'compact' : 'flexible',
        callback: token => {
          challengeToken = token;
          submit.disabled = false;
          retry.hidden = true;
          if (status.textContent !== message || message === '正在加载安全验证…') status.textContent = '';
        },
        'expired-callback': () => {
          clearChallenge();
          status.textContent = '正在更新安全验证…';
        },
        'error-callback': challengeFailed
      });
    } catch {
      if (dialog.open) challengeFailed();
    }
  }
  retry.onclick = () => startChallenge();
  dialog.querySelector('.cancel').onclick = () => dialog.close();
  dialog.onclose = () => {
    controller.abort();
    removeWidget();
    input.value = '';
    dialog.remove();
  };
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || !challengeToken) return;
    const token = challengeToken;
    clearChallenge();
    status.textContent = '正在解锁…';
    try {
      const response = await fetch(`${origin}/api/locked-photo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo: photo.id, pin: input.value, 'cf-turnstile-response': token }),
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        if (!dialog.open) return;
        if (result.error === 'locked') {
          input.value = '';
          input.focus();
          return startChallenge('密码不正确，请重试');
        }
        if (response.status === 429) {
          return startChallenge(result.error === 'rate_limited'
            ? '尝试次数过多，请 5 分钟后再试'
            : '操作太快，请稍后重试');
        }
        if (result.error === 'challenge_failed') return startChallenge('安全验证未通过，请重试');
        throw new Error();
      }
      const details = await response.json();
      const image = await fetch(details.imageUrl, { signal: controller.signal, cache: 'no-store' });
      if (!image.ok || image.headers.get('content-type') !== 'image/jpeg') throw new Error();
      const reader = new FileReader();
      reader.onload = () => {
        if (!dialog.open) return;
        dialog.close();
        showPhoto([{ ...details, date: normalDate(details.date), locked: true, imageUrl: reader.result }], 0, button);
      };
      reader.onerror = () => startChallenge('照片加载失败，请重试');
      reader.readAsDataURL(await image.blob());
    } catch {
      if (dialog.open) startChallenge('照片加载失败，请重试');
    }
  };
  document.body.append(dialog);
  dialog.showModal();
  startChallenge();
}

let countsRequest;
export function photoButton(items, index) {
  countsRequest ||= loadCounts();
  const photo = items[index];
  const button = document.createElement('button');
  button.type = 'button';
  const caption = document.createElement('span');
  caption.className = 'print-caption';
  if (photo.locked) {
    const lock = document.createElement('span');
    lock.className = 'locked-photo';
    caption.textContent = '私密照片';
    button.append(lock, caption);
    button.setAttribute('aria-label', '照片已锁定，点击输入密码');
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => unlockPhoto(photo, button);
    return button;
  }
  button.setAttribute('aria-label', `查看${photo.caption || photo.city || ''} ${photo.date}，第 ${index + 1} 张${photo.live ? '实况' : ''}照片`);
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
  const label = document.createElement('span');
  label.textContent = photo.caption || photo.city || photo.date.slice(5).replace('-', '.');
  if (photo.live) {
    const icon = document.createElement('i');
    icon.className = 'live-icon';
    icon.title = '实况照片';
    icon.setAttribute('aria-hidden', 'true');
    label.prepend(icon);
  }
  caption.append(label, badge);
  button.append(image, caption);
  button.addEventListener('click', () => {
    const visible = items.filter(item => !item.locked);
    showPhoto(visible, visible.indexOf(photo), button);
  });
  return button;
}
