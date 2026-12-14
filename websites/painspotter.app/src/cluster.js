import { maxCandidates } from './harvest.js';

export const maxGroups = 12;
const maxGroupSize = 10;
const minSimilarity = 0.78;

// Labels are selected from a closed vocabulary. A shared label is required
// for an understandable heading but cannot form a group by itself.
const topics = new Map([
  ['Account switching', /\bswitch(?:ing|es|ed)? (?:between )?(?:github )?accounts?\b/i],
  ['Local AI models', /\b(local (?:AI|models?|LLMs?)|ollama|lm studio)\b/i],
  ['Remote agents', /\b(?:cloud|remote) agents?\b/i],
  ['Agent sessions', /\bagents?\b/i],
  ['Chat and code assistants', /\b(copilot|chat|assistant|LLMs?|AI models?)\b/i],
  ['Code suggestions', /\b(autocomplete|completions?|code suggestions?|intellisense)\b/i],
  ['Extensions', /\b(extensions?|plugins?)\b/i],
  ['Remote workspaces', /\b(remote (?:workspaces?|hosts?|sessions?|connections?)|ssh|wsl|dev ?containers?)\b/i],
  ['Container builds', /\b(docker build|compose build|dockerfile|buildx)\b/i],
  ['Containers and services', /\b(containers?|docker)\b/i],
  ['Service restarts', /\b(?:restart(?:ing|ed)? (?:the |a )?services?|services? restarts?)\b/i],
  ['Document images', /\bimages?\b.*\b(documents?|markdown)\b|\b(documents?|markdown)\b.*\bimages?\b/i],
  ['Authentication', /\b(sign[ -]?in|log[ -]?in|logged in|auth|oauth|authenticat(?:e[sd]?|ing|ion)|authori[sz](?:e[sd]?|ing|ation))\b/i],
  ['Pull requests', /\b([Pp]ull [Rr]equests?|PRs?)\b/],
  ['Repository operations', /\b(repos?|repositor(?:y|ies)|git|branch(?:es)?|commits?|clon(?:e[sd]?|ing))\b/i],
  ['Releases and updates', /\b(releases?|update[sd]?|upgrad\w+|install\w*)\b/i],
  ['Terminal and commands', /\b(terminal|CLI|shell|commands?|powershell)\b/i],
  ['Search results', /\b(search(?:es|ing|ed)?|find in files|filter(?:ing|s|ed)?)\b/i],
  ['Debugging', /\b(debug\w*|breakpoints?)\b/i],
  ['Editing and navigation', /\b(editor|tabs?|cursor|scroll\w*|keyboard|shortcuts?|focus)\b/i],
  ['Files and workspaces', /\b(files?|folders?|workspace\w*|director(?:y|ies))\b/i],
  ['Settings', /\b(settings?|config\w*|preferences?)\b/i],
  ['Network connections', /\b(network\w*|connect\w*|proxy|DNS|offline)\b/i],
  ['Crashes and freezes', /\b(crash\w*|freeze\w*|hangs?|unresponsive)\b/i],
  ['Speed and resource use', /\b(slow\w*|memory|CPU|latency|timeout\w*|performance)\b/i],
]);

function unit(vector) {
  if (!Array.isArray(vector) || vector.length !== 384 || !vector.every(Number.isFinite)) {
    throw Error('Invalid embedding');
  }
  const norm = Math.hypot(...vector);
  if (!norm || !Number.isFinite(norm)) throw Error('Invalid embedding norm');
  return vector.map(n => n / norm);
}

export const labels = new Set(topics.keys());

export async function cluster(samples, embedBatch) {
  return group(await embed(samples, embedBatch, maxCandidates));
}

export async function embed(samples, embedBatch, limit, defer) {
  if (samples.length > maxCandidates) throw Error('Sample exceeds budget');
  const reports = [];
  for (const { source, time, text } of samples) {
    // Words like “image”, “compose” and “service” are ambiguous outside
    // Docker Compose. Other projects need an explicit container reference.
    const docker = /^(?:docker|docker-compose|containers)\//i.test(source.project) && /\b(compose|services?|images?)\b/i.test(text);
    const matches = [...topics].filter(([label, pattern]) =>
      pattern.test(text) || (label === 'Containers and services' && docker)
    ).map(([label]) => label);
    if (!matches.length) continue;
    const ref = [source.project, source.number, source.comment].filter(Boolean).join('/');
    if (reports.length >= limit) break;
    reports.push({ text, matches, link: { ref, date: new Date(time).toISOString() } });
  }
  const vectors = [];
  for (let i = 0; i < reports.length; i += 20) {
    const items = reports.slice(i, i + 20).map(({ text, link }) => ({ ref: link.ref, text }));
    let result;
    try {
      result = await embedBatch(items);
    } catch (error) {
      if (!defer?.(error) || !vectors.length) throw error;
      break;
    }
    if (!Array.isArray(result?.data) || result.data.length !== items.length) throw Error('Incomplete embeddings');
    vectors.push(...result.data.map(unit));
  }

  // Excerpts never cross the boundary into the private candidate cache.
  return reports.slice(0, vectors.length).map(({ matches, link }, i) => ({ matches, link, vector: vectors[i] }));
}

export function group(reports) {
  if (reports.length > maxCandidates) throw Error('Too many candidates');
  const vectors = reports.map(item => item.vector);
  // Complete linkage. Every pair across a proposed merge must be similar.
  // This avoids combining unrelated issues through a chain of weak neighbours.
  const similarity = vectors.map(a => vectors.map(b => a.reduce((sum, n, k) => sum + n * b[k], 0)));
  const groups = reports.map((report, i) => ({ members: [i], matches: report.matches }));
  while (true) {
    let best;
    for (let i = 0; i < groups.length; i++) {
      const left = groups[i];
      for (let j = i + 1; j < groups.length; j++) {
        const right = groups[j];
        if (left.members.length + right.members.length > maxGroupSize) continue;
        const matches = left.matches.filter(label => right.matches.includes(label));
        if (!matches.length) continue;
        const score = Math.min(...left.members.flatMap(a => right.members.map(b => similarity[a][b])));
        if (score >= minSimilarity && (!best || score > best.score)) best = { i, j, score, matches };
      }
    }
    if (!best) break;
    const { i, j, matches } = best;
    groups[i] = { members: groups[i].members.concat(groups[j].members), matches };
    groups.splice(j, 1);
  }
  const ranked = groups.map(({ matches, members }) => ({
    label: matches[0],
    links: members.map(i => reports[i].link).sort((a, b) => b.date.localeCompare(a.date)),
  })).sort((a, b) => b.links.length - a.links.length || b.links[0].date.localeCompare(a.links[0].date));
  // Show repeated signals first. Fill the remaining space with recent,
  // distinct leads rather than many isolated copies of the same label.
  return ranked.filter((group, i) => group.links.length > 1
    || ranked.findIndex(other => other.label === group.label) === i).slice(0, maxGroups);
}
