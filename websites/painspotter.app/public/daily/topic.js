import { parseSources } from '../github/references.js';

const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });

function node(tag, value) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
}

export function topic({ label, links }) {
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
