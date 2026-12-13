import { parseSources } from '../../github/evidence.js';

export const limit = 3;

// Match Riposter's repository input. Use the same identifier parser as review.
export function repository(value) {
  if (typeof value !== 'string') return '';
  const name = value.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '');
  try {
    const [source] = parseSources('#sources=' + name + '/1', true);
    return source.project === name ? name : '';
  } catch {
    return '';
  }
}

export function validTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// One scan per UTC date, including after a same-day schedule change.
export function nextRun({ days, time, lastRun }, now) {
  if (!days.length || !validTime(time)) return null;
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(now);
  date.setUTCHours(hours, minutes, 0, 0);
  for (let i = 0; i <= 7; i++) {
    if (+date > now && days.includes(date.getUTCDay())
        && date.toISOString().slice(0, 10) !== lastRun?.slice(0, 10)) return date.toISOString();
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return null;
}
