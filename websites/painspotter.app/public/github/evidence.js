const ref = /^([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9._-]{1,100})\/([1-9]\d{0,14})(?:\/([1-9]\d{0,14}))?$/i;
const link = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)(?:#issuecomment-(\d+))?$/i;
const api = 'https://api.github.com';
const badInput = 'Use one to ten public GitHub issue or comment links, one per line. Check for extra parameters or unsupported links.';

export function parseSources(value, fragment = false) {
  if (value.length > 2400 || (fragment && !value.startsWith('#sources='))) throw Error(badInput);
  const items = fragment ? value.slice(9).split(',') : value.trim().split(/\r?\n/);
  if (items.length > 10) throw Error(badInput);
  const unique = new Map();
  for (const item of items) {
    let source = item;
    if (!fragment) {
      const match = link.exec(item.trim());
      if (!match) throw Error(badInput);
      source = match[1] + '/' + match[2] + (match[3] ? '/' + match[3] : '');
    }
    const parts = ref.exec(source);
    if (!parts || ['.', '..'].includes(parts[2])) throw Error(badInput);
    const [, owner, repo, number, comment] = parts;
    const project = owner + '/' + repo;
    const issue = project + '/issues/' + number;
    const url = 'https://github.com/' + issue + (comment ? '#issuecomment-' + comment : '');
    unique.set(url.toLowerCase(), { url, issue, project, number, comment });
  }
  return [...unique.values()];
}

const workaround = /\b(work[ -]?around|instead|manually|had to|have to|only way|temporary fix|solved|fixed (by|in)|works? (if|for me))\b/i;
const explicitPain = /\b(pain points?|friction|struggl(?:e[sd]?|ing)|frustrat(?:ion|ing|ed)|painful|block(?:er|ing) me)\b/i;
const pain = /\b(can['’]t|cannot|doesn['’]t|unable|unexpected|missing|broken|problem|fail(?:ed|s|ure)?|stuck|slow|error|frustrating|difficult|timeout)\b/i;

// Use the original words. Surface both a symptom and a possible resolution when available.
export function suggestNote(body) {
  // Keep prose segments separate so text on either side of a template
  // comment or fenced code block never becomes a newly invented sentence.
  const lines = String(body || '').split(/<!--[\s\S]*?(?:-->|$)|```[\s\S]*?(?:```|$)/)
    .flatMap(segment => segment.split(/\r?\n|(?<=[.!?])\s+/)).map(line => line.trim())
    .filter(line => line.length > 10 && !/^[#>]/.test(line));
  const symptom = lines.find(line => explicitPain.test(line)) || lines.find(line => pain.test(line));
  const remedy = lines.find(line => workaround.test(line) && line !== symptom);
  const selected = [symptom, remedy].filter(Boolean);
  if (!selected.length && lines.length) selected.push(lines[0]);
  return selected.map(line => line.length > 400 ? line.slice(0, 399) + '…' : line).join('\n');
}

async function read(path, signal) {
  const res = await fetch(api + '/repos/' + path, {
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (res.status === 403 || res.status === 429) throw Error('GitHub is limiting requests. Try again later.');
  if (!res.ok) throw Error('Could not read this source. Check that the link is public and still available.');
  return res.json();
}

const same = (left, right) => typeof left === 'string' && left.toLowerCase() === right.toLowerCase();

async function readIssue(source, signal) {
  const issue = await read(source.issue, signal);
  if (issue.pull_request || !same(issue.html_url, 'https://github.com/' + source.issue)
      || String(issue.number) !== source.number || !issue.title) {
    throw Error('Choose a public issue or issue comment. Pull requests are unsupported.');
  }
  return issue;
}

export async function loadReports(sources, signal) {
  const issues = new Map();
  return Promise.all(sources.map(async source => {
    try {
      const key = source.issue.toLowerCase();
      if (!issues.has(key)) issues.set(key, readIssue(source, signal));
      const issue = await issues.get(key);
      let body = issue.body;
      if (source.comment) {
        const reply = await read(source.project + '/issues/comments/' + source.comment, signal);
        if (!same(reply.html_url, source.url) || !same(reply.issue_url, api + '/repos/' + source.issue)
            || String(reply.id) !== source.comment) {
          throw Error('This comment does not belong to the linked issue.');
        }
        body = reply.body;
      }
      return { source, title: issue.title, note: suggestNote(body), verdict: 'Unreviewed' };
    } catch (error) {
      return { source, error: error instanceof TypeError || error.name === 'TimeoutError'
        ? 'Could not reach GitHub. Open the source to check it or try again later.' : error.message };
    }
  }));
}

export function counts(reports) {
  const loaded = reports.filter(item => !item.error);
  const threads = new Set(loaded.map(item => item.source.issue.toLowerCase())).size;
  return loaded.length + ' source' + (loaded.length === 1 ? '' : 's') + ' across ' + threads +
    ' distinct issue' + (threads === 1 ? '' : 's');
}

export function summary(claim, reports, gap) {
  const included = reports.filter(item => !item.error && item.verdict !== 'Unrelated');
  const sections = [claim.trim() || 'GitHub evidence review', counts(included)];
  for (const item of included) {
    sections.push([item.verdict + ' — ' + item.title, item.note.trim(), item.source.url].filter(Boolean).join('\n'));
  }
  if (gap.trim()) sections.push('Open question — ' + gap.trim());
  return sections.join('\n\n');
}
