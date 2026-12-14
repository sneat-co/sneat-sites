export const byId = id => document.getElementById(id);

export function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

export function link(text, url) {
  const anchor = node('a', '', text);
  anchor.href = url;
  return anchor;
}

export function dateTime(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
  }).format(date) + ' UTC' : '';
}

export function badge(text, state) {
  const chip = node('span', 'badge', text);
  chip.dataset.state = state;
  return chip;
}

export function row(title, state, ...content) {
  const item = node('li', 'row');
  const copy = node('div', 'row-copy');
  const heading = node('div', 'row-title');
  heading.append(node('strong', '', title));
  if (state) heading.append(state);
  copy.append(heading, ...content);
  const actions = node('div', 'row-actions');
  item.append(copy, actions);
  return { item, actions };
}

export function action(text, subject, key, handler, destructive = false) {
  const button = node('button', destructive ? 'destructive' : '', text);
  button.type = 'button';
  button.dataset.focus = key;
  button.setAttribute('aria-label', text + ' ' + subject);
  button.onclick = handler;
  return button;
}

// Restore focus to the changed row when its action is replaced or removed.
export function renderRows(list, rows) {
  const focused = document.activeElement;
  const key = list.contains(focused) ? focused.dataset.focus : '';
  list.replaceChildren(...rows);
  if (key) {
    const buttons = [...list.querySelectorAll('button')];
    const target = buttons.find(button => button.dataset.focus === key)
      || list.closest('.panel').querySelector('[data-load]');
    target?.focus({ preventScroll: true });
  }
}
