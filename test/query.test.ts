import { expect, test } from "vitest";
import { buildQuery } from "../src/query.js";

test("defaults to procedures, newest first", () => {
  expect(buildQuery({})).toBe("datatype:default ranking:date");
});

test("combines filters and parenthesizes alternatives", () => {
  expect(
    buildQuery({
      text: "Repowering",
      states: ["by", "nw"],
      types: ["approval"],
      uvpNumbers: ["1.6.3", "LUVPG RP-1.2"],
      modifiedFrom: "2026-10-01",
      modifiedTo: "2026-12-31",
      sort: "relevance",
    }),
  ).toBe(
    'datatype:default Repowering (partner:by OR partner:nw) t01_object.obj_class:10 ' +
      '(uvp_number:"UVPG-1.6.3" OR uvp_number:"LUVPG RP-1.2") ' +
      "t01_object.mod_time:[20261001000000000 TO 20261231235959999] ranking:score",
  );
});

test("neutralizes operators in text but keeps phrases and hyphenated words", () => {
  expect(buildQuery({ text: '"Windpark Nord" OR (partner:by) -E-175 "open' })).toBe(
    'datatype:default "Windpark Nord" or partner by E-175 open ranking:date',
  );
});

test("rejects invalid filters", () => {
  expect(() => buildQuery({ modifiedFrom: "2026-02-30" })).toThrow(RangeError);
  expect(() => buildQuery({ modifiedFrom: "2026-02-02", modifiedTo: "2026-02-01" })).toThrow(RangeError);
  expect(() => buildQuery({ uvpNumbers: ['1.6" OR "x'] })).toThrow(RangeError);
  expect(() => buildQuery({ states: ["xx" as "by"] })).toThrow(RangeError);
});
