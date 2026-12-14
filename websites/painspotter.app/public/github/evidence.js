import { githubIssuePreview } from '../scoutios/github.js';
import { Registry, Run } from '../scoutios/scoutios.js';
import { findThought } from '../scoutios/thoughts.js';
import { matchesGitHubIssue } from './identity.js';

export { parseSources } from './references.js';

const workaround = /\b(work[ -]?around|instead|manually|had to|have to|only way|temporary fix|solved|fixed (by|in)|works? (if|for me))\b/i;
const explicitPain = /\b(pain points?|friction|struggl(?:e[sd]?|ing)|frustrat(?:ion|ing|ed)|painful|block(?:er|ing) me)\b/i;
const pain = /\b(can['’]t|cannot|doesn['’]t|unable|unexpected|missing|broken|problem|fail(?:ed|s|ure)?|stuck|slow|error|frustrating|difficult|timeout)\b/i;
const fenceLine = /^(?<indent>[ \t]*)(?<list>(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)*)(?<marker>`{3,}|~{3,})(?<tail>.*)$/;

// Use the original words. Surface both a symptom and a possible resolution when available.
export function suggestNote(body) {
  // Keep prose segments separate so text on either side of a template
  // comment or fenced code block never becomes a newly invented sentence.
  const lines = String(body || '').split(/<!--[\s\S]*?(?:--!?>|$)|```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)/)
    .flatMap(segment => segment.split(/\r?\n/))
    .filter(line => !/^(?: {4}|\t|\s*[#>])/.test(line))
    .flatMap(line => line.split(/(?<=[.!?])\s+/)).map(line => line.trim())
    .filter(line => line.length > 10 && !/^[#>]/.test(line));
  const symptom = lines.find(line => explicitPain.test(line)) || lines.find(line => pain.test(line));
  const remedy = lines.find(line => workaround.test(line) && line !== symptom);
  const selected = [symptom, remedy].filter(Boolean);
  if (!selected.length && lines.length) selected.push(lines[0]);
  return selected.map(line => line.length > 400 ? line.slice(0, 399) + '…' : line).join('\n');
}

function columnWidth(prefix) {
  let width = 0;
  for (const char of prefix) width += char === '\t' ? 4 - (width % 4) : 1;
  return width;
}

function publicThought(body) {
  let fence = '';
  let fenceIndent = 0;
  let hidden = false;
  // Keep the original boundaries and one extra character beyond the matcher's
  // limit so it can reject a sentence cut short at the end of its window.
  const lines = String(body ?? '').slice(0, 6001).split('\n').map(line => {
    const opening = fenceLine.exec(line)?.groups;
    const indent = opening && columnWidth(opening.indent);
    if (fence) {
      // A closing marker belongs to the same Markdown container as the opening.
      if (opening && !opening.list && indent >= fenceIndent && indent <= fenceIndent + 3
          && opening.marker[0] === fence[0] && opening.marker.length >= fence.length && !opening.tail.trim()) fence = '';
    } else if (!hidden && opening && (opening.list || indent <= 3)
        && (opening.marker[0] === '~' || !opening.tail.includes('`'))) {
      fence = opening.marker;
      fenceIndent = opening.list ? columnWidth(opening.indent + opening.list) : 0;
    } else if (hidden || line.includes('<!--')) {
      for (const [token] of line.matchAll(/<!--|--!?>/g)) hidden = token === '<!--';
    } else {
      return line;
    }
    return ' '.repeat(line.length);
  });
  return findThought(lines.join('\n'));
}

async function read(path, signal) {
  const res = await fetch('https://api.github.com' + path, {
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (res.status === 403 || res.status === 429) throw Error('GitHub is limiting requests. Try again later.');
  if (!res.ok) throw Error('Could not read this source. Check that the link is public and still available.');
  return res.json();
}

export async function loadReports(sources, signal, provider = githubIssuePreview(read)) {
  const registry = new Registry();
  registry.register('github', provider);
  const run = new Run(registry, { signal });
  function collect(query) {
    return run.collect({ source: 'github', access: 'public', query });
  }
  try {
    return await Promise.all(sources.map(async source => {
      try {
        const [owner, repo] = source.project.split('/');
        const query = { owner: owner.toLowerCase(), repo: repo.toLowerCase(), issue: source.number };
        const { items: [issue] } = await collect(query);
        if (!issue?.title || !matchesGitHubIssue(issue, query)) {
          throw Error('Choose a public issue or issue comment. Pull requests are unsupported.');
        }
        let body = issue.text;
        if (source.comment) {
          const replyQuery = { ...query, comment: source.comment };
          const { items: [reply] } = await collect(replyQuery);
          if (!matchesGitHubIssue(reply, replyQuery)) throw Error('This comment does not belong to the linked issue.');
          body = reply.text;
        }
        return { source, title: issue.title, note: suggestNote(body), thought: publicThought(body), verdict: 'Unreviewed' };
      } catch (error) {
        return { source, error: error instanceof TypeError || error.name === 'TimeoutError'
          ? 'Could not reach GitHub. Open the source to check it or try again later.' : error.message };
      }
    }));
  } finally {
    run.close();
  }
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
