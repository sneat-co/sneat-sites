import { topic } from '../topic.js';

const byId = id => document.getElementById(id);
const clock = value => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
}).format(value) + ' UTC';
const spacing = 15 * 60000;
const reloadHint = 'Settings changed. Reload the latest settings before scanning.';

function explain({ current, dirty }) {
  if (dirty) return current.enabled ? 'Save or discard your changes before scanning.'
    : 'Choose “Save while off” below, then scan without starting a schedule.';
  if (![...current.repositories, ...current.organizations].some(s => !s.paused)) {
    return 'Add or resume a source below, set a daily AI limit and choose “Save while off”.';
  }
  if (!current.budget) return 'Set a daily AI limit and save your settings before scanning.';
  const now = Date.now();
  if (current.lastRun?.slice(0, 10) === new Date(now).toISOString().slice(0, 10)
      && (current.used >= current.budget || current.batches >= 96)) {
    return 'Daily limit reached. Scanning is available again at midnight UTC.';
  }
  const ready = Date.parse(current.lastRun) + spacing;
  return ready > now ? 'Next scan available at ' + clock(ready) + '.' : '';
}

function summary({ status, report, completed, more, inputs }) {
  if (status === 'module-paused') return 'The PainSpotter module is paused or disconnected in Scoutios. No new report was published.';
  if (status === 'module-unavailable') return 'Scoutios availability could not be checked. Try again later.';
  if (status === 'failed') return 'Scan failed. Check source access and try again later.';
  if (status === 'cancelled') return 'Scan cancelled. No new report was published.';
  const partial = status === 'partial' ? ' Some sources were unavailable.' : '';
  if (!report) return 'No eligible repositories found in this batch.' + partial;
  const count = report.groups.reduce((n, group) => n + group.links.length, 0);
  const scope = completed + (completed === 1 ? ' repository checked.' : ' repositories checked.');
  const result = count ? count + (count === 1 ? ' issue' : ' issues') + ' in the public report.'
    : 'No qualifying issues found.';
  return [scope, result, inputs + (inputs === 1 ? ' new AI input.' : ' new AI inputs.'),
    more ? 'More sources remain.' : ''].join(' ').trim() + partial;
}

async function readEvents(response, consume) {
  const stream = response.body.pipeThrough(new TextDecoderStream());
  let pending = '';
  const reader = stream.getReader();
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    const lines = (pending + chunk).split('\n');
    pending = lines.pop();
    for (const line of lines) {
      const event = JSON.parse(line);
      consume(event);
      if (event.stage === 'complete') { await reader.cancel(); return; }
    }
  }
  throw Error('Disconnected');
}

export function scanControls(session, render) {
  const start = byId('scan-now');
  const check = byId('scan-reconnect');
  const results = byId('scan-results');
  const progress = byId('scan-progress');
  const activity = byId('scan-activity');
  const status = byId('scan-status');
  const report = byId('scan-report');
  let observer;
  let wake;
  let cooldown;
  let watching;
  let stale;

  function clear() {
    activity.hidden = progress.hidden = report.hidden = true;
    results.replaceChildren();
    status.textContent = '';
  }

  function sync() {
    const state = session();
    const { current, busy } = state;
    clearTimeout(cooldown);
    byId('scan-panel').hidden = !current;
    if (!current) {
      observer?.abort();
      observer = undefined;
      clearTimeout(wake);
      watching = undefined;
      stale = undefined;
      clear();
      return;
    }
    if (stale === current) byId('reload').hidden = false;
    const reason = stale === current ? reloadHint : explain(state);
    byId('scan-hint').textContent = observer ? '' : reason;
    start.disabled = Boolean(busy || observer || reason);
    check.disabled = Boolean(busy || observer);
    const now = Date.now();
    const ready = Date.parse(current.lastRun) + spacing;
    const midnight = new Date(now).setUTCHours(24, 0, 0, 0);
    const available = ready > now ? Math.min(midnight, ready) : midnight;
    cooldown = setTimeout(sync, available - now + 50);
    // One wake-up at the expected run, never a polling loop.
    if (current.nextRun !== watching) {
      clearTimeout(wake);
      watching = current.nextRun;
      if (watching && Date.parse(watching) > now) {
        wake = setTimeout(() => observe(false), Date.parse(watching) - now + 1500);
      }
    }
  }

  // Refresh only the run label when settings have changed elsewhere. A full
  // settings refresh would overwrite the operator’s unsaved source edits.
  function changedElsewhere(current, started, status) {
    stale = current;
    if (started && (!current.lastRun || started >= current.lastRun)) {
      Object.assign(current, { lastRun: started, status });
    } else if (current.status === 'running') current.status = 'unknown';
    render();
  }

  function show(event) {
    const { current } = session();
    const { mode, completed, total, name, stage } = event;
    const label = mode === 'manual' ? 'One-time scan' : 'Scheduled scan';
    const steps = {
      starting: 'Preparing this batch…',
      discovery: 'Checking ' + name + '…',
      repository: 'Checking ' + name + ' · ' + completed + ' of ' + total + ' done',
      checked: completed + ' of ' + total + ' repositories checked',
      grouping: 'Grouping related issues with AI…',
      publishing: 'Publishing the report…',
    };
    progress.hidden = stage === 'complete';
    if (total) {
      progress.max = total;
      progress.value = completed;
    } else {
      progress.removeAttribute('value');
    }
    if (stage !== 'complete') {
      status.textContent = label + ' · ' + steps[stage];
      return;
    }
    // A settings response can arrive before the last buffered scan event.
    // Never roll back that newer snapshot or attach old results to it.
    if (event.revision < current.revision || event.started < current.lastRun) {
      clear();
      return;
    }
    status.textContent = label + ' · ' + summary(event);
    if (event.revision > current.revision ||
        (event.revision === undefined && event.status === 'cancelled' && current.status !== 'cancelled')) {
      changedElsewhere(current, event.started, event.status);
      return;
    }
    if (['module-paused', 'module-unavailable'].includes(event.status) && event.used === undefined) {
      current.nextRun = event.nextRun;
      render();
      return;
    }
    if (event.report) {
      report.hidden = false;
      results.replaceChildren(...event.report.groups.map(topic));
    }
    // Cancellation after a local pause has no counters of its own. Keep
    // the values returned by the save, including its new schedule.
    current.lastRun = event.started;
    current.status = event.status;
    if (event.used !== undefined) {
      Object.assign(current, {
        used: event.used, batches: event.batches, nextRun: event.nextRun, progress: event.progress,
      });
    }
    render();
  }

  async function observe(manual) {
    const state = session();
    const { current, user, busy } = state;
    if (!current || observer || busy || (manual && (current === stale || explain(state)))) return;
    const controller = new AbortController();
    observer = controller;
    byId('notice').textContent = '';
    const timeout = setTimeout(() => controller.abort(), 5 * 60000);
    clear();
    sync();
    activity.hidden = progress.hidden = false;
    progress.removeAttribute('value');
    status.textContent = manual ? 'Starting scan…' : 'Checking for an active scan…';
    function disconnected() {
      if (current === session().current && current.status === 'running') {
        current.status = 'unknown';
        render();
      }
    }
    try {
      const headers = { Authorization: 'Bearer ' + await user.getIdToken() };
      if (manual) headers['Content-Type'] = 'application/json';
      const response = await fetch('/api/daily/scan', {
        headers, method: manual ? 'POST' : 'GET', redirect: 'error', credentials: 'omit',
        cache: 'no-store', signal: controller.signal, body: manual ? JSON.stringify({ revision: current.revision }) : undefined,
      });
      if (observer !== controller) return;
      if (response.status === 204) {
        // A short batch can finish before a timer or reconnect reaches it.
        // Refresh counters once, without replaying the POST or losing edits.
        const res = await fetch('/api/daily/settings', {
          headers, cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal,
        });
        if (!res.ok) throw Error('Unavailable');
        const latest = await res.json();
        if (observer !== controller || current !== session().current) return;
        if (latest.revision !== current.revision) {
          status.textContent = 'Scan status refreshed.';
          changedElsewhere(current, latest.lastRun, latest.status);
          return;
        }
        Object.assign(current, latest);
        render();
        status.textContent = latest.status === 'running' ? 'A scan just started. Check scan progress to follow it.'
          : 'No active scan. View the public report for the latest results.';
        report.hidden = latest.status === 'running';
        return;
      }
      if (!response.ok) {
        const { error, retryAt } = await response.json();
        if (observer !== controller || current !== session().current) return;
        if (error === 'running') {
          observer = undefined;
          return observe(false);
        }
        status.textContent = retryAt ? 'Scan available again at ' + clock(Date.parse(retryAt)) + '.'
          : error === 'conflict' ? 'Scan could not start.'
          : error === 'access' ? 'Check your operator access and sign in again.'
          : !manual ? 'Could not join this scan. Check scan progress to reconnect.'
          : 'Unable to start a scan. Check your saved sources and AI limit.';
        if (error === 'conflict') changedElsewhere(current);
        else disconnected();
        return;
      }
      await readEvents(response, event => {
        if (observer === controller) show(event);
      });
    } catch {
      if (observer === controller) {
        if (current !== session().current) return clear();
        disconnected();
        status.textContent = 'Live updates disconnected. Check scan progress to reconnect without starting another scan.';
      }
    } finally {
      clearTimeout(timeout);
      if (observer === controller) {
        observer = undefined;
        progress.hidden = true;
        sync();
      }
    }
  }

  start.addEventListener('click', () => observe(true));
  check.addEventListener('click', () => observe(false));
  return {
    sync,
    loaded() {
      // A local save can settle just after its cancellation event arrived.
      stale = undefined;
      byId('reload').hidden = true;
      if (!observer) clear();
      if (session().current.status === 'running') queueMicrotask(() => observe(false));
    },
  };
}
