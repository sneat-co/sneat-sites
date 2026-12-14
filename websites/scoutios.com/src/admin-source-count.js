import { organization, repository } from '../../painspotter.app/public/daily/settings/plan.js';

function githubId(kind, name) {
  if (typeof name !== 'string' || !name) throw new Error('Invalid configured source');
  return `github:${kind}:${name.toLowerCase()}`;
}

const githubRepo = input => githubId('repo', repository(input));
const githubOrg = input => githubId('org', organization(input));

function githubWatchSource({ repo, phrase }) {
  // Riposter validates stored repository names before returning its watch list.
  if (repo) return githubId('repo', repo);
  if (typeof phrase === 'string' && phrase.trim()) return 'github:public-search';
  throw new Error('Invalid configured watch');
}
const providers = new Map([
  ['sources', { sourceIds: data => [
    ...data.repositories.map(({ name }) => githubRepo(name)),
    ...data.organizations.map(({ name }) => githubOrg(name)),
  ] }],
  ['watches', { ownerOnly: true, sourceIds: data => data.watches.map(githubWatchSource) }],
  ['daily', { ownerOnly: true, sourceIds: data => {
    if (!Array.isArray(data.searches)) throw new Error('Invalid configured searches');
    return data.searches.length ? ['hacker-news:feed'] : [];
  } }],
]);

export function configuredSourceCount(render) {
  const states = new Map();
  return {
    update(name, state, value) {
      const provider = providers.get(name);
      if (!provider) return;
      if (state === 'ready') states.set(name, provider.sourceIds(value));
      else if (state === 'failed') states.set(name, provider.ownerOnly && value === 403 ? [] : 'unavailable');
      else states.set(name, 'loading');

      const lists = [...states.values()];
      if (lists.includes('unavailable')) render('Unavailable');
      else if (lists.length !== providers.size || lists.includes('loading')) render('Loading…');
      else render(new Set(lists.flat()).size);
    },
    reset() {
      states.clear();
      render('—');
    },
  };
}
