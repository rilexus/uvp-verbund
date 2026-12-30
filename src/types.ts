/** German state codes, as the portal's `partner` field spells them. */
export const STATES = {
  bw: "Baden-Württemberg",
  by: "Bayern",
  be: "Berlin",
  bb: "Brandenburg",
  hb: "Bremen",
  hh: "Hamburg",
  he: "Hessen",
  mv: "Mecklenburg-Vorpommern",
  ni: "Niedersachsen",
  nw: "Nordrhein-Westfalen",
  rp: "Rheinland-Pfalz",
  sl: "Saarland",
  sn: "Sachsen",
  st: "Sachsen-Anhalt",
  sh: "Schleswig-Holstein",
  th: "Thüringen",
} as const;

export type StateCode = keyof typeof STATES;

/** Maps each procedure type to the numeric class that the portal uses. */
export const PROCEDURE_TYPES = {
  /** Zulassungsverfahren */
  approval: "10",
  /** Ausländische Vorhaben */
  foreign: "11",
  /** Negative Vorprüfungen: the authority decided that no assessment is needed. */
  negativeScreening: "12",
  /** Raumordnungsverfahren */
  spatialPlanning: "13",
  /** Linienbestimmungsverfahren */
  routeDetermination: "14",
} as const;

export type ProcedureType = keyof typeof PROCEDURE_TYPES;

/** UVPG annex 1 numbers for wind farms: 20 or more, 6 to 19, and 3 to 5 turbines. */
export const WIND_UVP_NUMBERS = ["1.6.1", "1.6.2", "1.6.3"] as const;

export interface SearchParams {
  /**
   * Words that must all match. Wrap a phrase in double quotes to match it
   * exactly. Query operators are neutralized; use `rawQuery` for those.
   */
  text?: string;
  /** Matches any of these states. */
  states?: readonly StateCode[];
  /** Matches any of these procedure types. */
  types?: readonly ProcedureType[];
  /** Matches any of these UVPG annex 1 numbers, such as `"1.6.3"`. */
  uvpNumbers?: readonly string[];
  /** First day of last modification, as `YYYY-MM-DD` in German local time. */
  modifiedFrom?: string;
  /** Last day of last modification (inclusive), as `YYYY-MM-DD` in German local time. */
  modifiedTo?: string;
  /** Defaults to `"modified"`, newest first. */
  sort?: "modified" | "relevance";
  /** InGrid query syntax, appended unchanged. */
  rawQuery?: string;
}

export interface PageParams {
  /** 1-based page number. Defaults to 1. */
  page?: number;
  /** 1 to 100. The server caps pages at 100. Defaults to 100. */
  pageSize?: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface SearchPage {
  /** Total matches. The server reports 0 when `page` is past the last page. */
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  items: Procedure[];
}

export interface Procedure {
  id: string;
  title: string;
  /** Free text. The applicant, when it's named at all, appears only here or in the title. */
  description: string;
  /** Portal page for the procedure. */
  url: string;
  /** `null` if the portal adds a type that this client doesn't know. */
  type: ProcedureType | null;
  /** State code, such as `"by"`. */
  state: string;
  stateName: string;
  /** ISO 8601 timestamp with offset. */
  modifiedAt: string;
  location: Location | null;
  /** Contacts at the authority that runs the procedure. This isn't the applicant. */
  authorities: Authority[];
  uvpNumbers: UvpNumber[];
  /** Date of the decision that no assessment is needed, as `YYYY-MM-DD`. */
  negativeScreeningDate: string | null;
  /** Documents attached to a negative screening. */
  documents: ProcedureDocument[];
  steps: ProcedureStep[];
}

export interface Location {
  /** Free-form place name. Its format varies by state. */
  label: string;
  /** WGS 84 bounding box, or `null` if the authority entered no coordinates. */
  bbox: { west: number; south: number; east: number; north: number } | null;
}

export interface Authority {
  /** Name of the office or contact person. */
  name: string;
  /** Parent organizations, in the order that the portal lists them. */
  organizations: string[];
  street: string | null;
  postalCode: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  url: string | null;
}

export interface UvpNumber {
  /** Such as `"UVPG-1.6.3"`. */
  code: string;
  /** Such as `"UVPG-1"`. */
  category: string;
  /**
   * `mandatory` (X), `general` screening (A), or `siteSpecific` screening (S).
   * `null` if the portal gives no known value.
   */
  requirement: "mandatory" | "general" | "siteSpecific" | null;
}

export interface ProcedureDocument {
  label: string;
  url: string;
  /** Portal group, such as `"applicationDocs"` or `"approvalDocs"`. */
  group: string;
}

export interface ProcedureStep {
  /** Public display, public hearing, or decision. `null` for an unknown phase. */
  kind: "publicDisplay" | "hearing" | "decision" | null;
  /** `YYYY-MM-DD` in German local time. */
  from: string | null;
  /** `YYYY-MM-DD` in German local time. `null` for decisions and open-ended periods. */
  to: string | null;
  documents: ProcedureDocument[];
}
