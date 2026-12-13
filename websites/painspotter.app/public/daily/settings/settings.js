import { signIn, logOut } from './auth.js';
import { repository, limit, nextRun } from './plan.js';

const byId = id => document.getElementById(id);
const inputs = () => [...byId('repositories').querySelectorAll('input')];
const days = () => [...byId('days').querySelectorAll('input')];
const format = date => new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
}).format(new Date(date)) + ' UTC';
let user;
let current;
let busy = false;

for (const day of [1, 2, 3, 4, 5, 6, 0]) {
  const name = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = day;
  input.setAttribute('aria-label', name);
  const title = document.createElement('span');
  title.textContent = name.slice(0, 3);
  label.append(input, title);
  byId('days').append(label);
}

function row(value = '') {
  const wrap = document.createElement('div');
  wrap.className = 'repo';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 180;
  input.spellcheck = false;
  input.autocapitalize = 'none';
  input.setAttribute('aria-describedby', 'hint');
  input.placeholder = 'owner/repo';
  input.value = value;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'text-btn';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => {
    wrap.remove();
    if (!inputs().length) row();
    edit();
    inputs().at(-1).focus();
  });
  wrap.append(input, remove);
  byId('repositories').append(wrap);
  return input;
}

function draft() {
  return {
    repositories: inputs().map(i => i.value.trim()).filter(Boolean),
    days: days().filter(i => i.checked).map(i => Number(i.value)),
    time: byId('time').value,
  };
}

function changed() {
  const plan = draft();
  return current && (
    plan.repositories.join('\n') !== current.repositories.join('\n') || plan.time !== current.time
    || plan.days.length !== current.days.length || plan.days.some(day => !current.days.includes(day))
  );
}

function edit() {
  clearFieldError();
  const fields = inputs();
  fields.forEach((input, i) => {
    input.setAttribute('aria-label', 'Repository ' + (i + 1));
    const remove = input.nextElementSibling;
    remove.setAttribute('aria-label', 'Remove repository ' + (i + 1));
    remove.hidden = !input.value && fields.length === 1;
  });
  const plan = draft();
  byId('count').textContent = plan.repositories.length + ' of ' + limit;
  byId('add').hidden = fields.length >= limit;
  byId('discard').hidden = !changed();
  const date = nextRun({ ...plan, lastRun: current?.lastRun }, Date.now());
  const prefix = current?.enabled ? 'Next scan · ' : 'Next if enabled · ';
  byId('preview').textContent = date ? prefix + format(date) : 'Choose days and a time to see the next run.';
  byId('save').disabled = !changed();
  byId('enable').disabled = Boolean(current?.enabled && !changed());
  if (current?.enabled) byId('enable').textContent = plan.repositories.length ? 'Save changes' : 'Save and turn off';
}

function render(keepDraft = false) {
  byId('account').textContent = current ? user.email || 'Signed in' : 'Sign in to manage this report';
  byId('access').textContent = current ? 'Operator · Changes affect the public report.'
    : 'Use your Riposter operator account. The empty form below is a preview.';
  byId('login').hidden = Boolean(current);
  byId('logout').hidden = !current;
  byId('summary').hidden = !current;
  byId('pause').hidden = !current?.enabled;
  byId('save').hidden = Boolean(current?.enabled);
  byId('enable').textContent = current?.enabled ? 'Save changes' : 'Save and enable';
  byId('action-title').textContent = current?.enabled ? 'Update harvesting' : 'Start harvesting';
  byId('impact').textContent = current?.enabled
    ? 'Your changes apply to the next scheduled scan. Removing every repository turns harvesting off.'
    : 'Save with harvesting off or enable the schedule for the shared public report.';
  if (current) {
    byId('state').textContent = current.enabled ? 'Harvesting on' : 'Harvesting off';
    byId('state').classList.toggle('active', current.enabled);
    byId('next').textContent = current.nextRun ? 'Next scan · ' + format(current.nextRun) : 'No scan scheduled.';
    const labels = { success: 'Completed', failed: 'Failed. Check repository access', running: 'In progress', cancelled: 'Cancelled' };
    byId('last').textContent = current.lastRun ? 'Last scan · ' + format(current.lastRun) + ' · ' + labels[current.status] : '';
  }
  if (!keepDraft) {
    byId('repositories').replaceChildren();
    for (const name of current?.repositories.length ? current.repositories : ['']) row(name);
    days().forEach(i => { i.checked = Boolean(current?.days.includes(Number(i.value))); });
    byId('time').value = current?.time || '';
  }
  edit();
}

function problem(message, field) {
  if (field) {
    const hint = document.createElement('p');
    hint.id = 'field-error';
    hint.setAttribute('role', 'alert');
    hint.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-errormessage', hint.id);
    const anchor = field.closest('.repo, .days, .time-row');
    anchor.after(hint);
    field.focus({ preventScroll: true });
    anchor.scrollIntoView({ block: 'center' });
    return;
  }
  byId('error').hidden = false;
  byId('error').textContent = message;
  byId('error').focus();
}

function clearFieldError() {
  byId('field-error')?.remove();
  const field = document.querySelector('[aria-invalid]');
  field?.removeAttribute('aria-invalid');
  field?.removeAttribute('aria-errormessage');
}

function resetNotice() {
  clearFieldError();
  byId('error').hidden = true;
  byId('reload').hidden = true;
  byId('notice').textContent = '';
}

function lock(value) {
  busy = value;
  byId('editor').disabled = busy || !current;
  for (const id of ['login', 'logout', 'pause', 'reload']) byId(id).disabled = busy;
}

async function disconnect() {
  user = null;
  current = null;
  render();
  await logOut();
}

async function request(body, keepDraft = false) {
  if (busy) return;
  resetNotice();
  lock(true);
  try {
    byId('notice').textContent = body ? 'Saving…' : 'Checking operator access…';
    if (!user) user = await signIn();
    const res = await fetch('/api/daily/settings', {
      method: body ? 'PUT' : 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error',
      headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(25000),
    });
    byId('notice').textContent = '';
    if (res.status === 401 || res.status === 403) {
      await disconnect();
      problem(res.status === 403 ? 'Only Riposter operators can manage this report. Try another account.'
        : 'Please sign in again to manage harvesting.');
      return;
    }
    if (res.status === 409) {
      problem('Another operator changed these settings. Reload before saving again.');
      byId('reload').hidden = false;
      return;
    }
    if (res.status === 422) {
      const { index } = await res.json();
      const field = inputs().filter(i => i.value.trim())[index];
      lock(false);
      problem('Check ' + field.value + '. It must be public, available at this address and have issues enabled.', field);
      return;
    }
    if (!res.ok) throw Error();
    current = await res.json();
    render(keepDraft);
    if (body) {
      byId('notice').textContent = keepDraft ? 'Harvesting paused.' + (changed() ? ' Your edits are still unsaved.' : '')
        : current.enabled ? 'Schedule saved. Harvesting is on.' : 'Settings saved. Harvesting is off.';
      byId('notice').scrollIntoView({ block: 'nearest' });
    }
  } catch (error) {
    byId('notice').textContent = '';
    if (!current) await disconnect();
    if (error.code === 'auth/popup-closed-by-user') return;
    problem(error.code === 'auth/popup-blocked' ? 'Allow pop-ups to sign in and try again.'
      : body ? 'Could not confirm the change. Check your connection and try again.'
        : 'Could not load operator settings. Check your connection and try again.');
    if (body) byId('reload').hidden = false;
  } finally {
    lock(false);
  }
}

function save(enabled) {
  if (!current || busy) return;
  resetNotice();
  const plan = draft();
  const names = new Set();
  for (const input of inputs()) {
    if (!input.value.trim()) continue;
    const name = repository(input.value).toLowerCase();
    if (!name) return problem('Enter owner/repo or the full GitHub repository URL.', input);
    if (names.has(name)) return problem('Each repository can appear only once.', input);
    names.add(name);
  }
  if (enabled && !names.size) return problem('Add a repository to enable harvesting.', inputs()[0]);
  if (enabled && !plan.days.length) return problem('Choose at least one scan day.', days()[0]);
  if (enabled && !plan.time) return problem('Set a start time in UTC.', byId('time'));
  request({ ...plan, enabled, revision: current.revision });
}

byId('login').addEventListener('click', () => request());
byId('logout').addEventListener('click', async () => {
  lock(true);
  resetNotice();
  try { await disconnect(); } finally { lock(false); }
});
byId('pause').addEventListener('click', () => request({ enabled: false, revision: current.revision }, true));
byId('reload').addEventListener('click', () => request());
byId('editor').addEventListener('input', edit);
byId('add').addEventListener('click', () => {
  const input = inputs().find(i => !i.value.trim()) || row();
  edit();
  input.focus();
});
for (const [id, values] of [['daily', [0, 1, 2, 3, 4, 5, 6]], ['weekdays', [1, 2, 3, 4, 5]], ['clear', []]]) {
  byId(id).addEventListener('click', () => {
    days().forEach(i => { i.checked = values.includes(Number(i.value)); });
    edit();
  });
}
byId('discard').addEventListener('click', () => { resetNotice(); render(); });
byId('form').addEventListener('submit', event => event.preventDefault());
byId('enable').addEventListener('click', () => save(!current.enabled || draft().repositories.length > 0));
byId('save').addEventListener('click', () => save(false));
render();
