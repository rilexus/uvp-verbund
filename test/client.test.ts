import { expect, test, vi } from "vitest";
import { UvpClient, UvpHttpError } from "../src/index.js";
import { page } from "./fixture.js";

const fast = { minIntervalMs: 0, retryDelayMs: 1 };

function fakeFetch(...responses: (() => Response | Promise<Response>)[]) {
  return vi.fn<typeof fetch>(async () => {
    const next = responses.shift();
    if (!next) throw new Error("Unexpected request");
    return next();
  });
}
const ok = (body: string) => () => new Response(body);
const status = (code: number) => () => new Response("", { status: code });

test("sends the documented parameters", async () => {
  const fetch = fakeFetch(ok(page(21, ["a"])));
  const result = await new UvpClient({ ...fast, fetch }).search({ states: ["st"], page: 2, pageSize: 10 });
  const url = fetch.mock.calls[0]![0] as URL;
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: "datatype:default partner:st ranking:date", p: "2", h: "10", ingrid: "1", detail: "1",
  });
  expect(result).toMatchObject({ total: 21, page: 2, hasMore: true });
});

test("iterates over all pages and skips duplicates", async () => {
  const fetch = fakeFetch(ok(page(150, ["a", "b"])), ok(page(150, ["b", "c"])));
  const ids: string[] = [];
  for await (const item of new UvpClient({ ...fast, fetch }).iterate()) ids.push(item.id);
  expect(ids).toEqual(["a", "b", "c"]);
});

test("retries after 429, 5xx, and network errors", async () => {
  const fetch = fakeFetch(status(429), status(503), () => Promise.reject(new TypeError("offline")), ok(page(0, [])));
  await expect(new UvpClient({ ...fast, fetch }).search()).resolves.toMatchObject({ total: 0 });
  expect(fetch).toHaveBeenCalledTimes(4);
});

test("gives up after maxRetries and never retries other client errors", async () => {
  const limited = fakeFetch(status(429), status(429));
  await expect(new UvpClient({ ...fast, maxRetries: 1, fetch: limited }).search()).rejects.toMatchObject({ status: 429 });
  const missing = fakeFetch(status(404));
  await expect(new UvpClient({ ...fast, fetch: missing }).search()).rejects.toBeInstanceOf(UvpHttpError);
  expect(missing).toHaveBeenCalledTimes(1);
});

test("runs concurrent calls one at a time with the minimum interval", async () => {
  const starts: number[] = [];
  let active = 0;
  const fetch = vi.fn(async () => {
    expect(++active).toBe(1);
    starts.push(Date.now());
    await new Promise((resolve) => setTimeout(resolve, 5));
    active--;
    return new Response(page(0, []));
  });
  const client = new UvpClient({ minIntervalMs: 40, fetch });
  await Promise.all([client.search(), client.search(), client.search()]);
  expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(39);
  expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(39);
});

test("stops on abort without blocking later calls", async () => {
  const fetch = fakeFetch(status(429), ok(page(0, [])));
  const client = new UvpClient({ ...fast, retryDelayMs: 60_000, fetch });
  const controller = new AbortController();
  const pending = client.search({}, { signal: controller.signal });
  setTimeout(() => controller.abort(), 10);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  await expect(client.search()).resolves.toMatchObject({ total: 0 });
});

test("get returns null for an unknown ID and rejects query syntax", async () => {
  const client = new UvpClient({ ...fast, fetch: fakeFetch(ok(page(0, []))) });
  await expect(client.get("unknown")).resolves.toBeNull();
  await expect(client.get("a OR b")).rejects.toThrow(RangeError);
});

test("rejects page sizes that the server would silently cap", async () => {
  await expect(new UvpClient(fast).search({ pageSize: 101 })).rejects.toThrow(RangeError);
});
