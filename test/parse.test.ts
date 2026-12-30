import { expect, test } from "vitest";
import { UvpParseError } from "../src/errors.js";
import { parseResponse } from "../src/parse.js";
import { page, RESPONSE } from "./fixture.js";

test("parses a negative screening", () => {
  const { total, items } = parseResponse(RESPONSE);
  expect(total).toBe(250);
  expect(items[0]).toEqual({
    id: "id-1",
    title: "Windpark A & B",
    description: "Die Beispiel GmbH & Co. KG beantragt 3 WEA",
    url: "https://uvp-verbund.de/trefferanzeige?docuuid=id-1",
    type: "negativeScreening",
    state: "by",
    stateName: "Bayern",
    modifiedAt: "2026-10-06T14:20:17.000+02:00",
    location: {
      label: "Freystadt, Bayern, 92342, Deutschland (village)",
      bbox: { west: 11.37, south: 49.12, east: 11.38, north: 49.13 },
    },
    authorities: [
      {
        name: "SG 45",
        organizations: ["Landratsamt Teststadt"],
        street: "Teststr. 1",
        postalCode: "01234",
        city: "Teststadt",
        email: "amt@example.org",
        phone: "+49 000 1",
        url: null,
      },
    ],
    uvpNumbers: [{ code: "UVPG-1.6.3", category: "UVPG-1", requirement: "siteSpecific" }],
    negativeScreeningDate: "2026-10-06",
    documents: [{ label: "Vorprüfung", url: "https://example.org/a.pdf?x=1&y=2", group: "uvpNegativeRelevantDocs" }],
    steps: [],
  });
});

test("parses steps and missing values of an approval", () => {
  const item = parseResponse(RESPONSE).items[1]!;
  expect(item).toMatchObject({
    type: "approval",
    description: "",
    location: { label: "Fläche 2", bbox: null },
    authorities: [],
    uvpNumbers: [],
    negativeScreeningDate: null,
  });
  expect(item.steps).toEqual([
    {
      kind: "decision",
      from: "2025-12-08",
      to: null,
      documents: [{ label: "Bescheid", url: "https://example.org/b.pdf", group: "approvalDocs" }],
    },
    { kind: "publicDisplay", from: "2025-06-13", to: null, documents: [] },
  ]);
});

test("handles empty results and rejects other documents", () => {
  expect(parseResponse(page(0, []))).toEqual({ total: 0, items: [] });
  expect(() => parseResponse("<html><body>Wartung</body></html>")).toThrow(UvpParseError);
});
