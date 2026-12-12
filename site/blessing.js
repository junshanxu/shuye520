const action = document.getElementById('blessing-action');
const button = document.getElementById('blessing-button');
const total = document.getElementById('blessing-total');
const feedback = document.getElementById('blessing-feedback');
const sparks = action.querySelector('.blessing-sparks');
const recentList = document.createElement('ul');
recentList.className = 'blessing-recent';
recentList.setAttribute('aria-label', '最近的祝福');
action.append(recentList);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let cleanup;
let revision = 0;
const format = new Intl.NumberFormat('zh-CN');

async function updateTotal(method = 'GET') {
  const current = ++revision;
  const response = await fetch('https://shuye520.space/api/blessings', {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
    headers: method === 'POST' ? { 'X-Blessing-Action': 'send' } : {},
  });
  if (response.status === 429) {
    const body = await response.json().catch(() => ({}));
    throw new Error('rate_limited:' + (body.retry_after || 60));
  }
  if (!response.ok) throw new Error('Blessing counter unavailable');
  const data = await response.json();
  const { count, available, recent } = data;
  if (method === 'GET' && available === false) return;
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
  if (current === revision) {
    action.hidden = false;
    const number = format.format(count);
    total.textContent = number;
    button.setAttribute('aria-label', '给我们送祝福，累计 ' + number + ' 次');
    if (Array.isArray(recent)) {
      recentList.replaceChildren();
      recent.slice(0, 5).forEach(item => {
        if (typeof item.location !== 'string' || typeof item.when !== 'string') return;
        const row = document.createElement('li');
        const location = document.createElement('span');
        const time = document.createElement('span');
        const count = Number.isSafeInteger(item.count) && item.count > 0 ? item.count : 1;
        location.textContent = '来自 ' + item.location + ' 的 ' + count + ' 次祝福';
        time.textContent = item.when;
        row.append(location, time);
        recentList.append(row);
      });
    }
    if (method === 'POST') showFeedback('已送出祝福');
    else { feedback.textContent = ''; feedback.classList.add('sr-only'); }
  }
}

function showFeedback(message) {
  feedback.textContent = message;
  feedback.classList.remove('sr-only');
}

function celebrate() {
  window.clearTimeout(cleanup);
  sparks.replaceChildren();
  if (reducedMotion.matches) return;
  for (let i = 0; i < 5; i += 1) {
    const heart = document.createElement('span');
    heart.textContent = '\u2665';
    sparks.append(heart);
  }
  cleanup = window.setTimeout(function () { sparks.replaceChildren(); }, 850);
}

button.addEventListener('click', async function () {
  if (button.disabled) return;
  button.disabled = true;
  try {
    await updateTotal('POST');
    celebrate();
  } catch (err) {
    const msg = err.message || '';
    if (msg.startsWith('rate_limited')) {
      const wait = Number(msg.split(':')[1]) || 60;
      showError('送得太快啦，' + wait + ' 秒后再试');
    } else {
      showError('暂未确认送达');
    }
  } finally {
    button.disabled = false;
  }
});

function showError(message) {
  feedback.textContent = message;
  feedback.classList.remove('sr-only');
}

const initialRevision = revision + 1;
updateTotal().catch(function () {
  if (initialRevision === revision) showError('暂时读不到祝福次数');
});
