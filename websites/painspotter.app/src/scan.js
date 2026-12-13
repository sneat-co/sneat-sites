// One short-lived progress feed per active batch. Each observer pulls from its
// own bounded queue of stage transitions. No history, storage or idle polling.
export function scanFeed(mode, started) {
  const listeners = new Set();
  let current = { mode, started, stage: 'starting', completed: 0, total: 0 };
  function update(event) {
    current = { ...current, name: undefined, ...event };
    for (const listener of listeners) listener(current);
  }
  function subscribe() {
    if (listeners.size >= 16) return Response.json({ error: 'observers' }, { status: 429 });
    const queue = [current];
    let wake;
    const listen = event => {
      queue.push(event);
      wake?.();
    };
    listeners.add(listen);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async pull(controller) {
        if (!queue.length) await new Promise(resolve => { wake = resolve; });
        if (!listeners.has(listen)) return;
        const event = queue.shift();
        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
        if (event.stage === 'complete') {
          listeners.delete(listen);
          controller.close();
        }
      },
      cancel() {
        listeners.delete(listen);
        wake?.();
      },
    });
    return new Response(stream, { headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    } });
  }
  return { update, subscribe };
}
