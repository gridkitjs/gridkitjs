import {
  matchText,
  type ChoiceOption,
  type OptionRow,
} from "@gridkitjs/forms-core";

/** The rest of an option's label written after the typed text, and its row. */
export interface Completion {
  readonly row: number;
  readonly remainder: string;
}

/**
 * The first option of `rows` that can be chosen and whose label starts
 * with `query`, compared as the list matches (case and accents folded),
 * with the part of its label after the query; `null` when none does or
 * the query is all of a label already.
 */
export function completionFor<O extends ChoiceOption>(
  rows: readonly OptionRow<O>[],
  query: string,
  locale: Intl.LocalesArgument,
  isDisabled: (option: O) => boolean,
): Completion | null {
  if (query.trim() === "") {
    return null;
  }
  for (const [row, shown] of rows.entries()) {
    if (shown.kind !== "option" || isDisabled(shown.option)) {
      continue;
    }
    const { label } = shown.option;
    const ranges = matchText(label, query, "startsWith", locale);
    const range = ranges?.length === 1 ? ranges[0] : undefined;
    if (range !== undefined && range[0] === 0 && range[1] < label.length) {
      return { row, remainder: label.slice(range[1]) };
    }
  }
  return null;
}

/** A browser that can still run `execCommand`, which TypeScript marks deprecated. */
interface EditingDocument {
  execCommand(command: string, showUI?: boolean, value?: string): boolean;
}

/**
 * Writes `remainder` after the text of `input` and selects it, as one
 * edit the browser can undo, so the next key typed replaces it and
 * Backspace removes it.
 */
export function writeCompletion(
  input: HTMLInputElement,
  remainder: string,
): void {
  const start = input.value.length;
  input.setSelectionRange(start, start);
  const editing: EditingDocument = input.ownerDocument;
  if (!editing.execCommand("insertText", false, remainder)) {
    input.setRangeText(remainder, start, start, "end");
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: remainder,
      }),
    );
  }
  input.setSelectionRange(start, input.value.length);
}
