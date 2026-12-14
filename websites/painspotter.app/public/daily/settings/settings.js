import { scanControls } from './scan.js';
import { defineSneatSignIn, signInWithProvider, logOut } from './auth.js';
import { nextRun, planChanged } from './plan.js';
import { getSources, setSources } from './sources.js';

const byId = id => document.getElementById(id);
const signIn = byId('operator-sign-in');
const days = () => [...byId('days').querySelectorAll('input')];
const format = date => new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
}).format(new Date(date)) + ' UTC';
let user;
let current;
let busy = false;
const scans = scanControls(() => ({ user, current, busy, dirty: Boolean(changed()) }), () => render(true));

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
  byId('source-days').append(label.cloneNode(true));
}

function draft() {
  return {
    ...getSources(),
    days: days().filter(i => i.checked).map(i => Number(i.value)),
    time: byId('time').value,
    budget: byId('budget').value ? Number(byId('budget').value) : null,
  };
}

function changed() {
  return current && planChanged(draft(), current);
}

function active(plan) {
  return [...plan.repositories, ...plan.organizations].filter(s => !s.paused);
}

function edit() {
  scans.sync();
  clearFieldError();
  const plan = draft();
  const additions = ['repositories', 'organizations'].reduce((n, k) =>
    n + plan[k].filter(item => !current?.[k].some(s => s.name.toLowerCase() === item.name.toLowerCase())).length, 0);
  byId('validation').hidden = additions <= 5;
  byId('dirty').hidden = byId('discard').hidden = !changed();
  if (changed() && !busy) byId('notice').textContent = '';
  const date = current?.enabled && !changed() ? current.nextRun :
    active(plan).map(item => nextRun(item.time ? item : plan, Date.now())).filter(Boolean).sort()[0];
  const prefix = current?.enabled ? 'Next scan · ' : 'Next if enabled · ';
  byId('preview').textContent = date ? prefix + format(date) : 'Choose days and a time to see the next run.';
  byId('save').disabled = !changed();
  byId('enable').disabled = Boolean(current?.enabled && !changed());
  if (current?.enabled) byId('enable').textContent = active(plan).length ? 'Save changes' : 'Save and turn off';
}

function render(keepDraft = false) {
  byId('account').textContent = current ? user.email || 'Signed in' : 'Sign in to manage this report';
  byId('access').textContent = current ? 'Operator · Changes affect the public report.'
    : 'Use your Riposter operator account. The empty form below is a preview.';
  signIn.hidden = busy || Boolean(current);
  byId('logout').hidden = !current;
  byId('summary').hidden = !current;
  byId('pause').hidden = !current?.enabled;
  byId('save').hidden = Boolean(current?.enabled);
  byId('enable').textContent = current?.enabled ? 'Save changes' : 'Save and enable';
  byId('action-title').textContent = current?.enabled ? 'Update harvesting' : 'Schedule harvesting';
  byId('impact').textContent = current?.enabled
    ? 'Save to apply edits. Pausing or removing every source turns harvesting off.'
    : 'For a one-time scan, save while off and use Scan now above. Enable the schedule for recurring scans.';
  if (current) {
    byId('usage').textContent = (current.used || 0) + ' AI inputs used today.';
    byId('authentication').textContent = current.app ? 'GitHub App configured for discovery.' : 'Discovery uses GitHub’s public API.';
    byId('state').textContent = current.enabled ? 'Schedule on' : 'Schedule off';
    byId('state').classList.toggle('active', current.enabled);
    byId('next').textContent = current.nextRun ? 'Next scan · ' + format(current.nextRun) : 'No automatic scan scheduled.';
    const running = current.progress?.filter(p => p.page > 1 || p.offset > 0) || [];
    byId('progress').textContent = running.length ? 'Organization progress · ' +
      running.map(p => p.name + ' · page ' + p.page + ' · ' + p.offset + ' checked').join(', ') : '';
    const labels = { success: 'Completed', partial: 'Some sources unavailable', failed: 'Failed. Check repository access', running: 'In progress', 'module-paused': 'Paused in Scoutios', cancelled: 'Cancelled', unknown: 'Status unavailable' };
    byId('last').textContent = current.lastRun ? 'Last scan · ' + format(current.lastRun) + ' · ' + labels[current.status] : '';
  }
  if (!keepDraft) {
    setSources(current);
    byId('budget').value = current?.budget || '';
    if (!current) {
      byId('usage').textContent = '';
      byId('authentication').textContent = '';
    }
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
    const anchor = field.closest('.buttons, .days, .time-row');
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
  scans.sync();
  byId('editor').disabled = busy || !current;
  signIn.disabled = busy;
  signIn.hidden = busy || Boolean(current);
  for (const id of ['logout', 'pause', 'reload']) byId(id).disabled = busy;
}

async function disconnect() {
  user = null;
  current = null;
  render();
  try { await logOut(); } catch { /* The local controls have already been cleared. */ }
}

async function request(body, keepDraft = false) {
  if (busy || !user) return;
  resetNotice();
  lock(true);
  try {
    byId('notice').textContent = body ? 'Saving…' : 'Checking operator access…';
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
      const { index, kind } = await res.json();
      const name = body[kind]?.[index]?.name;
      problem('Check ' + (name || 'the source') + '. It must be public and available at this address. Repositories need issues enabled.');
      return;
    }
    if (!res.ok) throw Error();
    current = await res.json();
    render(keepDraft);
    scans.loaded();
    if (body) {
      byId('notice').textContent = keepDraft ? 'Harvesting paused.' + (changed() ? ' Your edits are still unsaved.' : '')
        : current.enabled ? 'Schedule saved.' : 'Settings saved. The schedule is off.';
      byId('notice').scrollIntoView({ block: 'nearest' });
    }
  } catch {
    byId('notice').textContent = '';
    if (!current) await disconnect();
    problem(body ? 'Could not confirm the change. Check your connection and try again.'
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
  if (enabled && !active(plan).length) return problem('Add or resume a source before enabling.', byId('add-repository'));
  if (enabled && !plan.days.length) return problem('Choose at least one default scan day.', days()[0]);
  if (enabled && !plan.time) return problem('Set a start time in UTC.', byId('time'));
  if ((enabled || plan.budget !== null) && (!Number.isInteger(plan.budget) || plan.budget < 1 || plan.budget > 300)) {
    return problem('Choose a daily limit between 1 and 300.', byId('budget'));
  }
  request({ ...plan, enabled, revision: current.revision });
}

defineSneatSignIn();
signIn.actions = {
  async signInWithProvider(provider, signal) {
    resetNotice();
    const candidate = await signInWithProvider(provider, signal);
    if (!candidate || signal.aborted) return;
    user = candidate;
    void request().then(() => {
      if (current) byId('logout').focus({ preventScroll: true });
    });
  },
};
byId('logout').addEventListener('click', async () => {
  lock(true);
  resetNotice();
  try { await disconnect(); } finally { lock(false); }
  signIn.focus();
});
byId('pause').addEventListener('click', () => request({ enabled: false, revision: current.revision }, true));
byId('reload').addEventListener('click', () => request());
byId('editor').addEventListener('input', edit);
for (const [id, values] of [['daily', [0, 1, 2, 3, 4, 5, 6]], ['weekdays', [1, 2, 3, 4, 5]], ['clear', []]]) {
  byId(id).addEventListener('click', () => {
    days().forEach(i => { i.checked = values.includes(Number(i.value)); });
    edit();
  });
}
byId('discard').addEventListener('click', () => { resetNotice(); render(); });
byId('form').addEventListener('submit', event => event.preventDefault());
byId('enable').addEventListener('click', () => save(!current.enabled || active(draft()).length > 0));
byId('save').addEventListener('click', () => save(false));
render();
