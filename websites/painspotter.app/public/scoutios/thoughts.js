const maxInput = 6000;
const minSentence = 28;
const maxSentence = 320;
const minimumScore = 65;

const insightSignals = [
  ["главный навык", 28], ["могут сделать что угодно", 22],
  ["most important skill", 24], ["designed around", 12], ["paradox", 12], ["scarcest", 12],
  ["instead of", 10], ["rather than", 10], ["turns out", 10], ["trade-off", 10], ["tradeoff", 10],
  ["the real ", 10], ["is not about", 10], ["prerequisite", 10], ["entropy", 10], ["curiosity", 10],
  ["compounding", 8], ["constraint", 8], ["discipline", 8], ["simplicity", 8], ["assumption", 8],
  ["simplification", 10], ["human", 7], ["because", 10], ["at the cost of", 12], ["only when", 10],
  ["even when", 10], ["which means", 10], ["while increasing", 10], ["while reducing", 10],
];

const mechanism = /\b(?:trade[ -]?offs?|paradox(?:es)?|instead of|rather than|because|turns out|although|at the cost of|only when|even when|which means|while (?:increasing|reducing)|the real|is not about|designed around|most important skill)\b|главный навык|могут сделать что угодно/iu;
const promotional = /\b(?:10x|top 10|you won['’]t believe|game changer|secret trick|replace all engineers|link in bio|unpopular opinion|like and subscribe|follow (?:me|for more)|smash that|sign up|(?:free )?trial|book a demo|buy now|discount|coupon|promo code|check out|click here|affiliate|sponsored|join (?:my|our)|our product|we(?:'ve|’ve)? (?:just )?launched|limited[ -]time)\b/iu;
const boilerplate = /\b(?:steps to reproduce|expected (?:behavior|behaviour|result)|actual (?:behavior|behaviour|result)|see (?:the|attached) (?:error|logs?|screenshot)|fill (?:in|out)|if applicable|please (?:add|provide|include)|describe (?:the|your)|opened this issue using|what (?:went wrong|happened))\b/iu;
const generic = /^(?:please\b|always\b|never\b|remember\b|make sure\b|try to\b|you (?:should|must|need to|have to)\b|the best way to\b)/iu;
const cliche = /\b(?:work hard and|believe in yourself|be yourself|never give up|practice makes perfect|anything is possible|look on the bright side|think outside the box|time is money)\b/iu;
const privateWords = /\b(?:passwords?|passphrases?|passwd|bearer|private[ -]key|api[ _-]?key|access[ _-]?token|refresh[ _-]?token|tokens?|credentials?|secrets?|github_pat|personal (?:email|number|address)|phone number|social security|date of birth|credit card|(?:my|his|her) name is|(?:i|he|she) live[sd]? at|(?:my|his|her) home address)\b/iu;
const privatePattern = /@|(?:\b[0-9]{1,3}\.){3}[0-9]{1,3}\b|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|(?:\+\d{1,3}[ -]?)?\(?\d{3}\)?[ -.]\d{3}[ -.]\d{4}\b|\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+){0,3}\s+(?:street|avenue|road|lane|drive|court|boulevard)\b|\b[0-9a-z]{24,}\b|\b(?:\d[ -]?){12,18}\d\b/iu;
const likelyPersonalName = /(?<!\p{L})\p{Lu}\p{Ll}{1,30}[ \t]+\p{Lu}\p{Ll}{1,30}(?!\p{L})/u;
const markupOrLog = /[`<>{}\[\]=\/\\]|\b(?:https?:|www\.|debug:|info:|warn(?:ing)?:|error:|trace:|traceback|stack trace|exception|stdout|stderr)|(?:^|\s)--[a-z]/iu;
const bareDomain = /\b(?:[a-z0-9](?:[a-z0-9-]{0,62})\.)+(?:com|org|net|io|app|dev|co|edu|gov)\b/iu;
const listOrQuote = /^(?: {4}|\t|\s*(?:[#>$]|[-+*]\s|\d+[.)]\s))/u;
const fenceStart = /^\s*(`{3,}|~{3,})/u;

function score(sentence, codePoints) {
  const lower = sentence.toLowerCase();
  let total = 54;
  if (codePoints >= 45 && codePoints <= 200) total += 8;
  if (/[—:,]/u.test(sentence)) total += 4;
  for (const [phrase, bonus] of insightSignals) {
    if (lower.includes(phrase)) total += bonus;
  }
  return total;
}

/**
 * Select a short verbatim sentence from an already-vetted public excerpt.
 * Returns null when there is no suitable sentence.
 */
export function findThought(text) {
  if (typeof text !== "string" || !text) return null;
  let best = null;
  let bestScore = minimumScore - 1;
  let fence = "";
  const lines = text.slice(0, maxInput).split(/\r?\n/u);
  for (const [index, line] of lines.entries()) {
    const marker = fenceStart.exec(line)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = "";
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (listOrQuote.test(line) || markupOrLog.test(line) || bareDomain.test(line) || privateWords.test(line) || privatePattern.test(line)) continue;
    const completeLine = text.length <= maxInput || index < lines.length - 1 || /[.!?]\s*$/u.test(line);
    const sentences = line.split(/(?<=[.!?])\s+/u);
    if (!completeLine) sentences.pop();
    for (const raw of sentences) {
      const sentence = raw.trim();
      const codePoints = Array.from(sentence).length;
      if (codePoints < minSentence || codePoints > maxSentence || /[?:!]$/u.test(sentence) ||
          generic.test(sentence) || cliche.test(sentence) || promotional.test(sentence) || boilerplate.test(sentence) ||
          likelyPersonalName.test(sentence) || !mechanism.test(sentence) ||
          (sentence.match(/\p{L}+/gu)?.length ?? 0) < 7) continue;
      const candidateScore = score(sentence, codePoints);
      if (candidateScore > bestScore) {
        best = sentence;
        bestScore = candidateScore;
      }
    }
  }
  return best;
}
