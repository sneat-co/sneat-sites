import { parseSources } from '../public/github/evidence.js';

export const week = 7 * 86400000;
export const maxIssues = 60;
const perPage = 50;
const github = 'https://api.github.com/repos/';
const symptom = /\b(pain points?|struggl(?:e[sd]?|ing)|frustrat(?:ion|ing|ed)|painful|can['’]t|cannot|doesn['’]t|unable|unexpected|missing|broken|problem|fail(?:ed|s|ure)?|stuck|slow|crash(?:es|ed)?|error|difficult|blocked|freezes?|incorrect|wrong|not working|not work|not responding|not loading|not showing|does not|won['’]t|timeout|hangs?|unresponsive)\b/i;
const workaround = /\b(work[ -]?arounds?|manually|had to|have to|only way|temporary fix)\b/i;
const sensitive = /\b(tokens?|secrets?|passwords?|passwd|authorization|bearer|private key|github_pat|trace|api[ _-]?key|credential|stack trace|traceback|exception|cookies?)\b|--[a-z]|\b(error|warn|debug|info):|[a-z]{24}|[^a-z\s.,:'’?!()\-]/i;

const boilerplate = /\b(opened this issue using|sorry|clear and concise|see (the )?(error|logs?)|error (below|above)|feature or problem|describe (the|your)|steps to reproduce|expected (result|behaviou?r)|what (went wrong|happened)|error message(s)?\s*:?$|if applicable|please (add|provide|include)|fill (in|out)|should (not )?(be|have|show|display))\b/i;

// Keep a short symptom or workaround sentence. Never forward a full issue, quoted
// text, fenced code, inline commands, template instructions, URLs or log lines.
function prose(body) {
  if (typeof body !== 'string') return [];
  return body.slice(0, 6000)
    .split(/<!--[\s\S]*?(?:-->|$)|```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)/)
    .flatMap(segment => segment.split(/\r?\n/))
    .map(line => line.replace(/\x60[^\x60]*\x60/g, ' ').replace(/\*{2}/g, '').replace(/^\s*\[(?:bug|feature request|regression)\]\s*/i, ''))
    .filter(line => !/^(?: {4}|\t|\s*[#>])/.test(line) && !/[`<>@=\/\\]/.test(line))
    .flatMap(line => line.split(/(?<=[.!?])\s+/))
    .map(line => line.trim().replace(/\s+/g, ' '))
    .filter(line => line.length >= 20 && line.length <= 240 && /[a-z]{3}/.test(line)
      && !sensitive.test(line) && !boilerplate.test(line) && !/[:?]$/.test(line));
}

export function excerpt(body, title) {
  const [context] = prose(title);
  if (context && (symptom.test(context) || workaround.test(context))) return context;
  const sentences = prose(body);
  const match = sentences.find(line => symptom.test(line)) || sentences.find(line => workaround.test(line));
  if (!match) return '';
  return context ? context + '. ' + match : match;
}

function candidate(row, repo, comment, now) {
  if (row?.user?.type !== 'User' || !row.user.login || /\[bot\]$/i.test(row.user.login)
      || row.pull_request || row.private || row.repository?.private || typeof row.html_url !== 'string'
      || typeof row.created_at !== 'string' || !row.created_at.endsWith('Z')) return;
  const time = Date.parse(row.created_at);
  if (!Number.isFinite(time) || time <= now - week || time > now) return;
  let source;
  try {
    [source] = parseSources(row.html_url);
  } catch {
    return;
  }
  if (row.html_url !== source.url || source.project.toLowerCase() !== repo.toLowerCase()) return;
  if (comment ? !source.comment || source.comment !== String(row.id) || row.issue_url !== github + source.issue
              : source.comment || source.number !== String(row.number)) return;
  const text = excerpt(row.body, comment ? undefined : row.title);
  if (text) return { source, time, text };
}

async function sample(repo, comment, now, request) {
  const params = new URLSearchParams({
    sort: 'created', direction: 'desc', per_page: String(perPage), since: new Date(now - week).toISOString(),
  });
  if (!comment) params.set('state', 'all');
  const endpoint = github + repo + '/issues' + (comment ? '/comments' : '');
  const response = await request(endpoint + '?' + params, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PainSpotter-Public-Research' },
    redirect: 'manual', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('Public GitHub sample unavailable (' + response.status + ')');
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length > perPage) throw Error('Unexpected public GitHub sample');
  return rows.map(row => candidate(row, repo, comment, now)).filter(Boolean);
}

// Read fixed-size samples, sharing the budget between projects. GitHub's since
// filter uses update time. The actual issue/comment creation time governs recency.
export async function harvest(repositories, now, request = fetch, failed, update) {
  if (!Number.isFinite(now) || !repositories.length || repositories.length > 4) throw Error('Invalid sample');
  const pools = [];
  let completed = 0;
  for (const repo of repositories) {
    update?.({ stage: 'repository', name: repo, completed, total: repositories.length });
    if (parseSources('#sources=' + repo + '/1', true)[0].project !== repo) throw Error('Invalid repository');
    try {
      const issues = await sample(repo, false, now, request);
      const comments = await sample(repo, true, now, request);
      pools.push(issues.concat(comments).sort((a, b) => b.time - a.time));
    } catch (error) {
      if (!failed) throw error;
      failed.push(repo);
    }
    completed++;
    update?.({ stage: 'checked', completed, total: repositories.length });
  }
  const picked = new Map();
  while (picked.size < maxIssues && pools.some(pool => pool.length)) {
    for (const pool of pools) {
      while (pool.length && picked.size < maxIssues) {
        const item = pool.shift();
        const key = item.source.issue.toLowerCase();
        if (picked.has(key)) continue;
        picked.set(key, item);
        break;
      }
    }
  }
  return [...picked.values()];
}
