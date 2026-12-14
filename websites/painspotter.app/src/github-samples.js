import { matchesGitHubIssue } from '../public/github/identity.js';
import { parseSources } from '../public/github/references.js';
import { githubIssueIdentity, isPublicGitHubResponse } from '../public/scoutios/github.js';
import { Registry } from '../public/scoutios/scoutios.js';
import { harvest, week } from './harvest.js';

const perPage = 50;
const github = 'https://api.github.com/repos/';

function validateRepository(repo) {
  if (parseSources('#sources=' + repo + '/1', true)[0].project !== repo) throw Error('Invalid repository');
}

function normalize(row, repo, comment) {
  if (!isPublicGitHubResponse(row) || row.pull_request
      || typeof row.html_url !== 'string' || typeof row.created_at !== 'string' || !row.created_at.endsWith('Z')) return;
  const time = Date.parse(row.created_at);
  if (!Number.isFinite(time)) return;
  let source;
  try {
    [source] = parseSources(row.html_url);
  } catch {
    return;
  }
  if (row.html_url !== source.url || source.project.toLowerCase() !== repo.toLowerCase()) return;
  if (comment ? !source.comment || source.comment !== String(row.id) || row.issue_url !== github + source.issue
              : source.comment || source.number !== String(row.number)) return;
  const [owner, name] = source.project.split('/');
  const identity = githubIssueIdentity({ owner, repo: name, issue: source.number, comment: source.comment });
  const { type, login } = row.user ?? {};
  const human = type === 'User' && typeof login === 'string' && Boolean(login) && !/\[bot\]$/i.test(login);
  const { comment: commentId, ...reference } = source;
  if (commentId) reference.comment = commentId;
  return {
    ...identity,
    url: source.url,
    title: !comment && typeof row.title === 'string' ? row.title.slice(0, 6000) : '',
    text: typeof row.body === 'string' ? row.body.slice(0, 6000) : '',
    payload: { reference, time, human },
  };
}

// The Worker samples fixed anonymous endpoints. A repository's two pages are a
// single collection so a partial read of that repository never reaches recognition.
export function githubSamples(send = fetch) {
  async function sample(repo, comment, since, signal) {
    const params = new URLSearchParams({ sort: 'created', direction: 'desc', per_page: String(perPage), since });
    if (!comment) params.set('state', 'all');
    const endpoint = github + repo + '/issues' + (comment ? '/comments' : '');
    const response = await send(endpoint + '?' + params, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PainSpotter-Public-Research' },
      redirect: 'manual', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    });
    if (!response.ok) throw Error('Public GitHub sample unavailable (' + response.status + ')');
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length > perPage) throw Error('Unexpected public GitHub sample');
    return rows.map(row => normalize(row, repo, comment)).filter(Boolean);
  }

  return {
    sharePublic: true,
    async collect({ repo, since }, signal) {
      validateRepository(repo);
      const issues = await sample(repo, false, since, signal);
      const comments = await sample(repo, true, since, signal);
      return { items: issues.concat(comments) };
    },
  };
}

function publicationReference(item, repo) {
  const claimed = item?.payload?.reference;
  if (typeof claimed?.url !== 'string') return;
  let reference;
  try {
    [reference] = parseSources(claimed.url);
  } catch {
    return;
  }
  if (reference.project !== repo || reference.project !== claimed.project || reference.url !== claimed.url
      || reference.issue !== claimed.issue || reference.number !== claimed.number || reference.comment !== claimed.comment) return;
  const [owner, name] = reference.project.split('/');
  if (matchesGitHubIssue(item, { owner, repo: name, issue: reference.number, comment: reference.comment })) return reference;
}

// Compose the public GitHub daily report's configured repositories and progress
// with the source-independent recognition pass.
export async function harvestGitHub(repositories, now, { provider = githubSamples(), failed, update } = {}) {
  if (!Number.isFinite(now) || !repositories.length || repositories.length > 4) throw Error('Invalid sample');
  const registry = new Registry();
  registry.register('github', {
    sharePublic: provider.sharePublic,
    async collect(query, signal, collectRelated) {
      const result = await provider.collect(query, signal, collectRelated);
      if (!Array.isArray(result?.items) || result.items.length > perPage * 2) throw Error('Unexpected public GitHub sample');
      const items = [];
      // Reject mismatched references before deduplication can hide a valid item.
      for (const item of result.items) {
        const reference = publicationReference(item, query.repo);
        if (reference) items.push({ ...item, payload: { ...item.payload, reference } });
      }
      return { ...result, items };
    },
  });
  const since = new Date(now - week).toISOString();
  const batches = repositories.map(repo => {
    validateRepository(repo);
    return { name: repo, request: { source: 'github', access: 'public', query: { repo, since } } };
  });
  const candidates = await harvest(registry, batches, now, {
    failed,
    update: update && (event => update(event.stage === 'collecting' ? { ...event, stage: 'repository' } : event)),
  });
  return candidates.map(({ reference, time, text }) => ({ source: reference, time, text }));
}
