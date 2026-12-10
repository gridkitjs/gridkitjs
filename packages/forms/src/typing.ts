import type { InputHandle } from "./useFieldInput";

/** Types text into one input, through its own pipeline. */
type Typist = (text: string) => void;

let typists: WeakMap<object, Typist> | undefined;

function typistsByHandle(): WeakMap<object, Typist> {
  typists ??= new WeakMap();
  return typists;
}

/**
 * Lets `typeIntoInput` type into the input `handle` belongs to, through
 * `type`, and returns `handle`. An input builds its handle with it when it
 * types through forms-dom's text pipeline or segments.
 */
export function withTypist<H extends object>(handle: H, type: Typist): H {
  typistsByHandle().set(handle, type);
  return handle;
}

/**
 * Types `text` into the input `handle` belongs to as though the keyboard
 * had, focusing it first when focus is elsewhere: over the selected text
 * of a text box, or into the segment typing is in (the first empty one on
 * focusing) of a date or time input. The app's `onBeforeInput` and the
 * input's own filter judge it as they would a key, so a number input with
 * fixed decimals moves to them on a decimal separator, as typed.
 *
 * For a renderer that opens an input from a key pressed somewhere else,
 * such as a grid cell's editor started by typing. Returns whether the
 * input takes text this way: the inputs built on `useFieldInput` and the
 * segmented date and time inputs do; a checkbox, a switch and the choice
 * inputs do not, and nothing is typed.
 */
export function typeIntoInput<V>(
  handle: InputHandle<V>,
  text: string,
): boolean {
  const type = typistsByHandle().get(handle);
  if (type === undefined) {
    return false;
  }
  type(text);
  return true;
}
