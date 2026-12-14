import { signIn, logOut } from './auth.js';
import { action, badge, byId, dateTime, link, node, renderRows, row } from './admin-view.js';
import { sharedSources, showReport } from './admin-sources.js';
import { githubWatches, showDaily } from './admin-personal.js';

const signInPanel = byId('sign-in');
const authMessage = byId('auth-message');
const login = byId('login');
const logout = byId('logout');
const workspace = byId('workspace');
const modules = {
  riposter: { title: 'Riposter', description: 'Finds relevant discussions and opportunities to reply.', destination: 'Open Riposter', url: 'https://riposter.app/my/' },
  painspotter: { title: 'PainSpotter', description: 'Groups reports of recurring problems and workarounds, with source evidence.', destination: 'Open public report', url: 'https://painspotter.app/daily/' },
  worthythoughts: { title: 'WorthyThoughts', description: 'Recognizes quotable ideas in eligible shared public content and sends candidates to editors.', destination: 'Open editorial review', url: 'https://worthythoughts.com/my/review/' },
};
const moduleStates = { active: 'Connected', paused: 'Paused', disconnected: 'Disconnected' };
let session;

async function request(path, owner, body) {
  const headers = { Accept: 'application/json' };
  if (path !== 'report') headers.Authorization = 'Bearer ' + await owner.user.getIdToken();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/admin/' + path, {
    method: body === undefined ? 'GET' : 'PUT', headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: owner.controller.signal,
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error('Admin request failed'), { status: response.status, code: data?.error });
  return data;
}

function errorText(error, pane, saving) {
  if (error.status === 401) return 'Your session expired. Sign out and sign in again.';
  if (error.status === 403 && ['daily', 'watches'].includes(pane)) return 'Only the authorized Riposter owner can access this personal monitoring.';
  if (error.status === 403) return 'This account does not have operator access.';
  if (error.code === 'watch_exists') return 'This GitHub watch already exists.';
  if (error.code === 'watch_limit') return 'The GitHub watch limit has been reached. Remove a watch before adding another.';
  if (error.code === 'source') return 'GitHub could not verify this source as public. Check the name and try again.';
  if (error.status === 400 || error.status === 422) return 'The service did not accept these settings. Check the inputs and try again.';
  return saving ? 'The save could not be confirmed. Refresh this section before trying again.' : 'Temporarily unavailable. Use Refresh to try again.';
}

function createPane(name, path, createView) {
  const message = document.querySelector(`[data-message="${name}"]`);
  const panel = message.closest('.panel');
  const refresh = panel.querySelector('[data-load]');
  let value;
  let busy = false;
  let editable = false;

  function notice(text, isError = false) {
    message.hidden = !text;
    message.textContent = text;
    message.dataset.state = isError ? 'error' : 'info';
  }

  function updateControls() {
    refresh.setAttribute('aria-disabled', String(busy));
    for (const button of panel.querySelectorAll('button:not([data-load])')) {
      button.setAttribute('aria-disabled', String(busy || !editable));
    }
    for (const input of panel.querySelectorAll('input, select')) input.disabled = busy || !editable;
  }

  const controls = {
    get value() { return editable ? value : undefined; },
    notice,
    async save(body, success) {
      if (!session || busy || !editable) return false;
      const owner = session;
      busy = true;
      updateControls();
      notice('Saving…');
      try {
        const result = await request(path, owner, body);
        if (owner !== session) return false;
        value = result;
        render(value, true);
        notice(success);
        return true;
      } catch (error) {
        if (owner !== session) return false;
        if (error.status === 409 && !['watch_exists', 'watch_limit'].includes(error.code)) {
          editable = false;
          try {
            const latest = await request(path, owner);
            if (owner !== session) return false;
            value = latest;
            render(value);
            editable = true;
            notice('Settings changed elsewhere. The latest settings are shown. Review them before trying again.', true);
          } catch (reloadError) {
            if (owner === session) notice(errorText(reloadError, name, false), true);
          }
        } else {
          if (!error.status || error.status >= 500) editable = false;
          if ([401, 403].includes(error.status)) {
            editable = false;
            value = undefined;
            render(value);
          }
          notice(errorText(error, name, true), true);
        }
        return false;
      } finally {
        if (owner === session) { busy = false; updateControls(); }
      }
    },
  };
  const render = createView(controls);

  async function load() {
    if (!session || busy) return false;
    const owner = session;
    busy = true;
    editable = false;
    updateControls();
    notice('Loading…');
    try {
      const latest = await request(path, owner);
      if (owner !== session) return false;
      value = latest;
      render(value);
      editable = true;
      notice('');
      return true;
    } catch (error) {
      if (owner !== session) return false;
      if ([401, 403].includes(error.status)) {
        value = undefined;
        render(value);
        if (name === 'modules') {
          await endSession(errorText(error, name, false));
          return false;
        }
      }
      notice(errorText(error, name, false), true);
      return false;
    } finally {
      if (owner === session) { busy = false; updateControls(); }
    }
  }

  refresh.onclick = () => load();
  return {
    load,
    clear() {
      value = undefined;
      busy = false;
      editable = false;
      render(value);
      notice('');
      updateControls();
    },
  };
}

function showModules(pane) {
  const editorial = byId('editorial-summary');
  const list = byId('module-list');
  const review = byId('review-total');
  return (data, saved) => {
    if (data?.editorial) {
      const { pending, approved, published, windowStart } = data.editorial;
      review.textContent = pending;
      editorial.textContent = `${pending} awaiting review · ${approved} approved or publishing · ${published} published${windowStart ? ' · Since ' + dateTime(windowStart) : ''}`;
    } else if (!saved) {
      review.textContent = data ? 'Unavailable' : '—';
      editorial.textContent = data ? 'Editorial counts are temporarily unavailable.' : '';
    }
    const rows = Object.entries(data ? modules : {}).map(([key, { title, description, destination, url }]) => {
      const status = data.modules[key];
      if (!Object.hasOwn(moduleStates, status)) throw new Error('Invalid module status');
      const { item, actions } = row(title, badge(moduleStates[status], status), node('p', '', description), link(destination + ' ↗', url));
      const change = state => pane.save({ revision: data.revision, module: key, state }, title + ' is ' + moduleStates[state].toLowerCase() + '.');
      if (status === 'disconnected') {
        actions.append(action('Connect', title, key, () => {
          if (confirm('Connect ' + title + ' and allow new Scoutios work with its existing settings?')) change('active');
        }));
      } else {
        actions.append(
          action(status === 'active' ? 'Pause' : 'Resume', title, key, () => change(status === 'active' ? 'paused' : 'active')),
          action('Disconnect', title, key, () => {
            if (confirm('Disconnect ' + title + ' from new Scoutios work? Its settings will be kept.')) change('disconnected');
          }, true),
        );
      }
      return item;
    });
    renderRows(list, rows);
  };
}

const modulePane = createPane('modules', 'modules', showModules);
const sourcePane = createPane('sources', 'sources', sharedSources);
const reportPane = createPane('report', 'report', () => showReport);
const watchesPane = createPane('watches', 'github-watches', githubWatches);
const dailyPane = createPane('daily', 'daily', () => showDaily);
const panes = [modulePane, sourcePane, reportPane, watchesPane, dailyPane];
const outputsRefresh = document.querySelector('[data-load="report"]');
outputsRefresh.onclick = () => Promise.allSettled([modulePane.load(), reportPane.load()]);

function showAuthMessage(text, isError = Boolean(text)) {
  authMessage.hidden = !text;
  authMessage.dataset.state = isError ? 'error' : 'info';
  authMessage.textContent = text;
}

async function endSession(message) {
  session?.controller.abort();
  session = undefined;
  workspace.hidden = true;
  logout.hidden = true;
  signInPanel.hidden = false;
  panes.forEach(pane => pane.clear());
  showAuthMessage(message);
  login.disabled = true;
  try { await logOut(); } catch { /* The local workspace has already been cleared. */ }
  login.disabled = false;
  login.focus();
}

login.onclick = async () => {
  login.disabled = true;
  showAuthMessage('Opening Google sign-in…', false);
  try {
    const user = await signIn();
    const owner = { user, controller: new AbortController() };
    session = owner;
    showAuthMessage('Checking operator access…', false);
    if (!await modulePane.load()) {
      if (session === owner) await endSession('Operator access could not be verified. Try signing in again.');
      return;
    }
    if (session !== owner) return;
    showAuthMessage('');
    signInPanel.hidden = true;
    logout.hidden = false;
    workspace.hidden = false;
    workspace.querySelector('.jump a').focus();
    void Promise.allSettled([sourcePane.load(), reportPane.load(), watchesPane.load(), dailyPane.load()]);
  } catch (error) {
    const text = error?.code === 'auth/popup-blocked' ? 'Allow pop-ups for Scoutios and try again.'
      : error?.code === 'auth/popup-closed-by-user' ? 'Sign-in was cancelled.' : 'Google sign-in is unavailable. Try again.';
    showAuthMessage(text);
  } finally { login.disabled = false; }
};
logout.onclick = () => endSession('');
