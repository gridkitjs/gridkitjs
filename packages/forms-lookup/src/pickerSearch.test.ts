import type { LookupOption } from "@gridkitjs/forms-core";
import { describe, expect, it } from "vitest";
import { searchRows } from "./pickerSearch";

interface City {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly people: number;
}

const CITIES: readonly City[] = [
  { id: 1, code: "SKP", name: "Skopje", people: 526_502 },
  { id: 2, code: "BTL", name: "Bitola", people: 69_287 },
  { id: 3, code: "ZRH", name: "Zürich", people: 421_878 },
];

const toOption = (city: City): LookupOption<number, City> => ({
  value: city.id,
  label: city.code,
  description: city.name,
  data: city,
});

const codes = (rows: readonly City[]): string[] =>
  rows.map((city) => city.code);

describe("searchRows", () => {
  it("keeps every row while the search is empty or blank", () => {
    const search = { fields: undefined, toOption, locale: "en" };
    expect(searchRows(CITIES, {}, search)).toBe(CITIES);
    expect(searchRows(CITIES, { text: "  " }, search)).toBe(CITIES);
  });

  it("matches the default field against the code and the description, folded", () => {
    const search = { fields: undefined, toOption, locale: "en" };
    expect(codes(searchRows(CITIES, { text: "btl" }, search))).toEqual(["BTL"]);
    expect(codes(searchRows(CITIES, { text: "zur" }, search))).toEqual(["ZRH"]);
    expect(codes(searchRows(CITIES, { text: "o" }, search))).toEqual([
      "SKP",
      "BTL",
    ]);
  });

  it("matches a field of the app's against the row's own value, every field together", () => {
    const search = {
      fields: [
        { id: "name", label: "Name" },
        { id: "people", label: "People" },
      ],
      toOption,
      locale: "en",
    };
    expect(codes(searchRows(CITIES, { name: "i" }, search))).toEqual([
      "BTL",
      "ZRH",
    ]);
    expect(
      codes(searchRows(CITIES, { name: "i", people: "421" }, search)),
    ).toEqual(["ZRH"]);
  });

  it("asks a field's own match with the text as typed", () => {
    const seen: string[] = [];
    const search = {
      fields: [
        {
          id: "people",
          label: "At least",
          match: (city: City, text: string) => {
            seen.push(text);
            return city.people >= Number(text);
          },
        },
      ],
      toOption,
      locale: "en",
    };
    expect(codes(searchRows(CITIES, { people: " 400000 " }, search))).toEqual([
      "SKP",
      "ZRH",
    ]);
    expect(new Set(seen)).toEqual(new Set(["400000"]));
  });
});
