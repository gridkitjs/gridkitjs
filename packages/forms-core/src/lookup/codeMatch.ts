import { foldText } from "../choice/match";
import type { ChoiceOption } from "../choice/options";
import type { CodeMatch } from "./types";

const WHITESPACE_RUN = /\s+/gu;

/**
 * `code` as codes compare: trimmed, each inner run of white space one
 * space, and folded as choice labels are matched (case, full width,
 * accents) in `locale`.
 */
export function codeKey(code: string, locale: Intl.LocalesArgument): string {
  return foldText(code.trim().replace(WHITESPACE_RUN, " "), locale).text;
}

/** Whether two codes are one, as `matchCodeIn` compares them. */
export function sameCode(
  a: string,
  b: string,
  locale: Intl.LocalesArgument,
): boolean {
  return codeKey(a, locale) === codeKey(b, locale);
}

/**
 * How `code` matches `options`, the records a search for it returned: the
 * records whose `label` is the same code make it `exact` (one) or
 * `several`; with none, any record makes it `partial`, and no record
 * `none`.
 */
export function matchCodeIn<O extends ChoiceOption>(
  options: readonly O[],
  code: string,
  locale: Intl.LocalesArgument,
): CodeMatch<O> {
  const key = codeKey(code, locale);
  const same = options.filter(
    (option) => codeKey(option.label, locale) === key,
  );
  const [first, ...rest] = same;
  if (first !== undefined) {
    return rest.length === 0
      ? { kind: "exact", option: first }
      : { kind: "several", options: same };
  }
  return options.length === 0 ? { kind: "none" } : { kind: "partial", options };
}
