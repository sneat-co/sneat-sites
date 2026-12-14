import { defaults, kinds, limits, organization, repository } from '../../painspotter.app/public/daily/settings/plan.js';
import { parseSources } from '../../painspotter.app/public/github/references.js';
import { action, badge, byId, dateTime, link, node, renderRows, row } from './admin-view.js';

const sourceKind = { repositories: 'Repository', organizations: 'Organization' };
const statusLabel = { never: 'No scan yet', running: 'Running', success: 'Completed', partial: 'Partial', 'module-paused': 'Paused in Scoutios', failed: 'Failed', cancelled: 'Cancelled' };
const sourceHelp = byId('source-help');
const form = byId('source-form');
const editor = byId('source-editor');
const settings = byId('source-settings');
const list = byId('source-list');
const schedule = byId('schedule');
const sourceTotal = byId('source-total');
const scheduleTotal = byId('schedule-total');
const firstSource = byId('first-source');
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const defaultSchedule = source => source.days.map(day => days[day]).join(', ') + ' at ' + source.time + ' UTC';
const lower = value => value.toLowerCase();
const empty = text => node('li', 'detail', text);

export function sharedSources(pane) {
  firstSource.onclick = () => {
    editor.open = true;
    form.elements.name.focus({ preventScroll: true });
  };
  form.elements.kind.onchange = () => {
    sourceHelp.textContent = form.elements.kind.value === 'repositories'
      ? 'Use an owner/repository name or a GitHub repository URL.'
      : 'Use a GitHub organization name or URL.';
  };

  function updatePlan(current, kind, next, message) {
    const { revision, enabled, days, time, budget, repositories, organizations } = current;
    const plan = { revision, enabled, days, time, budget, repositories, organizations, [kind]: next };
    if (enabled && !kinds.some(key => plan[key].some(source => !source.paused))) {
      if (!confirm('This is the last active source. Continue and pause the PainSpotter schedule? Its days, time, and AI limit will be kept. You can re-enable it on PainSpotter.')) return;
      plan.enabled = false;
      message += ' The PainSpotter schedule was paused.';
    }
    return pane.save(plan, message);
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const current = pane.value;
    if (!current) return;
    const { kind, name: input } = Object.fromEntries(new FormData(form));
    const name = (kind === 'repositories' ? repository : organization)(input);
    if (!name) return pane.notice('Enter a valid public GitHub ' + sourceKind[kind].toLowerCase() + '.', true);
    const sources = current[kind];
    if (sources.some(source => lower(source.name) === lower(name))) return pane.notice('This source is already listed.', true);
    if (sources.length >= limits[kind]) return pane.notice('The limit for ' + kind + ' is ' + limits[kind] + '.', true);
    if (await updatePlan(current, kind, [...sources, defaults(name)], name + ' added.')) {
      form.reset();
      form.elements.kind.onchange();
      editor.open = false;
      editor.querySelector('summary').focus();
    }
  };

  return current => {
    settings.hidden = !current;
    if (!current) {
      renderRows(list, []);
      schedule.textContent = '';
      sourceTotal.textContent = '—';
      scheduleTotal.textContent = '—';
      firstSource.hidden = true;
      editor.open = false;
      form.reset();
      form.elements.kind.onchange();
      return;
    }
    const sources = [...current.repositories, ...current.organizations];
    const active = sources.filter(source => !source.paused).length;
    sourceTotal.textContent = sources.length ? `${active} of ${sources.length} active` : '0 configured';
    scheduleTotal.textContent = current.enabled ? 'On' : 'Off';
    firstSource.hidden = sources.length > 0;
    const next = dateTime(current.nextRun);
    const last = dateTime(current.lastRun);
    const details = [current.enabled ? 'Schedule on · ' + defaultSchedule(current) : 'Schedule off'];
    if (next) details.push('Next check ' + next);
    details.push(last ? 'Last scan ' + last + ' (' + (statusLabel[current.status] || 'Unknown') + ')' : 'No scan run yet');
    if (current.budget) details.push((current.used ?? 0) + '/' + current.budget + ' AI inputs today');
    schedule.textContent = details.join(' · ');
    const rows = kinds.flatMap(kind => current[kind].map((source, index) => {
      const { name, paused, priority, time } = source;
      const info = [sourceKind[kind], priority[0].toUpperCase() + priority.slice(1) + ' priority'];
      if (time) info.push(defaultSchedule(source));
      const { item, actions } = row(name, badge(paused ? 'Paused' : 'Active', paused ? 'paused' : 'active'), node('p', 'detail', info.join(' · ')));
      const key = kind + ':' + name;
      actions.append(
        action(paused ? 'Resume' : 'Pause', name, key, () => {
          const next = current[kind].map((old, i) => i === index ? { ...old, paused: !paused } : old);
          updatePlan(current, kind, next, name + (paused ? ' resumed.' : ' paused.'));
        }),
        action('Remove', name, key, () => {
          if (confirm('Remove ' + name + ' from shared sources?')) {
            updatePlan(current, kind, current[kind].filter((_, i) => index !== i), name + ' removed.');
          }
        }, true),
      );
      return item;
    }));
    renderRows(list, rows.length ? rows : [empty('No shared sources yet. Add a repository or organization to begin.')]);
  };
}

export function showReport(report) {
  const summary = byId('report-summary');
  summary.replaceChildren();
  if (report === undefined) return;
  const groups = report?.groups || [];
  const total = groups.reduce((count, group) => count + group.links.length, 0);
  if (!total) {
    summary.append(node('p', 'detail', 'No recent public report evidence. Source links expire after seven days.'));
    return;
  }
  summary.append(node('p', 'detail', `${total} ${total === 1 ? 'source' : 'sources'} across ${groups.length} ${groups.length === 1 ? 'topic' : 'topics'} · ${dateTime(report.generated)}`));
  const evidence = node('ul', 'evidence');
  for (const { label, links } of groups.slice(0, 3)) {
    const item = node('li');
    item.append(node('strong', '', label + ' (' + links.length + ')'), ' · ');
    try {
      const [source] = parseSources('#sources=' + links[0].ref, true);
      item.append(link(source.project + ' #' + source.number, source.url));
    } catch { item.append('Source link unavailable'); }
    evidence.append(item);
  }
  summary.append(evidence);
}
