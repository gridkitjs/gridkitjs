import type { ColumnDefinition } from "@gridkitjs/core";
import type {
  LookupOption,
  LookupSource,
  PickerPage,
  PickerQuery,
} from "@gridkitjs/forms-lookup";
import { answerAfter, type RecordSourceControls } from "./records";

/** A country, its ISO code the key. */
export interface Country {
  readonly code: string;
  readonly name: string;
}

/** A city, in one country. */
export interface City {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly country: string;
}

/** What the city lookup depends on: the country chosen, or `null` for every city. */
export interface CityFilters {
  readonly country: string | null;
}

export const countries: readonly Country[] = [
  { code: "MK", name: "North Macedonia" },
  { code: "RS", name: "Serbia" },
  { code: "BG", name: "Bulgaria" },
  { code: "GR", name: "Greece" },
];

/** Codes are unique across countries, so the one a city has says which it is. */
export const cities: readonly City[] = [
  { id: 1, code: "SKP", name: "Skopje", country: "MK" },
  { id: 2, code: "BTL", name: "Bitola", country: "MK" },
  { id: 3, code: "OHD", name: "Ohrid", country: "MK" },
  { id: 4, code: "KUM", name: "Kumanovo", country: "MK" },
  { id: 5, code: "BEG", name: "Belgrade", country: "RS" },
  { id: 6, code: "NSD", name: "Novi Sad", country: "RS" },
  { id: 7, code: "NIS", name: "Niš", country: "RS" },
  { id: 8, code: "SOF", name: "Sofia", country: "BG" },
  { id: 9, code: "PDV", name: "Plovdiv", country: "BG" },
  { id: 10, code: "VAR", name: "Varna", country: "BG" },
  { id: 11, code: "SKG", name: "Thessaloniki", country: "GR" },
  { id: 12, code: "ATH", name: "Athens", country: "GR" },
];

export function countryOption(country: Country): LookupOption<string, Country> {
  return {
    value: country.code,
    label: country.code,
    description: country.name,
    data: country,
  };
}

export function cityOption(city: City): LookupOption<number, City> {
  return {
    value: city.id,
    label: city.code,
    description: city.name,
    columns: { country: city.country },
    data: city,
  };
}

export const countryOptions = countries.map(countryOption);

/** The cities in the country `filters` names, or all of them. */
function citiesIn(filters: CityFilters): readonly City[] {
  return filters.country === null
    ? cities
    : cities.filter((city) => city.country === filters.country);
}

/** The cities whose code starts with `text`, or whose name holds it. */
function matchingCities(text: string, filters: CityFilters): readonly City[] {
  const wanted = text.trim().toLowerCase();
  return citiesIn(filters).filter(
    (city) =>
      wanted === "" ||
      city.code.toLowerCase().startsWith(wanted) ||
      city.name.toLowerCase().includes(wanted),
  );
}

/** The filters as a log line reads them: the country, or `any`. */
function filtersLabel(filters: CityFilters): string {
  return filters.country ?? "any";
}

/**
 * A server over `cities` that answers only within the country its filters
 * name, after `delay` (default 150) milliseconds, and writes each request
 * with that country to `controls.log`: `search "sk" MK`, `matchCode "SKP"
 * MK`, `resolve 1 RS`, each followed by its `answer` or `abort`.
 */
export function createCitySource(
  config: { readonly delay?: number },
  controls: RecordSourceControls,
): LookupSource<LookupOption<number, City>, CityFilters> {
  const answer = <T>(label: string, signal: AbortSignal, result: () => T) =>
    answerAfter(config.delay ?? 150, controls, label, signal, result);
  return {
    debounce: 100,
    search: async ({ text, filters, signal }) => {
      const label = `"${text}" ${filtersLabel(filters)}`;
      controls.log(`search ${label}`);
      return answer(label, signal, () =>
        matchingCities(text, filters).map(cityOption),
      );
    },
    resolve: async (keys, { filters, signal }) => {
      const label = `${keys.map(String).join(",")} ${filtersLabel(filters)}`;
      controls.log(`resolve ${label}`);
      return answer(label, signal, () =>
        citiesIn(filters)
          .filter((city) => keys.includes(city.id))
          .map(cityOption),
      );
    },
    matchCode: async (code, { filters, signal }) => {
      const label = `"${code}" ${filtersLabel(filters)}`;
      controls.log(`matchCode ${label}`);
      return answer(label, signal, () =>
        citiesIn(filters)
          .filter((city) => city.code.toLowerCase() === code.toLowerCase())
          .map(cityOption),
      );
    },
  };
}

/** A picker grid's columns for cities. */
export const cityColumns: readonly ColumnDefinition<City>[] = [
  { field: "code", header: "Code", width: 100 },
  { field: "name", header: "Name", width: 200 },
  { field: "country", header: "Country", width: 110 },
];

/**
 * A picker's `load` over `cities` within the query's country, writing
 * each query to `controls.log` as `load "<text>" <country>`.
 */
export function createCityLoad(
  config: { readonly delay?: number },
  controls: RecordSourceControls,
): (query: PickerQuery<City, CityFilters>) => Promise<PickerPage<City>> {
  return async (query) => {
    const text = query.search.text ?? "";
    const label = `"${text}" ${filtersLabel(query.filters)}`;
    controls.log(`load ${label}`);
    return answerAfter(
      config.delay ?? 150,
      controls,
      label,
      query.signal,
      () => {
        const found = matchingCities(text, query.filters);
        const { pageIndex, pageSize } = query.page;
        return {
          rows: found.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
          total: found.length,
        };
      },
    );
  };
}
