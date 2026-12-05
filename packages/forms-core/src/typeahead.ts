/**
 * The index of the item `query` — what was typed, buffered for a moment —
 * picks, matched case-insensitively against the start of each label and
 * wrapping round the end; `-1` when none matches.
 *
 * `from` is the item focused now. A single letter, or the same letter
 * typed again and again, searches from the item after it, so repeating a
 * letter steps through every item it starts. A longer query searches from
 * `from` itself, so the item already found stays put while what is typed
 * still matches it.
 */
export function typeaheadIndex(
  labels: readonly string[],
  from: number,
  query: string,
): number {
  const typed = query.toLowerCase();
  const firstCodePoint = typed.codePointAt(0);
  if (firstCodePoint === undefined) {
    return -1;
  }
  const first = String.fromCodePoint(firstCodePoint);
  const repeated = typed.replaceAll(first, "") === "";
  const prefix = repeated ? first : typed;
  const start = repeated ? from + 1 : Math.max(from, 0);
  for (let offset = 0; offset < labels.length; offset++) {
    const index = (start + offset) % labels.length;
    if (labels[index]?.toLowerCase().startsWith(prefix) === true) {
      return index;
    }
  }
  return -1;
}
