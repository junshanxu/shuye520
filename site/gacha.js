const motifs = {
  日照: 'M7 21q4-3 8 0t8 0t8 0t8 0 M12 17a10 10 0 0 1 20 0 M22 4V1M8 10l-3-2m31 2 3-2',
  上饶: 'M3 22 14 7l6 8 7-13 14 20H3M10 13l4 2 4-2m5-3 4 2 4-2',
  义乌: 'M6 10h32L34 3H10ZM9 11v11h26V11M17 22v-7h9v7M6 10q4 7 8 0 4 7 8 0 4 7 8 0 4 7 8 0',
  婺源: 'M5 22h34M9 22V9l9-6 9 6v13M5 10l13-8 13 8M27 11h8v11M15 22v-8h6v8M33 4h6m-3-3v6',
  杭州: 'M3 19q19-22 38 0H3M14 19a8 6 0 0 1 16 0M7 23h9m7 0h14M22 2v5m-6-3h12',
  衢州: 'M5 22q8-4 16 0t17-1M13 16h18M17 16 12 4l11 4 9-5-4 13M18 11h1m7 0h1',
  郑州: 'M6 22h32M13 22V8l9-6 9 6v14M9 9h26M18 22v-6a4 4 0 0 1 8 0v6',
  开封: 'M22 1v3M14 9l8-5 8 5H14M16 10l-5 5h22l-5-5M15 16l-6 6h26l-6-6'
};

export function cityStamp(city) {
  if (!Object.hasOwn(motifs, city)) return '';
  const stamp = document.createElement('span');
  stamp.className = 'city-stamp';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.innerHTML = `<svg viewBox="0 0 44 26" fill="none" stroke="currentColor"
    stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="${motifs[city]}"/></svg>${city}`;
  return stamp;
}

export function setupGacha(photos) {
  const pool = photos.filter(photo => !photo.locked && photo.preview && photo.large);
  const section = document.querySelector('#gacha');
  const turn = section.querySelector('.gacha-turn');
  const coin = turn.querySelector('.coin-face');
  const slot = section.querySelector('.coin-opening');
  const drop = section.querySelector('.gacha-drop');
  const machine = section.querySelector('.gacha-machine');
  const status = section.querySelector('.gacha-status');
  const print = section.querySelector('.memory-print');
  const note = section.querySelector('.print-note');
  const image = print.querySelector('img');
  if (!pool.length) {
    status.textContent = '还没有可以抽取的照片';
    return;
  }
  let remaining = [];
  const colors = ['rose', 'mint', 'honey', 'iris'];

  async function draw() {
    if (turn.disabled) return;
    turn.disabled = machine.disabled = true;
    print.hidden = true;
    note.hidden = true;
    machine.hidden = false;
    status.classList.add('sr-only');
    status.textContent = '正在投币扭蛋';
    if (!remaining.length) remaining = [...pool];
    const index = Math.floor(Math.random() * remaining.length);
    const [photo] = remaining.splice(index, 1);
    machine.dataset.color = colors[Math.floor(Math.random() * colors.length)];
    const opening = slot.getBoundingClientRect();
    const button = turn.getBoundingClientRect();
    const dx = opening.left + opening.width / 2 - button.left - button.width / 2;
    const dy = opening.top + opening.height / 2 - button.top - button.height / 2;
    coin.style.setProperty('--slot-x', dx + 'px');
    coin.style.setProperty('--slot-y', dy + 'px');
    coin.style.setProperty('--slot-scale', opening.width / button.width);
    section.classList.add('drawing');
    const animation = Promise.allSettled(drop.getAnimations().map(effect => effect.finished));
    image.src = photo.preview;
    let timer;
    try {
      const timeout = new Promise((_, reject) => { timer = setTimeout(reject, 12000); });
      await Promise.race([Promise.all([image.decode(), animation]), timeout]);
      const caption = [photo.caption || photo.city, photo.date.replaceAll('-', '.')].filter(Boolean).join(' · ');
      note.replaceChildren(caption, cityStamp(photo.city));
      note.hidden = false;
      const id = photo.large.split('/').pop().replace(/-large\.jpg$/, '');
      print.href = document.querySelector('.book-link').href + '#photo-' + id;
      print.setAttribute('aria-label', '打开相册查看' + caption);
      machine.hidden = true;
      print.hidden = false;
      status.textContent = '抽到了' + caption;
      status.classList.add('sr-only');
      coin.textContent = '再扭一颗';
    } catch {
      status.classList.remove('sr-only');
      status.textContent = '照片没加载出来，再试试吧';
      coin.textContent = '再试一次';
    } finally {
      clearTimeout(timer);
      section.classList.remove('drawing');
      turn.disabled = machine.disabled = false;
    }
  }
  turn.onclick = machine.onclick = draw;
  turn.disabled = machine.disabled = false;
}
