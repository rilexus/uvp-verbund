import { XMLParser } from "fast-xml-parser";
import { UvpParseError } from "./errors.js";
import {
  PROCEDURE_TYPES,
  type Authority,
  type Location,
  type Procedure,
  type ProcedureDocument,
  type ProcedureStep,
  type ProcedureType,
  type UvpNumber,
} from "./types.js";

/** A parsed XML element: text for leaves, an object for everything else. */
type Node = { [key: string]: unknown };

const REPEATED = new Set(["item", "address", "parent", "uvpg", "docs", "doc", "step"]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  isArray: (name) => REPEATED.has(name),
  // The default expansion limits are too low for a page of 100 records. Only
  // the predefined XML entities occur, so expansion can't grow the document.
  processEntities: { enabled: true, maxTotalExpansions: Infinity, maxExpandedLength: Infinity },
});

const TYPE_BY_CLASS = new Map(
  Object.entries(PROCEDURE_TYPES).map(([name, code]) => [code as string, name as ProcedureType]),
);

const REQUIREMENTS: Record<string, UvpNumber["requirement"]> = {
  X: "mandatory",
  A: "general",
  S: "siteSpecific",
};

const STEP_KINDS: Record<string, ProcedureStep["kind"]> = {
  phase1: "publicDisplay",
  phase2: "hearing",
  phase3: "decision",
};

export function parseResponse(xml: string): { total: number; items: Procedure[] } {
  let document: Node;
  try {
    document = parser.parse(xml) as Node;
  } catch (cause) {
    throw new UvpParseError("The portal returned malformed XML", { cause });
  }
  const channel = node(node(document["rss"])["channel"]);
  const total = Number.parseInt(text(channel["totalResults"]), 10);
  if (Number.isNaN(total)) throw new UvpParseError("The portal returned an unexpected document");
  return { total, items: list(channel["item"]).map(parseItem) };
}

function parseItem(item: Node): Procedure {
  const id = text(item["docuuid"]);
  if (!id) throw new UvpParseError("A search result has no ID");
  const metadata = node(node(node(node(item["details"])["html"])["body"])["idfMdMetadata"]);

  return {
    id,
    title: text(item["title"]),
    description: text(item["description"]),
    url: text(item["link"]),
    type: TYPE_BY_CLASS.get(text(item["udk-class"])) ?? null,
    state: text(item["partner"]),
    stateName: text(item["partner-name"]),
    modifiedAt: text(item["last-modified"]),
    location: parseLocation(text(metadata["spatialValue"])),
    authorities: list(node(metadata["addresses"])["address"]).map(parseAuthority),
    uvpNumbers: list(node(metadata["uvpgs"])["uvpg"]).map((uvpg) => ({
      code: text(uvpg),
      category: text(uvpg["@category"]),
      requirement: REQUIREMENTS[text(uvpg["@type"])] ?? null,
    })),
    negativeScreeningDate: germanDate(text(node(metadata["datePeriod"])["from"])),
    documents: parseDocuments(metadata["docs"]),
    steps: list(node(metadata["steps"])["step"]).map(parseStep),
  };
}

function parseLocation(value: string): Location | null {
  if (!value) return null;
  const match = /^(.*):\s*([^:]*)$/s.exec(value);
  const numbers = match?.[2]!.split(",").map((part) => part.trim()) ?? [];
  if (!match || numbers.length !== 4) return { label: value, bbox: null };
  const [west, south, east, north] = numbers.map((part) => (part === "" ? NaN : Number(part))) as [
    number, number, number, number,
  ];
  const complete = [west, south, east, north].every(Number.isFinite);
  return { label: match[1]!.trim(), bbox: complete ? { west, south, east, north } : null };
}

function parseAuthority(address: Node): Authority {
  const optional = (key: string) => text(address[key]) || null;
  return {
    name: text(address["name"]),
    organizations: list(address["parent"]).map((parent) => text(parent["name"])).filter(Boolean),
    street: optional("street"),
    postalCode: optional("postalcode"),
    city: optional("city"),
    email: optional("mail"),
    phone: optional("phone"),
    url: optional("url"),
  };
}

function parseStep(step: Node): ProcedureStep {
  // Decisions carry <date>; the other phases carry <datePeriod>.
  const period = node(step["datePeriod"] ?? step["date"]);
  return {
    kind: STEP_KINDS[text(step["@type"])] ?? null,
    from: germanDate(text(period["from"])),
    to: germanDate(text(period["to"])),
    documents: parseDocuments(step["docs"]),
  };
}

function parseDocuments(groups: unknown): ProcedureDocument[] {
  return list(groups).flatMap((group) =>
    list(group["doc"]).map((doc) => ({
      label: text(doc["label"]),
      url: text(doc["link"]),
      group: text(group["@type"]),
    })),
  );
}

const berlinDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The portal stores days as UTC instants of German midnight, such as `2026-10-05T22:00Z`. */
function germanDate(value: string): string | null {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  const parts = Object.fromEntries(berlinDate.formatToParts(time).map((part) => [part.type, part.value]));
  return `${parts["year"]}-${parts["month"]}-${parts["day"]}`;
}

function node(value: unknown): Node {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Node) : {};
}

function list(value: unknown): Node[] {
  // A repeated element without children or attributes parses to an empty string.
  return Array.isArray(value) ? value.map(node) : [];
}

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const content = node(value)["#text"];
  return typeof content === "string" ? content.trim() : "";
}
