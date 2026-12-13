import { topic } from './topic.js';

const byId = id => document.getElementById(id);
const status = byId('status');
const generatedFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

async function display() {
  status.textContent = 'Loading the latest report…';
  const response = await fetch('/api/daily', { credentials: 'omit', redirect: 'error' });
  if (!response.ok) throw Error();
  const report = await response.json();
  if (!report) {
    status.textContent = 'No current report. Operators can scan saved sources now or set a schedule below.';
    return;
  }
  const generated = new Date(report.generated);
  const repeated = report.groups.filter(group => group.links.length > 1);
  const singles = report.groups.filter(group => group.links.length === 1);
  const total = report.groups.reduce((n, group) => n + group.links.length, 0);
  const lines = [
    'Last successful scan · ' + generatedFormat.format(generated) + ' UTC',
    total + (total === 1 ? ' distinct issue shown' : ' distinct issues shown'),
  ];
  if (!total) lines.push('No qualifying reports remain in the last seven days.');
  else if (!repeated.length) lines.push('No close matches across issues.');
  status.textContent = lines.join(' · ');
  byId('groups').replaceChildren(...repeated.map(topic));
  byId('leads').replaceChildren(...singles.map(topic));
  byId('repeated').hidden = !repeated.length;
  byId('isolated').hidden = !singles.length;
}

display().catch(() => {
  status.classList.add('stale');
  status.textContent = 'The report could not be loaded. Try again later or review your own links.';
});
