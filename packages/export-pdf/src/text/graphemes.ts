let segmenter: Intl.Segmenter | undefined;

/** What a reader takes for the single characters of `text`. */
export function graphemesOf(text: string): string[] {
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(segmenter.segment(text), ({ segment }) => segment);
}
