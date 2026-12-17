import { loadPhotos, photoButton } from '../photo-viewer.js?v=20261217-hdr';

const days = document.querySelector('.days');
const months = document.querySelector('.months');
const status = document.querySelector('[role="status"]');

function fillDay(section, photos) {
  const { date, photos: selection } = section.dataset;
  const items = selection
    ? selection.trim().split(/\s+/).map(id => photos.find(photo => photo.large === `/album/${id}-large.jpg`)).filter(Boolean)
    : photos.filter(photo => photo.date === date);
  section.hidden = !items.length;
  if (!items.length) return;

  if (!section.querySelector('time')) {
    const time = document.createElement('time');
    time.dateTime = date;
    time.textContent = date.replaceAll('-', '.');
    section.prepend(time);
  }
  const grid = document.createElement('div');
  grid.className = 'album-grid';
  items.forEach((photo, index) => grid.append(photoButton(items, index)));
  section.prepend(grid);
}

function fillMonths(photos) {
  let currentMonth;
  let grid;
  photos.forEach((photo, index) => {
    const month = photo.date.slice(0, 7);
    if (month !== currentMonth) {
      currentMonth = month;
      const header = document.createElement('h2');
      header.textContent = month ? `${month.slice(0, 4)} 年 ${Number(month.slice(5))} 月` : '日常随拍';
      grid = document.createElement('div');
      grid.className = 'album-grid';
      months.append(header, grid);
    }
    grid.append(photoButton(photos, index));
  });
}

async function openBook() {
  status.textContent = '正在翻开相册…';
  try {
    const photos = await loadPhotos();
    photos.sort((a, b) => {
      if (!a.date || !b.date) return Number(!!a.date) - Number(!!b.date);
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (!a.taken || !b.taken) return Number(!a.taken) - Number(!b.taken);
      return a.taken.localeCompare(b.taken);
    });
    document.querySelector('#total').textContent = photos.length;
    status.textContent = photos.length ? '' : '相册里还没有照片';
    function switchView() {
      const all = location.hash === '#all';
      for (const link of document.querySelectorAll('.book nav a')) {
        if (link.hash === (all ? '#all' : '#special')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      if (all && !months.children.length) fillMonths(photos);
      if (!all && !days.querySelector('.album-grid')) {
        days.querySelectorAll('section').forEach(section => fillDay(section, photos));
      }
      days.hidden = all;
      months.hidden = !all;
    }
    window.addEventListener('hashchange', switchView);
    switchView();
  } catch (error) {
    const retry = document.createElement('button');
    retry.textContent = '相册加载失败，点此重试';
    retry.onclick = openBook;
    status.replaceChildren(retry);
    console.error(error);
  }
}

openBook();
