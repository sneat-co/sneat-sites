const endpoint = 'https://scoutios.internal/v1/collect';

export function scoutiosCollector(binding) {
  async function collect(input, signal) {
    if (!binding) throw Error('Scoutios collector unavailable');
    const response = await binding.fetch(new Request(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'manual',
      body: JSON.stringify(input),
      signal,
    }));
    if (!response.ok) throw Error('Scoutios collection failed (' + response.status + ')');
    return response.json();
  }
  return {
    sample({ repo, since, comment }, signal) {
      return collect({ op: comment ? 'github-comments' : 'github-issues', repo, since },
        AbortSignal.any([signal, AbortSignal.timeout(15000)]));
    },
    embed(items) {
      return collect({ op: 'embed', items });
    },
  };
}
