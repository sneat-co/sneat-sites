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
    // During a staggered deployment the old collector serves this exact
    // response for unknown operations. Only that response means legacy-active.
    if (input.op === 'availability' && response.status === 400
      && (await response.json().catch(() => null))?.error === 'invalid_operation') return { ok: true, active: true };
    if (!response.ok) throw Error('Scoutios collection failed (' + response.status + ')');
    return response.json();
  }
  return {
    async availability() {
      const status = await collect({ op: 'availability' }, AbortSignal.timeout(10000));
      if (status?.ok !== true || typeof status.active !== 'boolean') throw Error('Invalid Scoutios availability');
      return status.active;
    },
    sample({ repo, since, comment }, signal) {
      return collect({ op: comment ? 'github-comments' : 'github-issues', repo, since },
        AbortSignal.any([signal, AbortSignal.timeout(15000)]));
    },
    embed(items) {
      return collect({ op: 'embed', items });
    },
  };
}
