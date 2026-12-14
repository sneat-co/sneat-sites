import { githubIssueIdentity } from '../scoutios/github.js';

export function matchesGitHubIssue(item, query) {
  if (!item) return false;
  const { id, rootId, parentId } = githubIssueIdentity(query);
  return item.id === id
    && (item.rootId === undefined ? item.id : item.rootId) === rootId
    && item.parentId === parentId
    && (item.url === undefined || (typeof item.url === 'string' && item.url.toLowerCase() === id));
}
