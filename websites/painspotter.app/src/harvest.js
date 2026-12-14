import { Run } from '../public/scoutios/scoutios.js';

export const week = 7 * 86400000;
export const maxCandidates = 60;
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

// Providers supply public entries in named batches. PainSpotter selects recent
// human reports and shares its recognition budget across those batches.
export async function harvest(registry, batches, now, { failed, update } = {}) {
  if (!Number.isFinite(now) || !batches.length || batches.some(({ request }) => request.access !== 'public')) {
    throw Error('Invalid public sample');
  }
  const run = new Run(registry);
  const pools = [];
  let completed = 0;
  try {
    for (const { name, request } of batches) {
      update?.({ stage: 'collecting', name, completed, total: batches.length });
      try {
        const { items } = await run.collect(request);
        const candidates = [];
        for (const { source, id, rootId, title, text, url, payload } of items) {
          const { reference, time, human } = payload ?? {};
          if (human !== true || !Number.isFinite(time) || time <= now - week || time > now) continue;
          const selected = excerpt(text, title);
          if (selected) candidates.push({ source, id, rootId, url, reference, time, text: selected });
        }
        pools.push(candidates.sort((a, b) => b.time - a.time));
      } catch (error) {
        if (!failed) throw error;
        failed(name, error);
      }
      completed++;
      update?.({ stage: 'checked', completed, total: batches.length });
    }
  } finally {
    run.close();
  }
  const picked = [];
  const seen = new Set();
  while (picked.length < maxCandidates && pools.some(pool => pool.length)) {
    for (const pool of pools) {
      while (pool.length && picked.length < maxCandidates) {
        const item = pool.shift();
        const thread = JSON.stringify([item.source, item.rootId]);
        if (seen.has(thread)) continue;
        seen.add(thread);
        picked.push(item);
        break;
      }
    }
  }
  return picked;
}
