import { invalidOptionError } from "../errors";
import type { RgbColor } from "../document/content";

/** A length: a number of points, 72 to the inch, or a number with its unit. */
export type PdfLength =
  number | `${number}mm` | `${number}cm` | `${number}in` | `${number}pt`;

/** A colour as CSS writes it: `"#rgb"` or `"#rrggbb"`. */
export type PdfColor = `#${string}`;

/**
 * Turns what an app gave for an option into what the writer works with, or
 * throws an error that names the option.
 */
export type ReadOption<Given, Value = Given> = (
  given: Given,
  option: string,
) => Value;

const POINTS_PER_UNIT: ReadonlyMap<string, number> = new Map([
  ["pt", 1],
  ["in", 72],
  ["cm", 72 / 2.54],
  ["mm", 72 / 25.4],
]);

/** Refuses a value, saying what to use in its place. */
export function refuse(given: unknown, option: string, advice: string): never {
  const shown = typeof given === "string" ? `"${given}"` : String(given);
  throw invalidOptionError(`${option} is ${shown}, ${advice}`);
}

/** The points in a length, `NaN` for what is not one. */
export function pointsOf(length: PdfLength): number {
  const [, number, unit = ""] =
    /^([\d.]+)(\D+)$/.exec(
      typeof length === "number" ? `${String(length)}pt` : length,
    ) ?? [];
  return Number(number) * (POINTS_PER_UNIT.get(unit) ?? NaN);
}

export const readLength: ReadOption<PdfLength, number> = (length, option) => {
  const points = pointsOf(length);
  return Number.isNaN(points)
    ? refuse(
        length,
        option,
        "which is not a length. " +
          'Use a number of points from 0, or one with its unit, as in "12mm", "1.2cm", "0.5in" or "36pt".',
      )
    : points;
};

export const readColor: ReadOption<PdfColor, RgbColor> = (color, option) => {
  const [, short, long] = /^#(?:([\da-f]{3})|([\da-f]{6}))$/i.exec(color) ?? [];
  const digits = long ?? short?.replace(/./g, "$&$&");
  if (digits === undefined) {
    return refuse(
      color,
      option,
      'which is not a color it knows. Use "#rgb" or "#rrggbb", as in "#b00020".',
    );
  }
  const channel = (start: number) =>
    parseInt(digits.slice(start, start + 2), 16) / 0xff;
  return [channel(0), channel(2), channel(4)];
};

export const readPositive: ReadOption<number> = (number, option) =>
  number > 0 && number < Infinity
    ? number
    : refuse(number, option, "and has to be a number above 0.");

export const readDate: ReadOption<Date> = (date, option) =>
  Number.isNaN(date.getTime())
    ? refuse(date, option, "which is not a date.")
    : date;

export const readText: ReadOption<string> = (text, option) =>
  // An app's data may lack it whatever its type says.
  typeof (text as unknown) === "string"
    ? text
    : refuse(text, option, 'and has to be a text, "" for none.');

/** Reads an option that is one of a few values. */
export function readChoice<const Choices extends readonly (string | boolean)[]>(
  ...choices: Choices
): ReadOption<Choices[number]> {
  return (given, option) =>
    choices.includes(given)
      ? given
      : refuse(
          given,
          option,
          `and has to be ${choices.map((choice) => JSON.stringify(choice)).join(" or ")}.`,
        );
}
