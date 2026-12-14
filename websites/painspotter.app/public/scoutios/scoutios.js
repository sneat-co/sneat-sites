const INVALID = "invalid Scoutios collection";
const LIMIT = "Scoutios collection limit exceeded";
const encoder = new TextEncoder();
const byteLength = (text) => encoder.encode(text).length;

export class Registry {
  #providers = new Map();

  register(source, provider) {
    if (typeof source !== "string" || !source || source.trim() !== source ||
        typeof provider?.collect !== "function" || this.#providers.has(source)) {
      throw new TypeError(INVALID);
    }
    this.#providers.set(source, Object.freeze({
      collect: provider.collect.bind(provider),
      sharePublic: provider.sharePublic === true,
    }));
  }

  provider(source) {
    return this.#providers.get(source);
  }
}

function limit(value, fallback) {
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

function encode(value) {
  try {
    const serialized = JSON.stringify(value);
    if (serialized !== undefined) return serialized;
  } catch {
    // Serialization failures may contain provider data.
  }
  throw new TypeError(INVALID);
}

function waitFor(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const aborted = () => reject(signal.reason);
    if (signal.aborted) {
      // Observe a later rejection if the operation already started.
      promise.catch(() => {});
      aborted();
      return;
    }
    signal.addEventListener("abort", aborted, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", aborted);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", aborted);
        reject(error);
      },
    );
  });
}

function linkAbort(signal, controller) {
  if (!signal) return () => {};
  const aborted = () => controller.abort(signal.reason);
  if (signal.aborted) {
    aborted();
  } else {
    signal.addEventListener("abort", aborted, { once: true });
  }
  return () => signal.removeEventListener("abort", aborted);
}

function normalize(source, result, limits) {
  if (!Array.isArray(result?.items)) throw new TypeError(INVALID);
  if (result.items.length > limits.maxItems) throw new RangeError(LIMIT);

  const metadata = result.metadata === undefined ? undefined : encode(result.metadata);
  let size = metadata === undefined ? 0 : byteLength(metadata);
  if (size > limits.maxBytes) throw new RangeError(LIMIT);

  const seen = new Set();
  const items = [];
  for (const raw of result.items) {
    if (!raw || typeof raw !== "object" || (raw.source !== undefined && raw.source !== source)) {
      throw new TypeError(INVALID);
    }
    const { id, parentId, title, text, url } = raw;
    const rootId = (raw.rootId === undefined || raw.rootId === "") && !parentId ? id : raw.rootId;
    if (typeof id !== "string" || !id || id.trim() !== id ||
        typeof rootId !== "string" || !rootId || rootId.trim() !== rootId ||
        [parentId, title, text, url].some((value) => value !== undefined && typeof value !== "string") ||
        (parentId ? parentId.trim() !== parentId || parentId === id || rootId === id : rootId !== id)) {
      throw new TypeError(INVALID);
    }
    const payload = raw.payload === undefined ? undefined : encode(raw.payload);
    size += byteLength(source) + byteLength(id) + byteLength(rootId) + byteLength(parentId ?? "") +
      byteLength(title ?? "") + byteLength(text ?? "") + byteLength(url ?? "") + byteLength(payload ?? "");
    if (size > limits.maxBytes) throw new RangeError(LIMIT);
    if (seen.has(id)) continue;
    seen.add(id);
    const item = { source, id, rootId };
    if (parentId) item.parentId = parentId;
    if (title !== undefined) item.title = title;
    if (text !== undefined) item.text = text;
    if (url !== undefined) item.url = url;
    if (payload !== undefined) item.payload = JSON.parse(payload);
    items.push(item);
  }
  return {
    result: metadata === undefined ? { items } : { items, metadata: JSON.parse(metadata) },
    size,
  };
}

export class Run {
  #registry;
  #limits;
  #controller = new AbortController();
  #unlink;
  #attempts = 0;
  #shared = new Map();
  #sharedBytes = 0;

  constructor(registry, options = {}) {
    this.#registry = registry;
    this.#limits = {
      maxRequests: limit(options.maxRequests, 128),
      maxItems: limit(options.maxItems, 512),
      maxBytes: limit(options.maxBytes, 4 * (1 << 20)),
      maxSharedBytes: limit(options.maxSharedBytes, 16 * (1 << 20)),
      timeoutMs: limit(options.timeoutMs, 30_000),
    };
    this.#unlink = linkAbort(options.signal, this.#controller);
    this.#controller.signal.addEventListener("abort", () => this.#shared.clear(), { once: true });
  }

  close() {
    this.#controller.abort();
    this.#unlink();
  }

  async collect(request, signal) {
    signal?.throwIfAborted();
    this.#controller.signal.throwIfAborted();
    const { source, access, query } = request;
    if (access !== "public" && access !== "restricted" && access !== "private") {
      throw new TypeError(INVALID);
    }
    const provider = this.#registry.provider(source);
    if (!provider) throw new TypeError("Scoutios source is not registered");

    const serialized = encode(query ?? null);
    const querySize = byteLength(serialized);
    if (querySize > this.#limits.maxBytes) throw new RangeError(LIMIT);
    const share = access === "public" && provider.sharePublic;
    const key = share ? JSON.stringify([source, serialized]) : undefined;
    let attempt = this.#shared.get(key);
    if (!attempt) {
      if (this.#attempts >= this.#limits.maxRequests) throw new RangeError(LIMIT);
      this.#attempts++;
      attempt = this.#fetch(source, access, provider, serialized, share ? undefined : signal).then(({ result, size }) => {
        if (share) {
          size += byteLength(source) + querySize;
          if (size > this.#limits.maxSharedBytes - this.#sharedBytes) {
            this.#shared.delete(key);
          } else {
            this.#sharedBytes += size;
          }
        }
        return result;
      }).catch((error) => {
        if (share) this.#shared.delete(key);
        throw error;
      });
      if (share) this.#shared.set(key, attempt);
    }
    const result = await waitFor(attempt, signal);
    signal?.throwIfAborted();
    this.#controller.signal.throwIfAborted();
    return JSON.parse(encode(result));
  }

  async #fetch(source, access, provider, serialized, signal) {
    const controller = new AbortController();
    const unlinkRun = linkAbort(this.#controller.signal, controller);
    const unlinkCaller = linkAbort(signal, controller);
    const timer = setTimeout(() => {
      controller.abort(new DOMException("Scoutios provider timed out", "TimeoutError"));
    }, this.#limits.timeoutMs);
    try {
      const result = await waitFor(Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        const collectRelated = (query) => this.collect({ source, access, query }, controller.signal);
        return provider.collect(JSON.parse(serialized), controller.signal, collectRelated);
      }), controller.signal);
      controller.signal.throwIfAborted();
      return normalize(source, result, this.#limits);
    } finally {
      clearTimeout(timer);
      unlinkCaller();
      unlinkRun();
    }
  }

  async consume(request, recognize, dispatch, signal) {
    const result = await this.collect(request, signal);
    const controller = new AbortController();
    const unlinkRun = linkAbort(this.#controller.signal, controller);
    const unlinkCaller = linkAbort(signal, controller);
    try {
      controller.signal.throwIfAborted();
      const recognized = await recognize(result, controller.signal);
      controller.signal.throwIfAborted();
      await dispatch(recognized, controller.signal);
    } finally {
      unlinkCaller();
      unlinkRun();
    }
  }
}
