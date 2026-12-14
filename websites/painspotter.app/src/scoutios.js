const endpoint = 'https://scoutios.internal/v1/collect';

export class CollectorDeferred extends Error {
  constructor(retryAt) {
    super('Scoutios collector busy');
    this.retryAt = retryAt;
  }
}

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
    if (response.status === 503 && (await response.json().catch(() => null))?.error === 'provider_busy') {
      const after = response.headers.get('Retry-After');
      const now = Date.now();
      const retryAt = /^\d+$/.test(after) ? now + Number(after) * 1000 : NaN;
      throw new CollectorDeferred(retryAt >= now && retryAt <= 8.64e15 ? retryAt : now + 1000);
    }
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
