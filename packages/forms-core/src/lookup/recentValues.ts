import { sameKey, type OptionKey } from "../choice/options";
import { filtersKey } from "../choice/source";
import type { LookupOption } from "./types";

/** Where recent values are kept: the browser's `localStorage`, or anything with its two methods. */
export interface RecentStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * A record chosen recently, as a lookup keeps it: its key, the text the
 * suggestions draw, and the filters it was chosen under. The record's
 * `data` is never kept, since it may hold personal data the list never
 * draws.
 */
export interface RecentValue<K extends OptionKey = OptionKey> {
  readonly value: K;
  readonly label: string;
  readonly description?: string | undefined;
  readonly columns?: Readonly<Record<string, string>> | undefined;
  /** The filters it was chosen under, as `filtersKey` writes them. */
  readonly filters: string;
}

/** How many recent values a lookup keeps unless told otherwise. */
export const DEFAULT_RECENT_COUNT = 5;

/** The storage key a lookup's recent values are kept under: `gridkit-forms-lookup:<recentKey>`. */
export function recentStorageKey(recentKey: string): string {
  return `gridkit-forms-lookup:${recentKey}`;
}

/**
 * `recent` with `options` moved to the front, in their order, each key
 * once, chosen under `filters`, and at most `count` kept.
 */
export function rememberRecent<K extends OptionKey>(
  recent: readonly RecentValue<K>[],
  options: readonly LookupOption<K>[],
  filters: unknown,
  count: number,
): readonly RecentValue<K>[] {
  const chosenUnder = filtersKey(filters);
  const front = options.map((option): RecentValue<K> => ({
    value: option.value,
    label: option.label,
    ...(option.description === undefined
      ? {}
      : { description: option.description }),
    ...(option.columns === undefined ? {} : { columns: option.columns }),
    filters: chosenUnder,
  }));
  const kept: RecentValue<K>[] = [];
  for (const entry of [...front, ...recent]) {
    if (!kept.some((held) => sameKey(held.value, entry.value))) {
      kept.push(entry);
    }
  }
  return kept.slice(0, Math.max(0, count));
}

/**
 * The recent values chosen under `filters`, at most `count`, as options a
 * list draws: no `data`, since none is kept.
 */
export function recentOptions<K extends OptionKey>(
  recent: readonly RecentValue<K>[],
  filters: unknown,
  count: number,
): readonly LookupOption<K, never>[] {
  const wanted = filtersKey(filters);
  return recent
    .filter((entry) => entry.filters === wanted)
    .slice(0, Math.max(0, count))
    .map((entry): LookupOption<K, never> => ({
      value: entry.value,
      label: entry.label,
      description: entry.description,
      columns: entry.columns,
    }));
}

/** A key as JSON keeps it: its type beside its text, so `42`, `"42"`, `42n` and `true` come back as they went in. */
type StoredKey = readonly [
  type: "string" | "number" | "bigint" | "boolean",
  text: string,
];

function storedKey(key: OptionKey): StoredKey {
  switch (typeof key) {
    case "string":
      return ["string", key];
    case "number":
      return ["number", String(key)];
    case "bigint":
      return ["bigint", String(key)];
    case "boolean":
      return ["boolean", String(key)];
  }
}

function keyFrom(stored: unknown): OptionKey | null {
  if (
    !Array.isArray(stored) ||
    stored.length !== 2 ||
    typeof stored[1] !== "string"
  ) {
    return null;
  }
  const [type, text] = stored as [unknown, string];
  switch (type) {
    case "string":
      return text;
    case "number":
      return Number(text);
    case "bigint":
      return /^-?\d+$/.test(text) ? BigInt(text) : null;
    case "boolean":
      return text === "true";
    default:
      return null;
  }
}

function isTextRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((member) => typeof member === "string")
  );
}

/** One stored entry read back, or `null` when it is not one. */
function entryFrom(stored: unknown): RecentValue | null {
  if (typeof stored !== "object" || stored === null) {
    return null;
  }
  const { key, label, description, columns, filters } = stored as Record<
    string,
    unknown
  >;
  const value = keyFrom(key);
  if (
    value === null ||
    typeof label !== "string" ||
    typeof filters !== "string" ||
    (description !== undefined && typeof description !== "string") ||
    (columns !== undefined && !isTextRecord(columns))
  ) {
    return null;
  }
  return {
    value,
    label,
    ...(description === undefined ? {} : { description }),
    ...(columns === undefined ? {} : { columns }),
    filters,
  };
}

/**
 * The recent values kept under `recentKey`, oldest last. Anything that
 * cannot be read (a storage that throws, text that is not JSON, an entry
 * of another shape) reads as nothing, so a blocked or tampered storage
 * never breaks the lookup. The keys come back with the type they were
 * stored with; the caller vouches that it is `K`.
 */
export function readRecent<K extends OptionKey>(
  storage: RecentStorage,
  recentKey: string,
): readonly RecentValue<K>[] {
  let stored: unknown;
  try {
    const text = storage.getItem(recentStorageKey(recentKey));
    stored = text === null ? [] : JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored
    .map(entryFrom)
    .filter((entry) => entry !== null) as RecentValue<K>[];
}

/** Keeps `recent` under `recentKey`. A storage that throws (blocked, or full) keeps nothing. */
export function writeRecent(
  storage: RecentStorage,
  recentKey: string,
  recent: readonly RecentValue[],
): void {
  const stored = recent.map(({ value, ...entry }) => ({
    key: storedKey(value),
    ...entry,
  }));
  try {
    storage.setItem(recentStorageKey(recentKey), JSON.stringify(stored));
  } catch {
    // No recent values, rather than a broken input.
  }
}
