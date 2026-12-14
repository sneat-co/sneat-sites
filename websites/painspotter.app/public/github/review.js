import { counts, loadReports, parseSources, summary, thoughtCandidate } from './evidence.js';

const byId = id => document.getElementById(id);
const links = byId('links');
const load = byId('load');
const clear = byId('clear');
const example = byId('example');
const claim = byId('claim');
const gap = byId('gap');
const copy = byId('copy');
const review = byId('review');
const reports = byId('reports');
const manual = byId('manual');
let results = [];
let pending;

function status(message, error = false) {
  byId('status').classList.toggle('error', error);
  byId('status').textContent = message;
}

function updateLinks() {
  const empty = !links.value.trim();
  const count = empty ? 0 : links.value.trim().split(/\r?\n/).length;
  byId('link-count').textContent = empty ? '' : '(' + count + ')';
  links.rows = Math.max(3, Math.min(7, count * 2));
  example.hidden = !empty;
  clear.hidden = empty;
  load.disabled = empty;
  status('');
}

function prefill(fragment) {
  try {
    const sources = parseSources(fragment, true);
    links.value = sources.map(item => item.url).join('\n');
    updateLinks();
    status('Check the links, then load the public reports.');
  } catch (error) {
    status(error.message, true);
  }
}

links.addEventListener('input', () => {
  claim.value = '';
  updateLinks();
});
links.value = claim.value = gap.value = '';
updateLinks();
if (location.hash.startsWith('#sources=')) {
  prefill(location.hash);
  history.replaceState(null, '', location.pathname);
}

example.addEventListener('click', () => {
  prefill('#sources=cli/cli/12459/4551983243,cli/cli/12145/5101556426,cli/cli/13768/6660363368');
  claim.value = 'Switching between personal and work GitHub accounts interrupts developers in the terminal.';
  load.focus();
});

clear.addEventListener('click', () => {
  if (!review.hidden && !confirm('Clear these reports and notes? Copy your summary first if you need it.')) return;
  pending?.abort();
  results = [];
  reports.replaceChildren();
  byId('copy-status').textContent = '';
  manual.value = links.value = claim.value = gap.value = '';
  review.hidden = manual.hidden = true;
  links.readOnly = load.hidden = false;
  clear.textContent = 'Clear';
  updateLinks();
  links.focus();
});

function refreshSummary() {
  manual.hidden = true;
  byId('copy-status').textContent = '';
  copy.disabled = !results.some(item => !item.error && item.verdict !== 'Unrelated');
  if (copy.disabled) byId('copy-status').textContent = 'No relevant sources to copy.';
}

function render(item, quote) {
  const entry = byId('report').content.cloneNode(true);
  const source = item.source;
  const anchor = entry.querySelector('a');
  anchor.href = source.url;
  anchor.textContent = source.project + ' #' + source.number + (source.comment ? ' · Comment ' + source.comment : '') + ' ↗';
  const heading = entry.querySelector('h3');
  if (item.error) {
    heading.textContent = item.error;
    heading.className = 'error';
    entry.querySelectorAll('label').forEach(label => label.remove());
  } else {
    heading.textContent = item.title;
    const note = entry.querySelector('textarea');
    note.value = item.note;
    note.addEventListener('input', () => { item.note = note.value; });
    if (quote) {
      const thought = byId('thought-candidate').content.cloneNode(true);
      const quoteLine = thought.querySelector('.thought-quote');
      const updateQuote = () => { quoteLine.hidden = note.value.split('\n').includes(quote); };
      quoteLine.querySelector('q').textContent = quote;
      thought.querySelector('.thought-source').href = source.url;
      note.closest('label').after(thought);
      updateQuote();
      note.addEventListener('input', updateQuote);
    }
    const verdict = entry.querySelector('select');
    verdict.addEventListener('change', () => {
      item.verdict = verdict.value;
      refreshSummary();
    });
  }
  reports.append(entry);
}

load.addEventListener('click', async () => {
  let sources;
  try {
    sources = parseSources(links.value);
  } catch (error) {
    status(error.message, true);
    links.focus();
    return;
  }
  load.disabled = links.readOnly = true;
  status('Loading public reports from GitHub…');
  pending = new AbortController();
  const { signal } = pending;
  const items = await loadReports(sources, signal);
  if (signal.aborted) return;
  results = items;
  const failed = items.filter(item => item.error);
  if (failed.length === items.length) {
    load.disabled = links.readOnly = false;
    status(failed[0].error, true);
    return;
  }
  load.hidden = true;
  clear.textContent = 'Clear review';
  status(failed.length ? 'Some reports could not load. They are excluded from the summary.' : 'Reports loaded.', !!failed.length);
  byId('count').textContent = counts(items) + '. Unrelated sources will be left out of the summary.';
  const thought = thoughtCandidate(items);
  for (const item of items) render(item, thought?.report === item ? thought.quote : '');
  review.hidden = false;
  refreshSummary();
  byId('review-title').focus({ preventScroll: true });
  byId('review-title').scrollIntoView();
});

review.addEventListener('input', refreshSummary);
copy.addEventListener('click', async () => {
  const output = summary(claim.value, results, gap.value);
  try {
    await navigator.clipboard.writeText(output);
    byId('copy-status').textContent = 'Summary copied.';
  } catch {
    manual.hidden = false;
    manual.value = output;
    manual.select();
    byId('copy-status').textContent = 'Select and copy the summary below.';
  }
});
