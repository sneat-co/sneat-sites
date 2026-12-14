import { logOut, sendPasswordReset, signIn, signInEmail } from './auth.js';
import { action, badge, byId, dateTime, link, node, renderRows, row } from './admin-view.js';
import { sharedSources, showReport } from './admin-sources.js';
import { githubWatches, showDaily } from './admin-personal.js';
import { configuredSourceCount } from './admin-source-count.js';

const signInPanel = byId('sign-in');
const authTitle = byId('sign-in-title');
const signedOutTitle = authTitle.textContent;
const authMessage = byId('auth-message');
const authInstructions = byId('auth-instructions');
const signedOutInstructions = authInstructions.textContent;
const login = byId('login');
const authFields = byId('auth-fields');
const authActions = byId('auth-actions');
const emailForm = byId('auth-email-form');
const email = byId('auth-email');
const password = byId('auth-password');
const submit = byId('auth-submit');
const passwordReset = byId('auth-reset');
const signupNote = byId('auth-signup-note');
const authModes = [...authFields.querySelectorAll('[data-auth-mode]')];
const cancelLogin = byId('cancel-login');
const retryAccess = byId('retry-access');
const logout = byId('logout');
const workspace = byId('workspace');
const sourceTotal = byId('source-total');
const firstSource = byId('first-source');
const sourceCount = configuredSourceCount(total => {
  sourceTotal.textContent = total;
  firstSource.hidden = total !== 0;
});
const modules = {
  riposter: { title: 'Riposter', description: 'Finds relevant discussions and opportunities to reply.', destination: 'Open Riposter', url: 'https://riposter.app/my/' },
  painspotter: { title: 'PainSpotter', description: 'Groups reports of recurring problems and workarounds, with source evidence.', destination: 'Open public report', url: 'https://painspotter.app/daily/' },
  worthythoughts: { title: 'WorthyThoughts', description: 'Recognizes quotable ideas in eligible shared public content and sends candidates to editors.', destination: 'Open editorial review', url: 'https://worthythoughts.com/my/review/' },
};
const moduleStates = { active: 'Connected', paused: 'Paused', disconnected: 'Disconnected' };
let session;
let authAttempt;
let emailMode = 'signin';

function untilAborted(result, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    result.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function sessionFor(user) {
  return { user, controller: new AbortController() };
}

function denied(error) {
  return error.status === 401 || error.status === 403;
}

function temporary(error) {
  return !error.status || [404, 408, 429].includes(error.status) || error.status >= 500;
}

async function request(path, owner, body) {
  const headers = { Accept: 'application/json' };
  const signal = AbortSignal.any([owner.controller.signal, AbortSignal.timeout(25000)]);
  if (path !== 'report') {
    try {
      headers.Authorization = 'Bearer ' + await untilAborted(owner.user.getIdToken(), signal);
    } catch (error) {
      if (['auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-disabled'].includes(error?.code)) {
        throw Object.assign(new Error('Firebase session expired'), { status: 401 });
      }
      throw error;
    }
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/admin/' + path, {
    method: body === undefined ? 'GET' : 'PUT', headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Object.assign(new Error('Admin request failed'), { status: response.status, code: data?.error });
  }
  return response.json();
}

function errorText(error, pane, saving) {
  if (error.status === 401) return 'Your session expired. Sign in again.';
  if (error.status === 403 && ['daily', 'watches'].includes(pane)) return 'Only the authorized Riposter owner can access this personal monitoring.';
  if (error.status === 403) return 'This account does not have operator access. Sign in with an operator account.';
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

  async function showFailure(error, owner, saving) {
    if (owner !== session) return;
    if (name === 'modules' && (!saving || denied(error) || temporary(error))) {
      await loseAccess(error, owner);
      return;
    }
    if (temporary(error) || denied(error)) editable = false;
    if (saving && editable) sourceCount.update(name, 'ready', value);
    else sourceCount.update(name, 'failed', error.status);
    if (denied(error)) {
      value = undefined;
      render(value);
    }
    notice(errorText(error, name, saving), true);
  }

  const controls = {
    get value() { return editable ? value : undefined; },
    notice,
    async save(body, success) {
      if (!session || busy || !editable) return false;
      const owner = session;
      busy = true;
      updateControls();
      sourceCount.update(name, 'loading');
      notice('Saving…');
      try {
        const result = await request(path, owner, body);
        if (owner !== session) return false;
        value = result;
        render(value, true);
        sourceCount.update(name, 'ready', value);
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
            sourceCount.update(name, 'ready', value);
            editable = true;
            notice('Settings changed elsewhere. The latest settings are shown. Review them before trying again.', true);
          } catch (reloadError) {
            await showFailure(reloadError, owner, false);
          }
        } else {
          await showFailure(error, owner, true);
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
    sourceCount.update(name, 'loading');
    notice('Loading…');
    try {
      const latest = await request(path, owner);
      if (owner !== session) return false;
      value = latest;
      render(value);
      sourceCount.update(name, 'ready', value);
      editable = true;
      notice('');
      return true;
    } catch (error) {
      await showFailure(error, owner, false);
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
  return (data, saved) => {
    if (data?.editorial) {
      const { pending, approved, published, windowStart } = data.editorial;
      editorial.textContent = `${pending} awaiting review · ${approved} approved or publishing · ${published} published${windowStart ? ' · Since ' + dateTime(windowStart) : ''}`;
    } else if (!saved) {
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

function showAuthActions({ stop = false, retry = false } = {}) {
  cancelLogin.hidden = !stop;
  retryAccess.hidden = !retry;
  authActions.hidden = !stop && !retry;
}

function setEmailMode(mode) {
  emailMode = mode;
  const creating = mode === 'signup';
  for (const button of authModes) button.setAttribute('aria-pressed', String(button.dataset.authMode === mode));
  submit.textContent = creating ? 'Create Sneat Co. account' : 'Sign in';
  password.autocomplete = creating ? 'new-password' : 'current-password';
  passwordReset.hidden = creating;
  signupNote.hidden = !creating;
}

function hideWorkspace() {
  workspace.hidden = true;
  signInPanel.hidden = false;
  panes.forEach(pane => pane.clear());
  sourceCount.reset();
}

async function endSession(message) {
  session?.controller.abort();
  session = undefined;
  hideWorkspace();
  logout.hidden = true;
  showAuthActions();
  retryAccess.disabled = false;
  emailForm.reset();
  setEmailMode('signin');
  authFields.hidden = false;
  authTitle.textContent = signedOutTitle;
  authInstructions.textContent = signedOutInstructions;
  showAuthMessage(message);
  authFields.disabled = true;
  try { await logOut(); } catch { /* The local workspace has already been cleared. */ }
  authFields.disabled = false;
  login.focus();
}

async function loseAccess(error, owner) {
  if (denied(error)) {
    await endSession(errorText(error, 'modules', false));
    return;
  }
  owner.controller.abort();
  session = sessionFor(owner.user);
  hideWorkspace();
  showAuthMessage('The Scoutios operator access service is temporarily unavailable. Retry access in a moment.');
  showAuthActions({ retry: true });
  retryAccess.disabled = false;
  retryAccess.focus();
}

async function verifyAccess() {
  const owner = session;
  if (!owner || retryAccess.disabled) return;
  retryAccess.disabled = true;
  showAuthMessage('Checking operator access…', false);
  try {
    if (!await modulePane.load() || owner !== session) return;
    showAuthMessage('');
    signInPanel.hidden = true;
    showAuthActions();
    workspace.hidden = false;
    workspace.querySelector('.jump a').focus();
    void Promise.allSettled([sourcePane.load(), reportPane.load(), watchesPane.load(), dailyPane.load()]);
  } finally {
    if (owner === session) retryAccess.disabled = false;
  }
}

function authFailure(error, stopped, popup) {
  const closeWindow = popup ? ' Close the sign-in window if it is still open.' : '';
  if (stopped) return 'Stopped waiting for sign-in.' + closeWindow;
  if (error?.name === 'TimeoutError') return 'Sign-in timed out. Try again.' + closeWindow;
  switch (error?.code) {
    case 'auth/popup-blocked':
      return 'Allow pop-ups for Scoutios and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled.';
    case 'auth/account-exists-with-different-credential':
      return 'This Sneat Co. account uses a different sign-in method. Try the method you used before.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'A Sneat Co. account already uses this email address. Try signing in.';
    case 'auth/weak-password':
      return 'Choose a stronger password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Try again in a moment.';
    default:
      return 'Sneat Co. sign-in is unavailable. Try again.';
  }
}

async function authenticate(start, trigger, { popup, message }) {
  if (authAttempt || session || authFields.disabled) return;
  const attempt = new AbortController();
  authAttempt = attempt;
  const signal = AbortSignal.any([attempt.signal, AbortSignal.timeout(popup ? 120000 : 25000)]);
  authFields.disabled = true;
  showAuthActions({ stop: true });
  cancelLogin.focus();
  showAuthMessage(message, false);
  try {
    const pending = start();
    // Firebase can finish after the page stops waiting. A late result cannot
    // enter the workspace, and can be cleared if no newer sign-in is underway.
    void pending.then(async () => {
      if (signal.aborted && !session && (!authAttempt || authAttempt === attempt)) await logOut();
    }).catch(() => {});
    const user = await untilAborted(pending, signal);
    if (authAttempt !== attempt) return;
    authAttempt = undefined;
    showAuthActions();
    emailForm.reset();
    authFields.hidden = true;
    session = sessionFor(user);
    logout.hidden = false;
    logout.focus({ preventScroll: true });
    authTitle.textContent = 'Operator access';
    authInstructions.textContent = 'Signed in with your Sneat Co. account.';
    await verifyAccess();
  } catch (error) {
    if (authAttempt === attempt) showAuthMessage(authFailure(error, attempt.signal.aborted, popup));
  } finally {
    if (authAttempt === attempt) {
      authAttempt = undefined;
      authFields.disabled = false;
      showAuthActions();
      trigger.focus();
    }
  }
}

for (const button of authFields.querySelectorAll('[data-auth-provider]')) {
  button.onclick = () => authenticate(() => signIn(button.dataset.authProvider), button, {
    popup: true, message: 'Waiting for Sneat Co. sign-in…',
  });
}
for (const button of authModes) {
  button.onclick = () => {
    setEmailMode(button.dataset.authMode);
    showAuthMessage('');
  };
}
emailForm.onsubmit = event => {
  event.preventDefault();
  const creating = emailMode === 'signup';
  return authenticate(() => signInEmail(email.value.trim(), password.value, creating), submit, {
    popup: false, message: creating ? 'Creating your Sneat Co. account…' : 'Signing in…',
  });
};
passwordReset.onclick = async () => {
  if (authFields.disabled || !email.reportValidity()) return;
  const confirmReset = 'If that email matches a Sneat Co. account, a password reset link will be sent.';
  authFields.disabled = true;
  showAuthMessage('Requesting a password reset link…', false);
  try {
    const address = email.value.trim();
    await untilAborted(sendPasswordReset(address), AbortSignal.timeout(25000));
    showAuthMessage(confirmReset, false);
  } catch (error) {
    if (error?.code === 'auth/user-not-found') showAuthMessage(confirmReset, false);
    else showAuthMessage('The password reset link could not be requested. Try again.');
  } finally {
    authFields.disabled = false;
    passwordReset.focus();
  }
};

cancelLogin.onclick = () => authAttempt?.abort();
retryAccess.onclick = () => verifyAccess();
logout.onclick = () => endSession('');
authFields.disabled = false;
