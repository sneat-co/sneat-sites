import assert from 'node:assert/strict';
import test from 'node:test';
import { configuredSourceCount } from '../src/admin-source-count.js';

const emptyPlan = { repositories: [], organizations: [] };
const emptyWatches = { watches: [] };
const emptyDaily = { searches: [] };
const repo = (name, paused = false) => ({ name, paused });

function summary() {
  let value;
  const count = configuredSourceCount(next => { value = next; });
  return { ...count, value: () => value };
}

test('counts distinct explicit sources across products and includes paused entries', () => {
  const result = summary();
  result.update('sources', 'ready', { repositories: [repo('Team/First', true)], organizations: [repo('Team')] });
  assert.equal(result.value(), 'Loading…');
  result.update('daily', 'ready', { searches: [{ active: true }, { active: false }] });
  assert.equal(result.value(), 'Loading…');
  result.update('watches', 'ready', { watches: [
    { repo: 'team/FIRST', active: true }, { repo: 'Team/Another', active: false },
    { repo: 'TEAM/another', active: true },
    { repo: '', phrase: 'private filter' }, { repo: '', phrase: 'another filter' },
  ] });
  assert.equal(result.value(), 5);
});

test('only forbidden owner-only access is excluded from a complete count', () => {
  const result = summary();
  result.update('sources', 'ready', emptyPlan);
  result.update('watches', 'failed', 403);
  assert.equal(result.value(), 'Loading…');
  result.update('daily', 'failed', 403);
  assert.equal(result.value(), 0);
  for (const status of [401, 404, 503, undefined]) {
    result.update('daily', 'failed', status);
    assert.equal(result.value(), 'Unavailable');
  }
  result.update('daily', 'ready', emptyDaily);
  assert.equal(result.value(), 0);
  result.update('sources', 'failed', 403);
  assert.equal(result.value(), 'Unavailable');
});

test('refresh and edits replace the count only when all lists are known', () => {
  const result = summary();
  result.update('sources', 'ready', emptyPlan);
  result.update('watches', 'ready', emptyWatches);
  result.update('daily', 'ready', emptyDaily);
  assert.equal(result.value(), 0);
  result.update('watches', 'loading');
  assert.equal(result.value(), 'Loading…');
  result.update('watches', 'ready', { watches: [{ repo: 'Person/Repo' }] });
  assert.equal(result.value(), 1);
  result.update('sources', 'ready', { ...emptyPlan, repositories: [repo('person/REPO', true)] });
  assert.equal(result.value(), 1);
  result.update('watches', 'ready', emptyWatches);
  assert.equal(result.value(), 1);
  result.update('sources', 'ready', emptyPlan);
  assert.equal(result.value(), 0);
  result.reset();
  assert.equal(result.value(), '—');
  result.update('sources', 'ready', emptyPlan);
  assert.equal(result.value(), 'Loading…');
});

test('counts persisted repository names accepted by Riposter', () => {
  const result = summary();
  result.update('sources', 'ready', emptyPlan);
  result.update('daily', 'ready', emptyDaily);
  result.update('watches', 'ready', { watches: [
    { repo: 'legacy-/repo', active: true },
    { repo: 'Legacy-/Repo', active: false },
  ] });
  assert.equal(result.value(), 1);
  result.update('watches', 'ready', { watches: [{ repo: 'legacy-/repo', active: false }] });
  assert.equal(result.value(), 1);
  result.update('watches', 'ready', emptyWatches);
  assert.equal(result.value(), 0);
});
