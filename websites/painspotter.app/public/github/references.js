const ref = /^([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9._-]{1,100})\/([1-9]\d{0,14})(?:\/([1-9]\d{0,14}))?$/i;
const link = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)(?:#issuecomment-(\d+))?$/i;
const badInput = 'Use one to ten public GitHub issue or comment links, one per line. Check for extra parameters or unsupported links.';

export function parseSources(value, fragment = false) {
  if (value.length > 2400 || (fragment && !value.startsWith('#sources='))) throw Error(badInput);
  const items = fragment ? value.slice(9).split(',') : value.trim().split(/\r?\n/);
  if (items.length > 10) throw Error(badInput);
  const unique = new Map();
  for (const item of items) {
    let source = item;
    if (!fragment) {
      const match = link.exec(item.trim());
      if (!match) throw Error(badInput);
      source = match[1] + '/' + match[2] + (match[3] ? '/' + match[3] : '');
    }
    const parts = ref.exec(source);
    if (!parts || ['.', '..'].includes(parts[2])) throw Error(badInput);
    const [, owner, repo, number, comment] = parts;
    const project = owner + '/' + repo;
    const issue = project + '/issues/' + number;
    const url = 'https://github.com/' + issue + (comment ? '#issuecomment-' + comment : '');
    unique.set(url.toLowerCase(), { url, issue, project, number, comment });
  }
  return [...unique.values()];
}
