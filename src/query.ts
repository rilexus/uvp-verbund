import { PROCEDURE_TYPES, STATES, type SearchParams } from "./types.js";

/** Builds an InGrid query string from typed search parameters. */
export function buildQuery(params: SearchParams): string {
  // datatype:default limits results to procedures. Without it, the portal also
  // returns land-use plans and address records, which have a different shape.
  const parts = ["datatype:default"];

  if (params.text) parts.push(sanitizeText(params.text));

  parts.push(
    anyOf("partner", params.states, (state) => {
      if (!Object.hasOwn(STATES, state)) throw new RangeError(`Unknown state code: ${state}`);
      return state;
    }),
    anyOf("t01_object.obj_class", params.types, (type) => {
      if (!Object.hasOwn(PROCEDURE_TYPES, type)) throw new RangeError(`Unknown procedure type: ${type}`);
      return PROCEDURE_TYPES[type];
    }),
    anyOf("uvp_number", params.uvpNumbers, (number) => {
      // State laws have codes with spaces and umlauts, such as "LUVPG RP-1.2".
      if (!/^[\p{L}\d][\p{L}\d .-]*$/u.test(number)) throw new RangeError(`Invalid UVPG number: ${number}`);
      return `"${/^\d/.test(number) ? `UVPG-${number}` : number}"`;
    }),
    modifiedRange(params.modifiedFrom, params.modifiedTo),
  );

  if (params.rawQuery) parts.push(params.rawQuery.trim());
  parts.push(params.sort === "relevance" ? "ranking:score" : "ranking:date");

  return parts.filter(Boolean).join(" ");
}

function anyOf<T extends string>(field: string, values: readonly T[] | undefined, format: (value: T) => string): string {
  if (!values?.length) return "";
  const terms = values.map((value) => `${field}:${format(value)}`);
  // An OR without parentheses makes the server match every record.
  return terms.length === 1 ? terms[0]! : `(${terms.join(" OR ")})`;
}

function modifiedRange(from: string | undefined, to: string | undefined): string {
  if (from === undefined && to === undefined) return "";
  const start = from === undefined ? "19000101" : compactDate(from);
  const end = to === undefined ? "29991231" : compactDate(to);
  if (start > end) throw new RangeError("modifiedFrom must not be after modifiedTo");
  return `t01_object.mod_time:[${start}000000000 TO ${end}235959999]`;
}

function compactDate(value: string): string {
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  if (!valid) throw new RangeError(`Expected a YYYY-MM-DD date, got: ${value}`);
  return value.replaceAll("-", "");
}

function sanitizeText(text: string): string {
  const tokens = text.match(/"[^"]*"|[^\s"]+/g) ?? [];
  return tokens
    .map((token) => {
      if (token.startsWith('"') && token.endsWith('"') && token.length > 1) {
        return token.slice(1, -1).trim() ? token : "";
      }
      const word = token.replace(/[():[\]{}^~\\]/g, " ").replace(/(^|\s)[-+!]+/g, " ").trim();
      return /^(AND|OR|NOT)$/.test(word) ? word.toLowerCase() : word;
    })
    .filter(Boolean)
    .join(" ");
}
