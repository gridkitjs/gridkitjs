import {
  sameKey,
  type ChoiceOption,
  type OptionKey,
} from "@gridkitjs/forms-core";

/**
 * Each options list's places by key, the first option holding a key taking
 * it, as `findDuplicateKeys` documents. Sorting asks for the place of every
 * cell it compares, which a scan of the list each time would make slow over
 * many rows. Weakly keyed, so a column definition thrown away takes its
 * index with it; a list is `readonly`, so its index never goes stale.
 */
const placesByList = new WeakMap<
  readonly ChoiceOption[],
  ReadonlyMap<OptionKey, number>
>();

function placesOf(
  options: readonly ChoiceOption[],
): ReadonlyMap<OptionKey, number> {
  const known = placesByList.get(options);
  if (known !== undefined) {
    return known;
  }
  const places = new Map<OptionKey, number>();
  for (const [place, option] of options.entries()) {
    if (!places.has(option.value)) {
      places.set(option.value, place);
    }
  }
  placesByList.set(options, places);
  return places;
}

function isOptionKey(value: unknown): value is OptionKey {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    typeof value === "boolean"
  );
}

/**
 * Where in `options` the option holding `value` stands, by `sameKey`, or
 * `undefined` when no option holds it.
 */
export function optionPlace(
  options: readonly ChoiceOption[],
  value: unknown,
): number | undefined {
  if (!isOptionKey(value)) {
    return undefined;
  }
  const place = placesOf(options).get(value);
  if (place === undefined) {
    return undefined;
  }
  const option = options[place];
  if (option !== undefined && sameKey(option.value, value)) {
    return place;
  }
  // A `Map` holds `0` and `-0` as one key, which `sameKey` tells apart.
  const found = options.findIndex((candidate) =>
    sameKey(candidate.value, value),
  );
  return found === -1 ? undefined : found;
}

/**
 * The label of the option holding `value`, or `undefined` when there are no
 * `options` or none holds it.
 */
export function optionLabel(
  options: readonly ChoiceOption[] | undefined,
  value: unknown,
): string | undefined {
  if (options === undefined) {
    return undefined;
  }
  const place = optionPlace(options, value);
  return place === undefined ? undefined : options[place]?.label;
}
