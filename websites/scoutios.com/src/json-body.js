export async function objectBody(request, limit, failure) {
  if (Number(request.headers.get('Content-Length')) > limit) return failure(413, 'body_too_large');
  if (!request.body) return failure(400, 'invalid_request');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => {});
        return failure(413, 'body_too_large');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)) return text;
  } catch {
    await reader.cancel().catch(() => {});
  } finally {
    reader.releaseLock();
  }
  return failure(400, 'invalid_request');
}
