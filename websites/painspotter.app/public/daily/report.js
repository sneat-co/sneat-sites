import { parseSources } from '../github/evidence.js';

const byId = id => document.getElementById(id);
const status = byId('status');
const day = 86400000;
const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const generatedFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function node(tag, value) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
}

function topic({ label, links }) {
  const multiple = links.length > 1;
  const fragment = '#sources=' + links.map(link => link.ref).join(',');
  const sources = parseSources(fragment, true);
  const article = node('article');
  const heading = node('h3', label);
  const review = node('a', multiple ? 'Compare issues →' : 'Review →');
  review.href = '/github/' + fragment;
  review.setAttribute('aria-label', (multiple ? 'Compare issues for ' : 'Review ') + label);
  const list = node('ul');
  sources.forEach((source, i) => {
    const row = node('li');
    const link = node('a', source.project + ' #' + source.number + (source.comment ? ' · comment' : '') + ' ↗');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const date = node('time', dateFormat.format(new Date(links[i].date)));
    date.dateTime = links[i].date;
    row.append(link, date);
    list.append(row);
  });
  if (multiple) heading.append(node('span', links.length + ' issues'));
  article.append(heading, review, list);
  return article;
}

async function display() {
  status.textContent = 'Loading the latest report…';
  const response = await fetch('/api/daily', { credentials: 'omit', redirect: 'error' });
  if (!response.ok) throw Error();
  const report = await response.json();
  if (!report) {
    status.textContent = 'No current report is available. The next scan is scheduled for 08:35 UTC.';
    return;
  }
  const generated = new Date(report.generated);
  const stale = Date.now() - generated.getTime() > day + 3600000;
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
  if (stale) {
    status.classList.add('stale');
    status.prepend('This report is overdue for an update. ');
  }
  byId('groups').replaceChildren(...repeated.map(topic));
  byId('leads').replaceChildren(...singles.map(topic));
  byId('repeated').hidden = !repeated.length;
  byId('isolated').hidden = !singles.length;
}

display().catch(() => {
  status.classList.add('stale');
  status.textContent = 'The report could not be loaded. Try again later or review your own links.';
});
