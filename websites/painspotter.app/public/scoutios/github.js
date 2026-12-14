const ownerPattern = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i;
const repoPattern = /^(?!\.{1,2}$)[a-z0-9._-]{1,100}$/i;
const numberPattern = /^[1-9][0-9]{0,18}$/;

function numeric(value) {
  if (typeof value === "number" && Number.isSafeInteger(value)) value = String(value);
  return typeof value === "string" && numberPattern.test(value) ? value : undefined;
}

function identity(query) {
  const { owner, repo } = query ?? {};
  const issue = numeric(query?.issue);
  const comment = numeric(query?.comment);
  if (typeof owner !== "string" || !ownerPattern.test(owner) ||
      typeof repo !== "string" || !repoPattern.test(repo) ||
      !issue || (query.comment !== undefined && !comment)) {
    throw new TypeError("Invalid GitHub issue or comment reference");
  }
  const repoPath = owner.toLowerCase() + "/" + repo.toLowerCase();
  const issuePath = repoPath + "/issues/" + issue;
  const rootId = "https://github.com/" + issuePath;
  const ids = comment ? { id: rootId + "#issuecomment-" + comment, rootId, parentId: rootId } : { id: rootId, rootId };
  return { ids, issue, comment, issuePath, repoPath };
}

export function githubIssueIdentity(query) {
  return identity(query).ids;
}

function same(value, expected) {
  return typeof value === "string" && value.toLowerCase() === expected;
}

function publicFields(value) {
  return (value.private === undefined || value.private === false) &&
    (value.visibility === undefined || value.visibility === "public");
}

export function isPublicGitHubResponse(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && publicFields(value) &&
    (value.repository === undefined || (value.repository &&
      typeof value.repository === "object" && !Array.isArray(value.repository) && publicFields(value.repository))));
}

/**
 * The reader must make anonymous, redirect-free reads from api.github.com.
 * The provider verifies the parent issue before reading a comment. A Run
 * supplies collectRelated so parent validation reuses the parent collection.
 */
export function githubIssuePreview(read) {
  async function collect(query, signal, collectRelated) {
    const { ids, issue, comment, issuePath, repoPath } = identity(query);
    const parentAPI = "https://api.github.com/repos/" + issuePath;
    if (comment) {
      const { comment: _comment, ...parentQuery } = query;
      const parent = collectRelated ? await collectRelated(parentQuery) : await collect(parentQuery, signal);
      if (!parent.items.some((item) => item.id === ids.rootId && item.rootId === ids.rootId && item.title)) {
        return { items: [] };
      }
    }
    signal.throwIfAborted();
    const path = comment ? "/repos/" + repoPath + "/issues/comments/" + comment : "/repos/" + issuePath;
    const data = await read(path, signal);
    if (!isPublicGitHubResponse(data) || data.pull_request || !same(data.html_url, ids.id)) {
      return { items: [] };
    }
    if (comment ? numeric(data.id) !== comment || !same(data.issue_url, parentAPI)
      : numeric(data.number) !== issue || typeof data.title !== "string" || !data.title.trim() ||
        (data.url !== undefined && !same(data.url, parentAPI))) {
      return { items: [] };
    }
    const item = { ...ids, url: data.html_url };
    if (!comment) item.title = data.title;
    if (typeof data.body === "string") item.text = data.body;
    if (typeof data.user?.login === "string") item.payload = { author: data.user.login };
    return { items: [item] };
  }

  return {
    sharePublic: true,
    collect,
  };
}
