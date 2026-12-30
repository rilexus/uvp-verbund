import { expect, test } from "vitest";
import { UvpClient, WIND_UVP_NUMBERS } from "../src/index.js";

// Runs against the real portal. One shared client keeps the tests under its rate limit.
const client = new UvpClient();
const timeout = 60_000;

test("filters by UVPG number, state, and date", { timeout }, async () => {
  const { total, items } = await client.search({
    states: ["nw", "ni"], uvpNumbers: WIND_UVP_NUMBERS, modifiedFrom: "2026-10-01", modifiedTo: "2026-12-15",
  });
  expect(total).toBeGreaterThan(0);
  for (const item of items) {
    expect(["nw", "ni"]).toContain(item.state);
    expect(item.uvpNumbers.some(({ code }) => /^UVPG-1\.6\.[123]$/.test(code))).toBe(true);
    expect(item.modifiedAt >= "2026-10-01" && item.modifiedAt < "2026-12-16").toBe(true);
    expect(item.type).not.toBeNull();
    expect(item.authorities.length).toBeGreaterThan(0);
  }
});

test("iterates over a full result set without gaps", { timeout }, async () => {
  const params = { states: ["be"], modifiedTo: "2026-11-30" } as const;
  const { total } = await client.search({ ...params, pageSize: 1 });
  let count = 0;
  for await (const _ of client.iterate(params)) count++;
  expect(total).toBeGreaterThan(100);
  expect(count).toBe(total);
});

test("gets one procedure by ID, in either case", { timeout }, async () => {
  for (const id of ["901736a8-7455-41c4-92cd-2bd9eecc050a", "EE83D261-B8AE-4902-A3DE-8A0FA050E5A5"]) {
    expect((await client.get(id))?.id).toBe(id);
  }
  expect(await client.get("00000000-0000-0000-0000-000000000000")).toBeNull();
});

test("treats operators in text as plain words", { timeout }, async () => {
  const plain = await client.search({ text: "Windenergieanlage Repowering", pageSize: 1 });
  const withOr = await client.search({ text: "Windenergieanlage OR Repowering", pageSize: 1 });
  const messy = await client.search({ text: "Windenergieanlage: (Repowering)", pageSize: 1 });
  const hyphen = await client.search({ text: "Enercon E-175", pageSize: 1 });
  expect(plain.total).toBeGreaterThan(0);
  expect(withOr.total).toBeLessThanOrEqual(plain.total);
  expect(messy.total).toBe(plain.total);
  expect(hyphen.total).toBeGreaterThan(0);
});
