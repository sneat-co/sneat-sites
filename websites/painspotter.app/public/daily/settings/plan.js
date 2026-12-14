import { parseSources } from '../../github/references.js';

export const limits = { repositories: 100, organizations: 10 };
export const kinds = Object.keys(limits);
export const defaults = name => ({ name, paused: false, priority: 'normal', days: [], time: '' });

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

// The editor starts the week on Monday. API saves can use Sunday first.
export function planChanged(draft, current) {
  function normalise(key, value) {
    return key === 'days' ? [...value].sort() : value;
  }
  return Object.keys(draft).some(key =>
    JSON.stringify({ [key]: draft[key] }, normalise) !== JSON.stringify({ [key]: current[key] }, normalise)
  );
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

export function organization(value) {
  if (typeof value !== 'string') return '';
  const slug = value.trim().replace(/^https:\/\/github\.com\/(?:orgs\/)?/i, '').replace(/\/$/, '');
  return /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(slug) && !slug.includes('--') ? slug : '';
}
