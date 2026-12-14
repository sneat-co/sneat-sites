import { readFileSync } from 'node:fs';
import { hasScopedPolicy } from './check-policy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { counts, loadReports, parseSources, suggestNote, summary } from '../dist/github/evidence.js';

const root = 'https://github.com/cli/cli/issues/3292';
const reply = root + '#issuecomment-456';
const refs = parseSources('#sources=cli/cli/3292,cli/cli/3292/456', true);
const issue = { html_url: root, number: 3292, title: 'Switching accounts', body: 'I cannot switch profiles.' };
const comment = {
  html_url: reply, issue_url: 'https://api.github.com/repos/cli/cli/issues/3292',
  id: 456, body: 'My workaround is to use separate windows.',
};

test('Riposter fragments and pasted links refer to the same deduplicated sources', () => {
  assert.deepEqual(parseSources(root + '\r\n' + reply), refs);
  assert.equal(parseSources('#sources=CLI/CLI/3292,cli/cli/3292', true).length, 1);
  assert.equal(parseSources('#sources=' + Array.from({length: 10}, (_, i) => 'foo/.github/' + (i + 1)).join(','), true).length, 10);
  for (const bad of ['foo/bar/0', 'foo/bar/01', 'foo/bar/5/00', 'foo/bar/55?x', 'foo/../123', 'foo/%2e/123',
    'foo%2Fbar/23', 'foo/bar/42%2Cfoo/bar/9', 'foo/bar/1/2/3', Array(11).fill('foo/bar/2').join(',')]) {
    assert.throws(() => parseSources('#sources=' + bad, true));
  }
  for (const bad of [root + '?token=foo', reply + '#extra', 'https://notgithub.com/a/b/issues/1',
    'https://github.com/../repo/issues/1', 'https://github.com/owner/repo/pull/42', '', 'A'.repeat(2401)]) {
    assert.throws(() => parseSources(bad));
  }
});

test('explicit pain sentences outrank generic comments about a problem', () => {
  const obstacle = 'This is a daily pain point for anyone switching profiles.';
  const fix = 'The workaround is to open another terminal.';
  const other = 'The patch was closed for a problem with the label.';
  assert.equal(suggestNote([obstacle, other, fix].join(' ')), obstacle + '\n' + fix);
  assert.equal(suggestNote(other + ' The friction affects daily work.'), 'The friction affects daily work.');
  assert.equal(suggestNote('<!-- A problem with the form. -->\n> Can’t quote this.\n' + fix), fix);
});

test('loads public links without ambient credentials, reuses issue reads and distinguishes thread counts', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push({url, opts});
    return Response.json(url.endsWith('/456') ? comment : issue);
  });
  const mixed = parseSources('#sources=CLI/CLI/3292,cli/cli/3292/456', true);
  const result = await loadReports(mixed, new AbortController().signal);
  assert.deepEqual(calls.map(c => c.url), [comment.issue_url, 'https://api.github.com/repos/cli/cli/issues/comments/456']);
  for (const { opts } of calls) {
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.cache, 'no-store');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.referrerPolicy, 'no-referrer');
  }
  assert.equal(result[1].note, comment.body);
  assert.equal(counts(result), '2 sources across 1 distinct issue');
  result[0].verdict = 'Unrelated';
  result[1].verdict = 'Contradicts';
  result[1].note = 'Edited note';
  const text = summary('Our claim', result, 'Does this still happen?');
  assert.match(text, /Contradicts/);
  assert.match(text, /Edited note/);
  assert.ok(text.includes(reply));
  assert.doesNotMatch(text, /Unrelated|cannot switch/);
});

test('rejects private or unavailable sources, PRs and mismatched comments while retaining other evidence', async t => {
  const load = () => loadReports(refs, new AbortController().signal);
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ ...issue, pull_request: {} }));
  assert.ok((await load()).every(item => item.error));
  for (const invalid of [{ private: true }, { repository: { private: true } }, { visibility: 'internal' }]) {
    mock.mock.mockImplementation(async url => {
      assert.doesNotMatch(url, /comments/);
      return Response.json({ ...issue, ...invalid });
    });
    assert.ok((await load()).every(item => item.error));
  }
  for (const status of [404, 403, 429]) {
    mock.mock.mockImplementation(async () => new Response(null, {status}));
    assert.ok((await load()).every(item => item.error));
  }
  for (const key of ['issue_url', 'html_url', 'id']) {
    mock.mock.mockImplementation(async url => Response.json(url.endsWith('/456') ? { ...comment, [key]: 'other' } : issue));
    const result = await load();
    assert.equal(result[0].note, issue.body);
    assert.ok(result[1].error);
    assert.ok(!summary('', result, '').includes(reply));
  }
});

test('shares the parent collection across comment links and keeps valid results when a provider fails', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected outbound request'));
  const mixed = parseSources('#sources=CLI/CLI/3292,cli/cli/3292/456,cli/cli/3292/789', true);
  const calls = [];
  const provider = {
    sharePublic: true,
    async collect(query) {
      calls.push(query);
      if (query.comment === '789') throw Error('Could not read this source.');
      return query.comment
        ? { items: [{ id: reply, rootId: root, parentId: root, text: comment.body }] }
        : { items: [{ id: root, title: issue.title, text: issue.body }] };
    },
  };
  const reports = await loadReports(mixed, new AbortController().signal, provider);
  assert.deepEqual(calls, [
    { owner: 'cli', repo: 'cli', issue: '3292' },
    { owner: 'cli', repo: 'cli', issue: '3292', comment: '456' },
    { owner: 'cli', repo: 'cli', issue: '3292', comment: '789' },
  ]);
  assert.equal(reports[0].note, issue.body);
  assert.equal(reports[1].note, comment.body);
  assert.equal(reports[2].error, 'Could not read this source.');
  assert.equal(counts(reports), '2 sources across 1 distinct issue');
});

test('rejects provider previews with a mismatched item, URL, root, or parent', async () => {
  const other = 'https://github.com/other/tool/issues/99';
  const actualIssue = { id: root, title: issue.title, text: issue.body };
  const actualReply = { id: reply, rootId: root, parentId: root, text: comment.body };
  for (const badIssue of [{ ...actualIssue, id: other }, { ...actualIssue, url: other }]) {
    const provider = { async collect() { return { items: [badIssue] }; } };
    const reports = await loadReports(refs, new AbortController().signal, provider);
    assert.ok(reports.every(item => item.error));
  }
  for (const wrong of [{ id: other }, { rootId: other }, { parentId: other }, { url: other }]) {
    const provider = {
      sharePublic: true,
      async collect(query) {
        return { items: [query.comment ? { ...actualReply, ...wrong } : actualIssue] };
      },
    };
    const reports = await loadReports(refs, new AbortController().signal, provider);
    assert.equal(reports[0].note, issue.body);
    assert.ok(reports[1].error);
    assert.doesNotMatch(summary('', reports, ''), /separate windows/);
  }
});

test('template comments and code never become evidence or join two unrelated fragments', () => {
  const note = 'I cannot switch to my work account.';
  const boilerplate = '<!-- Our daily pain point\nis hidden. -->';
  assert.equal(suggestNote(boilerplate + note + '<!-- The workaround is incomplete'), note);
  assert.equal(suggestNote('<!-- A daily pain point. --!>\n' + note), note);
  assert.equal(suggestNote('short' + boilerplate + 'word'), '');
  assert.equal(suggestNote('```\nThis issue is a pain point.\n```' + note), note);
  assert.equal(suggestNote('~~~\nThis issue is a pain point.\n~~~' + note), note);
  assert.equal(suggestNote('    This issue is a pain point.\n' + note), note);
  assert.equal(suggestNote('<!-- Only an issue template with no actual report. -->'), '');
});

const quote = 'The trade-off is that batching reduces network overhead while increasing the wait for the first result.';

test('selects verbatim thoughts independently of the shorter evidence note without fetching again', async t => {
  const symptom = 'The editor cannot display results.';
  const workaround = 'My workaround is to use separate windows.';
  const body = [symptom, quote, workaround].join('\n');
  const next = 'Concurrent edits become harder to reconcile because each local decision assumes a different version of the same record.';
  const sends = t.mock.method(globalThis, 'fetch', async url => Response.json(
    url.endsWith('/456') ? { ...comment, body: next } : { ...issue, body },
  ));
  const [first, second] = await loadReports(refs, new AbortController().signal);
  assert.equal(first.note, symptom + '\n' + workaround);
  assert.equal(first.thought, quote);
  assert.equal(second.thought, next);
  assert.equal(Object.values(first).includes(body), false);
  assert.doesNotMatch(summary('', [first], ''), /trade-off/);
  assert.equal(sends.mock.callCount(), 2);
});

test('thought matching preserves fence boundaries and excludes hidden comments and truncated text', async t => {
  const fenced = (inner) => ['````text', inner, quote, '````'].join('\n');
  let body;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...issue, body }));
  async function thought(text) {
    body = text;
    const [report] = await loadReports(refs.slice(0, 1), new AbortController().signal);
    assert.equal(report.error, undefined);
    return report.thought;
  }
  for (const excluded of [
    fenced('```text'),
    fenced('````text'),
    ['~~~text', '~~~text', quote, '~~~'].join('\n'),
    ['<!--', quote, '-->'].join('\n'),
    ['<!--', quote, '--!>'].join('\n'),
    '<!-- template text\n' + quote,
    'Published label. <!-- ' + quote + ' -->',
    '    ' + quote,
    'The release shipped yesterday.',
    'The real paradox of public debugging is that the token is samplefixture.',
    ' '.repeat(5940) + quote,
  ]) {
    assert.equal(await thought(excluded), null, excluded.slice(-200));
  }
  assert.equal(await thought(fenced('<!--') + '\n' + quote), quote);
  assert.equal(await thought('<!--\n````\n-->\n' + quote), quote);
  assert.equal(await thought('<!--\n````\n--!>\n' + quote), quote);
});

test('excludes fenced samples in Markdown lists and resumes after the closing fence', async t => {
  let body;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...issue, body }));
  async function thought(text) {
    body = text;
    const [report] = await loadReports(refs.slice(0, 1), new AbortController().signal);
    assert.equal(report.error, undefined);
    return report.thought;
  }
  for (const [prefix, indent, marker] of [
    ['- ', '  ', '```'],
    ['1. ', '   ', '```'],
    ['  + ', '    ', '~~~'],
    ['  - 2) ', '       ', '````'],
    ['-\t', '    ', '```'],
  ]) {
    const fenced = [prefix + marker + 'text', indent + quote, indent + marker].join('\n');
    assert.equal(await thought(fenced), null, fenced);
    assert.equal(await thought(fenced + '\n' + quote), quote, fenced);
  }
  const nested = ['- ````text', '  ```text', '  ' + quote, '  ```', '  ````'].join('\n');
  assert.equal(await thought(nested), null);
  assert.equal(await thought('- ```text\n      ```\n  ' + quote), null);
});

test('scope GitHub and sign-in origins to their respective tools', () => {
  const rules = readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8');
  assert.ok(hasScopedPolicy(rules));
  for (const wrong of ['https://api.github.com.invalid', 'https://other.invalid/api.github.com',
    'https://api.github.com https://other.invalid', 'https://api.github.com@other.invalid']) {
    assert.equal(hasScopedPolicy(rules.replace('https://api.github.com', wrong)), false);
  }
  assert.equal(hasScopedPolicy(rules.replace('/github/*', '/*')), false);
  assert.equal(hasScopedPolicy(rules.replace('/daily/settings/*', '/daily/*')), false);
  assert.equal(hasScopedPolicy(rules.replace('https://auth.sneat.co', 'https://other.invalid')), false);
  assert.equal(hasScopedPolicy(rules.replace('! Content-Security-Policy', '')), false);
});
