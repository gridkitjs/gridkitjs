/** How a face draws one character. */
export interface DrawnCharacter {
  /** For a size of 1. */
  readonly width: number;
  /** Whether a box or a question mark stands in for it. */
  readonly isMissing: boolean;
}
