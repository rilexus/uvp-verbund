import { setTimeout as sleep } from "node:timers/promises";
import { UvpHttpError } from "./errors.js";
import { parseResponse } from "./parse.js";
import { buildQuery } from "./query.js";
import type { PageParams, Procedure, RequestOptions, SearchPage, SearchParams } from "./types.js";

const MAX_PAGE_SIZE = 100;

export interface UvpClientOptions {
  baseUrl?: string;
  /** Minimum time between requests, in milliseconds. Defaults to 1200. */
  minIntervalMs?: number;
  /** Retries after HTTP 429, HTTP 5xx, a network error, or a timeout. Defaults to 3. */
  maxRetries?: number;
  /** First retry delay, in milliseconds. Doubles with each retry. Defaults to 5000. */
  retryDelayMs?: number;
  /** Time limit for one attempt, in milliseconds. Defaults to 60000. */
  timeoutMs?: number;
  /** Replaces the global `fetch`, for example in tests. */
  fetch?: typeof fetch;
}

/**
 * Client for the UVP-Verbund portal's OpenSearch interface.
 *
 * The portal rejects bursts with HTTP 429, so each client sends one request at
 * a time. Share one instance across your app.
 */
export class UvpClient {
  readonly #options: Required<UvpClientOptions>;
  #queue: Promise<unknown> = Promise.resolve();
  #nextStart = 0;

  constructor(options: UvpClientOptions = {}) {
    this.#options = {
      baseUrl: "https://www.uvp-verbund.de",
      minIntervalMs: 1200,
      maxRetries: 3,
      retryDelayMs: 5000,
      timeoutMs: 60_000,
      fetch: globalThis.fetch,
      ...options,
    };
  }

  /** Fetches one page of procedures. */
  async search(params: SearchParams & PageParams = {}, options: RequestOptions = {}): Promise<SearchPage> {
    const { page = 1, pageSize = MAX_PAGE_SIZE } = params;
    if (!Number.isInteger(page) || page < 1) throw new RangeError("page must be a positive integer");
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
      throw new RangeError(`pageSize must be an integer from 1 to ${MAX_PAGE_SIZE}`);
    }
    const { total, items } = await this.#query(buildQuery(params), page, pageSize, options.signal);
    return { total, page, pageSize, hasMore: page * pageSize < total, items };
  }

  /**
   * Yields every matching procedure and fetches pages as needed.
   *
   * Records that move to a later page while you iterate are yielded once.
   */
  async *iterate(params: SearchParams = {}, options: RequestOptions = {}): AsyncGenerator<Procedure, void, undefined> {
    const seen = new Set<string>();
    for (let page = 1; ; page++) {
      const result = await this.search({ ...params, page, pageSize: MAX_PAGE_SIZE }, options);
      for (const item of result.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        yield item;
      }
      if (!result.hasMore) return;
    }
  }

  /** Fetches one procedure by ID, or returns `null` if the portal doesn't have it. */
  async get(id: string, options: RequestOptions = {}): Promise<Procedure | null> {
    if (!/^[\w-]+$/.test(id)) throw new RangeError(`Invalid procedure ID: ${id}`);
    const { items } = await this.#query(`t01_object.obj_id:${id}`, 1, 1, options.signal);
    return items[0] ?? null;
  }

  async #query(query: string, page: number, pageSize: number, signal: AbortSignal | undefined) {
    const url = new URL("/interface-opensearch/query", this.#options.baseUrl);
    url.search = new URLSearchParams({
      q: query,
      p: String(page),
      h: String(pageSize),
      ingrid: "1",
      detail: "1",
    }).toString();
    return parseResponse(await this.#enqueue(() => this.#fetchWithRetry(url, signal)));
  }

  /** Runs tasks one after another. A failed task doesn't block the next one. */
  #enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(task);
    this.#queue = result.catch(() => {});
    return result;
  }

  async #fetchWithRetry(url: URL, signal: AbortSignal | undefined): Promise<string> {
    const { maxRetries, minIntervalMs, retryDelayMs, timeoutMs, fetch } = this.#options;

    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted();
      await pause(this.#nextStart - Date.now(), signal);

      let failure: unknown;
      let delay = retryDelayMs * 2 ** attempt;
      try {
        const timeout = AbortSignal.timeout(timeoutMs);
        const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
        if (response.ok) return await response.text();
        await response.body?.cancel();
        failure = new UvpHttpError(response.status);
        if (response.status !== 429 && response.status < 500) throw failure;
        const retryAfter = Number(response.headers.get("retry-after"));
        if (retryAfter > 0) delay = Math.max(delay, retryAfter * 1000);
      } catch (error) {
        signal?.throwIfAborted();
        if (error instanceof UvpHttpError) throw error;
        failure = error;
      } finally {
        this.#nextStart = Date.now() + minIntervalMs;
      }

      if (attempt >= maxRetries) throw failure;
      await pause(delay, signal);
    }
  }
}

async function pause(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (ms > 0) await sleep(ms, undefined, signal ? { signal } : {});
}
