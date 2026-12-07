import { describe, expect, test } from "vitest";

import type { OptionKey } from "../choice/options";
import {
  DEFAULT_RECENT_COUNT,
  readRecent,
  recentOptions,
  recentStorageKey,
  rememberRecent,
  writeRecent,
  type RecentStorage,
  type RecentValue,
} from "./recentValues";
import type { LookupOption } from "./types";

interface City {
  readonly population: number;
}

function city(
  value: number,
  label: string,
  description = `${label} city`,
): LookupOption<number, City> {
  return {
    value,
    label,
    description,
    columns: { region: "North" },
    data: { population: value * 1000 },
  };
}

/** A storage over a plain map, as `localStorage` behaves. */
function memoryStorage(): RecentStorage & {
  readonly items: Map<string, string>;
} {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

function remembered<K extends OptionKey>(
  options: readonly LookupOption<K>[][],
  filters?: unknown,
  count = DEFAULT_RECENT_COUNT,
): readonly RecentValue<K>[] {
  return options.reduce<readonly RecentValue<K>[]>(
    (recent, chosen) => rememberRecent(recent, chosen, filters, count),
    [],
  );
}

describe("rememberRecent", () => {
  test("puts the newest choice at the front", () => {
    const recent = remembered([[city(1, "SKP")], [city(2, "BTL")]]);
    expect(recent.map((entry) => entry.label)).toEqual(["BTL", "SKP"]);
  });

  test("keeps each key once, moving a chosen one to the front", () => {
    const recent = remembered([
      [city(1, "SKP")],
      [city(2, "BTL")],
      [city(1, "SKP")],
    ]);
    expect(recent.map((entry) => entry.value)).toEqual([1, 2]);
  });

  test("puts several chosen at once in front in their order", () => {
    const recent = remembered([
      [city(1, "SKP")],
      [city(2, "BTL"), city(3, "OHR")],
    ]);
    expect(recent.map((entry) => entry.value)).toEqual([2, 3, 1]);
  });

  test(`keeps at most the count, ${String(DEFAULT_RECENT_COUNT)} by default`, () => {
    const recent = remembered(
      Array.from({ length: 7 }, (_unused, index) => [
        city(index, `C${String(index)}`),
      ]),
    );
    expect(recent.map((entry) => entry.value)).toEqual([6, 5, 4, 3, 2]);
    expect(
      remembered(
        [[city(1, "A")], [city(2, "B")], [city(3, "C")]],
        undefined,
        2,
      ),
    ).toHaveLength(2);
  });

  test("keeps the text drawn and the filters, never the record", () => {
    const [entry] = remembered([[city(1, "SKP")]], { country: "MK" });
    expect(entry).toEqual({
      value: 1,
      label: "SKP",
      description: "SKP city",
      columns: { region: "North" },
      filters: '{"country":"MK"}',
    });
    expect(entry).not.toHaveProperty("data");
  });
});

describe("recentOptions", () => {
  test("lists only the values chosen under the same filters, by value", () => {
    let recent = rememberRecent([], [city(1, "SKP")], { country: "MK" }, 5);
    recent = rememberRecent(recent, [city(9, "BEG")], { country: "RS" }, 5);
    recent = rememberRecent(recent, [city(2, "BTL")], { country: "MK" }, 5);
    expect(
      recentOptions(recent, { country: "MK" }, 5).map((option) => option.label),
    ).toEqual(["BTL", "SKP"]);
    expect(
      recentOptions(recent, { country: "RS" }, 5).map((option) => option.label),
    ).toEqual(["BEG"]);
    expect(recentOptions(recent, undefined, 5)).toEqual([]);
  });

  test("lists at most the count, as options without data", () => {
    const recent = remembered([[city(1, "A")], [city(2, "B")], [city(3, "C")]]);
    const options = recentOptions(recent, undefined, 2);
    expect(options.map((option) => option.value)).toEqual([3, 2]);
    expect(options[0]).toEqual({
      value: 3,
      label: "C",
      description: "C city",
      columns: { region: "North" },
    });
  });
});

describe("readRecent and writeRecent", () => {
  test("keep the values under the lookup's storage key", () => {
    const storage = memoryStorage();
    writeRecent(storage, "city", remembered([[city(1, "SKP")]]));
    expect([...storage.items.keys()]).toEqual(["gridkit-forms-lookup:city"]);
    expect(recentStorageKey("city")).toBe("gridkit-forms-lookup:city");
    expect(readRecent<number>(storage, "city")).toEqual(
      remembered([[city(1, "SKP")]]),
    );
    expect(readRecent(storage, "country")).toEqual([]);
  });

  test("bring back every key with its type", () => {
    const storage = memoryStorage();
    const keys: OptionKey[] = [42, "42", 42n, true, false, -1.5];
    const recent = remembered(
      keys.map((key) => [{ value: key, label: String(key) }]),
      undefined,
      keys.length,
    );
    writeRecent(storage, "keys", recent);
    const read = readRecent(storage, "keys").map((entry) => entry.value);
    expect(read).toEqual([...keys].reverse());
    expect(read.map((key) => typeof key)).toEqual(
      [...keys].reverse().map((key) => typeof key),
    );
  });

  test("ignore text that is not JSON, JSON of another shape, and entries that are not one", () => {
    const storage = memoryStorage();
    const key = recentStorageKey("city");
    storage.items.set(key, "{not json");
    expect(readRecent(storage, "city")).toEqual([]);
    storage.items.set(key, '{"key":["number","1"]}');
    expect(readRecent(storage, "city")).toEqual([]);
    storage.items.set(
      key,
      JSON.stringify([
        { key: ["number", "1"], label: "SKP", filters: "undefined" },
        { key: ["date", "1"], label: "x", filters: "undefined" },
        { key: ["bigint", "1.5"], label: "x", filters: "undefined" },
        { key: ["string", "2"], label: 2, filters: "undefined" },
        {
          key: ["string", "3"],
          label: "x",
          filters: "undefined",
          columns: [1],
        },
        { key: "4", label: "x", filters: "undefined" },
        null,
      ]),
    );
    expect(readRecent(storage, "city")).toEqual([
      { value: 1, label: "SKP", filters: "undefined" },
    ]);
  });

  test("read nothing and keep nothing when the storage throws", () => {
    const blocked: RecentStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(readRecent(blocked, "city")).toEqual([]);
    expect(() => {
      writeRecent(blocked, "city", remembered([[city(1, "SKP")]]));
    }).not.toThrow();
  });
});
