import { repository } from '../../painspotter.app/public/daily/settings/plan.js';
import { parseSources } from '../../painspotter.app/public/github/references.js';
import { action, badge, byId, dateTime, link, node, renderRows, row } from './admin-view.js';

const editor = byId('watch-editor');
const form = byId('watch-form');
const list = byId('watch-list');
const progress = byId('watch-progress');
const projects = form.elements.project;
const state = active => active ? badge('Active', 'active') : badge('Paused', 'paused');

export function showProjects(supported) {
  const selected = projects.value;
  projects.replaceChildren(new Option('No project', ''), ...(supported || []).map(project => new Option(project, project)));
  if (supported?.includes(selected)) projects.value = selected;
}

export function githubWatches(pane) {
  form.onsubmit = async event => {
    event.preventDefault();
    if (!pane.value) return;
    const { repo: input, phrase: text, project } = Object.fromEntries(new FormData(form));
    const repo = repository(input);
    const phrase = text.trim();
    if ((input.trim() && !repo) || (!repo && !phrase) || /["\\\p{Cc}]/u.test(phrase)) {
      return pane.notice('Enter a valid public GitHub repository, a phrase without quotes or backslashes, or both.', true);
    }
    if (await pane.save({ action: 'add', version: pane.value.version, repo, phrase, project }, 'GitHub watch added.')) {
      form.reset();
      editor.open = false;
      editor.querySelector('summary').focus();
    }
  };

  return data => {
    editor.hidden = !data;
    progress.textContent = '';
    if (!data) {
      renderRows(list, []);
      form.reset();
      editor.open = false;
      return;
    }
    if (data.progress && Date.parse(data.progress.expiresAt) > Date.now()) {
      const { completed, total } = data.progress;
      progress.textContent = `Checking repositories · ${completed} of ${total} checked`;
    }
    const rows = (data.watches || []).map(watch => {
      const title = watch.repo || watch.phrase;
      const description = [watch.repo && watch.phrase, watch.project].filter(Boolean).join(' · ');
      const status = watch.lastRun ? 'Last checked ' + dateTime(watch.lastRun) : 'No check yet';
      const { item, actions } = row(title, state(watch.active), node('p', 'detail', description),
        node('p', 'detail', status + (watch.limited ? ' · Some matches may be missing' : '')));
      for (const match of (watch.matches || []).slice(0, 3)) {
        try {
          const [source] = parseSources('#sources=' + [match.repo, match.issue, match.comment].filter(Boolean).join('/'), true);
          item.firstChild.append(node('p', 'detail'));
          item.firstChild.lastChild.append(link(source.project + ' #' + source.number, source.url));
        } catch { /* An invalid reference never becomes a link. */ }
      }
      const change = action => ({ action, version: data.version, id: watch.id });
      const key = 'watch:' + watch.id;
      actions.append(
        action(watch.active ? 'Pause' : 'Resume', title, key, () =>
          pane.save(change(watch.active ? 'pause' : 'resume'), watch.active ? 'Watch paused.' : 'Watch resumed.')),
        action('Remove', title, key, () => {
          if (confirm('Remove the GitHub watch for ' + title + '?')) pane.save(change('remove'), 'Watch removed.');
        }, true),
      );
      return item;
    });
    renderRows(list, rows.length ? rows : [node('li', 'detail', 'No personal GitHub watches yet.')]);
  };
}

export function showDaily(data) {
  const list = byId('daily-list');
  const links = byId('daily-links');
  list.replaceChildren();
  links.replaceChildren();
  showProjects(data?.supported);
  if (!data) return;
  const rows = (data.searches || []).map(search => row(search.phrase, state(search.active), node('p', 'detail',
    search.project + (search.next ? ' · Next search ' + dateTime(search.next) : ''))).item);
  list.append(...(rows.length ? rows : [node('li', 'detail', 'No personal daily searches yet.')]));
  if (data.linksUnavailable) links.append(node('p', 'detail', 'Recent matches are temporarily unavailable.'));
  if (!data.links?.length) return;
  links.append(node('h3', '', 'Recent links'));
  const evidence = node('ul', 'evidence');
  for (const item of data.links) {
    if (!/^https:\/\/news\.ycombinator\.com\/item\?id=[1-9]\d{0,15}$/.test(item.url)) continue;
    const entry = node('li');
    entry.append(link(item.title, item.url));
    evidence.append(entry);
  }
  links.append(evidence);
}
