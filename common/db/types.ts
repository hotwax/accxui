/**
 * Shared Type Definitions for the AccxUI Local Database Framework.
 */

/** A stored row: the projected fields, plus when they were synced. */
export interface DbRow {
  [field: string]: unknown;
  syncedAt: number;
}

/**
 * A stored row's primary key. A scalar for a single-field key; an array, in the entity's declared
 * field order, for a Dexie compound key (`[a+b]`).
 */
export type DbKey = string | number | Array<string | number>;

export type FieldKind = "text" | "count" | "date" | "structured";

/**
 * What one stored field holds: a scalar `FieldKind`, a nested object whose own fields are declared
 * the same way, or a list of either — written as a one-element array, `[{ idValue: "text" }]` or
 * `["text"]`. A nested declaration is a whitelist like the top level: undeclared keys are dropped
 * and every leaf is coerced by its kind. `structured` stays the escape hatch for data stored as-is.
 */
export type FieldSpec = FieldKind | NestedFields | readonly [FieldKind | NestedFields];

/** The fields of a nested object, or of the entity itself. */
export interface NestedFields {
  [field: string]: FieldSpec;
}

export interface QueryOptions {
  /** The primary partition. Combined with `equals`: every equality holds on the result. */
  scope?: { field: string; value: unknown };
  /** Further equalities. Resolved through a compound index when one is declared, else in memory. */
  equals?: Record<string, unknown>;
  /** Restrict to rows on or after this timestamp millis. */
  since?: number;
  /** Restrict to rows on or before this timestamp millis. */
  until?: number;
  /** Date field the result is ordered by (newest first by default) and since/until bound. */
  dateField?: string;
  /** In-memory predicate applied to the matched set. */
  filter?: (row: DbRow) => boolean;
  /** Maximum number of records to return. */
  limit?: number;
  /** Sort order. Default: 'desc' (newest first) when `dateField` is given, otherwise storage order. */
  order?: "asc" | "desc";
}

export interface SyncContext {
  token: string;
  now: number;
  /** OMS instance being synced. Databases are per-OMS, and the worker cannot read it from cookies. */
  omsInstance: string;
  /**
   * Set by the sync harness on a pass: aborted when the screen that activated the pass leaves or
   * re-scopes. `workerGet` / `workerPost` (and the paged walks built on them) then send nothing more:
   * a request already sent finishes, the next one never settles, and the harness ends the pass as
   * aborted, so the domain's own `catch` never sees it. A domain needs nothing else.
   */
  signal?: AbortSignal;
  /** Harness-internal: `workerGet` / `workerPost` call it when they stop a request of an aborted pass. */
  passStopped?: () => void;
  [key: string]: unknown;
}

export interface SyncDomain {
  name: string;
  /** Primary IndexedDB table for this domain. */
  table?: string;
  /** Status-card text. Required from Phase B. */
  label: string;
  /**
   * A: cadenced, polled while a view that needs it is open.
   * B: reference/config — once per login, then only on mutation.
   * C: write-through only — never ticked, but still listed and still refetchable.
   */
  syncClass: "A" | "B" | "C";
  /** Poll cadence for class A. Omit for B and C. `ActiveDomain.intervalMs` overrides it. */
  intervalMs?: number;
  /**
   * Whether a pass stops when the screen that activated it leaves or re-scopes. Default `true`: the
   * request already sent finishes, the pass ends at its next request, and nothing is recorded. Set
   * `false` for a domain whose pass must run to its end after the screen leaves, such as one with a
   * timer of its own that would otherwise fire on the stopped read and record a failure.
   */
  stopOnLeave?: boolean;
  sync: (ctx: SyncContext, args?: unknown, options?: { force?: boolean }) => Promise<number | void>;
  /**
   * Refetch one record after a mutation.
   *
   * Context FIRST, like `sync` — a harness holds one context and hands it to whichever domain is
   * due, and it cannot tell a factory-built domain from a hand-written one. When the two orders
   * disagree the mismatch is silent: the domain reads its key fields off the context (all
   * `undefined`) and issues the request with the primary key where the token belongs, while the
   * mutation that triggered it has already succeeded.
   */
  refetchOne?: (
    ctx: SyncContext,
    pk: Record<string, unknown>,
    args?: unknown,
  ) => Promise<number | void>;
}


export type DbSchemaDefinition = Record<string, string>;
