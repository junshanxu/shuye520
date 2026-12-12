const event = document.querySelector('.christmas-event');

async function updateLock() {
  try {
    const response = await fetch('https://shuye520.space/christmas-availability', { cache: 'no-store' });
    if (!response.ok) return;
    const status = (await response.text()).trim();
    event.classList.toggle('is-locked', status !== 'true');
  } catch (error) {
    console.error('无法获取活动开放状态', error);
  }
}

updateLock();
setInterval(updateLock, 60000);
