const DAY = 86400000;

export function calendarDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = key => parts.find(p => p.type === key).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('日期格式应为 YYYY-MM-DD');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) throw new Error('无效日期');
  return date.getTime();
}

export function difference(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / DAY);
}

export function togetherDays(start, today = calendarDate()) {
  return Math.max(0, difference(start, today) + 1);
}

export function togetherMinutes(start, now = new Date()) {
  const startAt = parseDate(start) - 8 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((now.getTime() - startAt) / 60_000));
}

export function nextOccurrence(monthDay, today = calendarDate()) {
  if (!/^\d{2}-\d{2}$/.test(monthDay)) throw new Error('生日格式应为 MM-DD');
  parseDate(`2000-${monthDay}`);
  let year = Number(today.slice(0, 4));
  const occurrence = y => {
    let day = `${y}-${monthDay}`;
    if (monthDay === '02-29' && new Date(Date.UTC(y, 1, 29)).getUTCMonth() !== 1) day = `${y}-02-28`;
    return day;
  };
  let date = occurrence(year);
  if (difference(today, date) < 0) date = occurrence(++year);
  return { date, days: difference(today, date) };
}

export function nextAnniversary(start, today = calendarDate()) {
  const year = Number(start.slice(0, 4)) + 1;
  const first = `${year}-${start.slice(5) === '02-29' && new Date(Date.UTC(year, 1, 29)).getUTCMonth() !== 1 ? '02-28' : start.slice(5)}`;
  const next = today <= first ? { date: first, days: difference(today, first) } : nextOccurrence(start.slice(5), today);
  return { ...next, years: Number(next.date.slice(0, 4)) - Number(start.slice(0, 4)) };
}

export function displayDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return `${year} 年 ${month} 月 ${day} 日`;
}
