import { organization, repository, limits, validTime } from './plan.js';

const byId = id => document.getElementById(id);
const dialog = byId('source-dialog');
const input = byId('source-name');
const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const controls = () => [...byId('source-days').querySelectorAll('input')];
let editing;
let sources;
const kinds = { repositories: 'repository', organizations: 'organization' };
const count = () => sources.repositories.length + sources.organizations.length;
export function getSources() { return sources; }

export function setSources(plan) {
  sources = { repositories: plan?.repositories?.slice() || [], organizations: plan?.organizations?.slice() || [] };
  byId('filter').value = '';
  renderSources();
}

function openEditor(kind, item) {
  const org = kind === 'organizations';
  editing = { kind, item, row: document.activeElement?.closest('li') };
  byId('dialog-title').textContent = (item ? 'Edit ' : 'Add ') + kinds[kind];
  byId('source-label').textContent = org ? 'Organization name or GitHub URL' : 'Repository name or GitHub URL';
  input.placeholder = org ? 'organization' : 'owner/repo';
  input.value = item?.name || '';
  input.rows = item ? 1 : 2;
  byId('source-hint').textContent = item ? 'Public sources only.' : 'Paste one or more, one per line. Public sources only.';
  byId('priority').value = item?.priority || 'normal';
  byId('source-paused').checked = Boolean(item?.paused);
  byId('source-time').value = item?.time || '';
  for (const day of controls()) day.checked = Boolean(item?.days.includes(Number(day.value)));
  byId('custom').checked = Boolean(item?.time);
  byId('override').hidden = !byId('custom').checked;
  byId('source-error').textContent = '';
  byId('apply-source').textContent = item ? 'Update list' : 'Add to list';
  dialog.showModal();
  input.focus();
}

function reject(message, field) {
  byId('source-error').textContent = message;
  field.focus();
  byId('source-error').scrollIntoView({ block: 'nearest' });
}

byId('source-form').addEventListener('submit', event => {
  event.preventDefault();
  const { kind, item } = editing;
  const list = sources[kind];
  const org = kind === 'organizations';
  const names = input.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!names.length) return reject('Enter a ' + kinds[kind] + ' name or GitHub URL.', input);
  if (item && names.length !== 1) return reject('Edit one source at a time.', input);
  if (names.length + list.length - (item ? 1 : 0) > limits[kind]) {
    return reject('You can add up to ' + limits[kind] + ' ' + kind + '.', input);
  }
  const seen = new Set(list.filter(s => s !== item).map(s => s.name.toLowerCase()));
  const custom = byId('custom').checked;
  const days = custom ? controls().filter(d => d.checked).map(d => Number(d.value)) : [];
  const time = custom ? byId('source-time').value : '';
  if (custom && !days.length) return reject('Select a scan day.', controls()[0]);
  if (custom && !validTime(time)) return reject('Choose a start time.', byId('source-time'));
  const added = [];
  for (const raw of names) {
    const name = org ? organization(raw) : repository(raw);
    if (!name) return reject('Check “' + raw.slice(0, 100) + '”. Use ' + (org ? 'an organization name' : 'owner/repo') + ' or a GitHub URL.', input);
    if (seen.has(name.toLowerCase())) return reject(name + ' is already on the list.', input);
    seen.add(name.toLowerCase());
    added.push({ name, paused: byId('source-paused').checked, priority: byId('priority').value, days, time });
  }
  if (item) list.splice(list.indexOf(item), 1, ...added);
  else list.push(...added);
  dialog.close();
  if (!item) byId('filter').value = '';
  update(editing.row, 1, added[0].name);
});

function update(previous, action, name) {
  const list = byId('sources');
  const top = list.scrollTop;
  const index = [...list.children].indexOf(previous);
  renderSources();
  byId('editor').dispatchEvent(new Event('input'));
  list.scrollTop = top;
  const matching = [...list.children].find(r => r.querySelector('strong').textContent === name);
  const target = matching || list.children[Math.min(index, list.childElementCount - 1)];
  if (target) target.querySelectorAll('button')[action].focus();
  else if (!byId('search').hidden) byId('filter').focus();
  else byId('add-repository').focus();
}

function button(text, item, onClick) {
  const btn = document.createElement('button');
  btn.textContent = text;
  btn.className = 'text-btn' + (text === 'Remove' ? ' remove' : '');
  btn.type = 'button';
  btn.setAttribute('aria-label', text + ' ' + item.name);
  btn.addEventListener('click', onClick);
  return btn;
}

function renderSources() {
  const list = byId('sources');
  const filter = byId('filter').value.trim().toLowerCase();
  list.replaceChildren();
  byId('empty').hidden = Boolean(count());
  byId('search').hidden = count() < 5 && !filter;
  byId('overrides').hidden = !sources.organizations.length;
  byId('count').textContent = sources.repositories.length + '/100 repos · ' + sources.organizations.length + '/10 orgs';
  for (const kind of Object.keys(kinds)) {
    const items = sources[kind];
    const org = kind === 'organizations';
    byId('add-' + kinds[kind]).hidden = items.length >= limits[kind];
    for (const item of items) {
      if (!item.name.toLowerCase().includes(filter)) continue;
      const row = document.createElement('li');
      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = item.name;
      const subtitle = document.createElement('small');
      const schedule = item.time ? item.days.map(i => dayLabels[i]).join(', ') + ' ' + item.time + ' UTC' : 'Default schedule';
      const override = !org && sources.organizations.some(s => s.name.toLowerCase() === item.name.split('/')[0].toLowerCase());
      subtitle.textContent = [org ? 'Organization' : override ? 'Repository override' : 'Repository',
        item.paused ? 'Paused' : item.priority[0].toUpperCase() + item.priority.slice(1) + ' priority', schedule].join(' · ');
      if (item.paused) row.className = 'paused';
      info.append(title, subtitle);
      row.append(info, button(item.paused ? 'Resume' : 'Pause', item, () => {
        items[items.indexOf(item)] = { ...item, paused: !item.paused };
        update(row, 0);
      }), button('Edit', item, () => openEditor(kind, item)), button('Remove', item, () => {
        items.splice(items.indexOf(item), 1);
        update(row, 2);
      }));
      list.append(row);
    }
  }
  byId('matches').textContent = list.childElementCount || !count() ? '' : 'No matching sources.';
}

byId('filter').addEventListener('input', renderSources);
byId('custom').addEventListener('change', () => { byId('override').hidden = !byId('custom').checked; });
byId('cancel-source').addEventListener('click', () => dialog.close());
for (const kind of Object.keys(kinds)) {
  byId('add-' + kinds[kind]).addEventListener('click', () => openEditor(kind));
}
