export type Access = "public" | "restricted" | "private";

export interface Request<Query = unknown> {
  source: string;
  access: Access;
  query?: Query;
}

export interface ProviderItem<Payload = unknown> {
  source?: string;
  id: string;
  rootId?: string;
  parentId?: string;
  title?: string;
  text?: string;
  url?: string;
  payload?: Payload;
}

export interface Item<Payload = unknown> extends ProviderItem<Payload> {
  source: string;
  rootId: string;
}

export interface ProviderResult<Payload = unknown, Metadata = unknown> {
  items: readonly ProviderItem<Payload>[];
  metadata?: Metadata;
}

export interface Result<Payload = unknown, Metadata = unknown> {
  items: Item<Payload>[];
  metadata?: Metadata;
}

/** Collect a dependency from the same source, run and access scope. Dependencies must be acyclic. */
export type CollectRelated = (query: unknown) => Promise<Result>;

export interface Provider<Query = unknown, Payload = unknown, Metadata = unknown> {
  sharePublic?: boolean;
  collect(
    query: Query, signal: AbortSignal, collectRelated?: CollectRelated,
  ): ProviderResult<Payload, Metadata> | Promise<ProviderResult<Payload, Metadata>>;
}

export class Registry {
  register<Query, Payload = unknown, Metadata = unknown>(
    source: string, provider: Provider<Query, Payload, Metadata>,
  ): void;
}

export interface Limits {
  signal?: AbortSignal;
  maxRequests?: number;
  maxItems?: number;
  maxBytes?: number;
  maxSharedBytes?: number;
  timeoutMs?: number;
}

export class Run {
  constructor(registry: Registry, options?: Limits);
  close(): void;
  collect<Payload = unknown, Metadata = unknown>(
    request: Request, signal?: AbortSignal,
  ): Promise<Result<Payload, Metadata>>;
  consume<Signal, Payload = unknown, Metadata = unknown>(
    request: Request,
    recognize: (result: Result<Payload, Metadata>, signal: AbortSignal) => Signal | Promise<Signal>,
    dispatch: (recognized: Signal, signal: AbortSignal) => void | Promise<void>,
    signal?: AbortSignal,
  ): Promise<void>;
}
