import {
  hasTagSeparator,
  splitTags,
  type ChangeSource,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useRef } from "react";

/** What `useTagTyping` reads, on every render. */
export interface TagTypingProps {
  readonly control: HTMLElement | null;
  /** The tag input's root: focus moving inside it is not leaving. */
  readonly root: HTMLElement | null;
  readonly separators: readonly string[];
  readonly addOnBlur: boolean;
  readonly interactive: boolean;
  readonly addTags: (
    texts: readonly string[],
    rest: string,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
}

/**
 * A tag input's typing: a separator typed ends a tag, heard at
 * `beforeinput` so the browser never writes it (one an input method is
 * composing stays text), and leaving the input keeps its text as a tag.
 * Attached in a layout effect once per control, before the combobox,
 * whose blur listener commits what this one added.
 */
export function useTagTyping(props: TagTypingProps): void {
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const { control } = props;
  useLayoutEffect(() => {
    if (!(control instanceof HTMLInputElement)) {
      return undefined;
    }
    const events = new AbortController();
    control.addEventListener(
      "beforeinput",
      (event) => {
        const { separators, addTags } = latest.current;
        if (
          event.isComposing ||
          event.inputType !== "insertText" ||
          event.data === null ||
          !hasTagSeparator(event.data, separators)
        ) {
          return;
        }
        event.preventDefault();
        const start = control.selectionStart ?? control.value.length;
        const end = control.selectionEnd ?? start;
        const text =
          control.value.slice(0, start) + event.data + control.value.slice(end);
        const pieces = splitTags(text, separators);
        addTags(pieces.slice(0, -1), pieces.at(-1) ?? "", "typing", event);
      },
      { signal: events.signal },
    );
    control.addEventListener(
      "blur",
      (event) => {
        const { root, addOnBlur, interactive, addTags } = latest.current;
        const to = event.relatedTarget;
        const staying = to instanceof Node && root?.contains(to) === true;
        if (
          addOnBlur &&
          interactive &&
          !staying &&
          control.value.trim() !== ""
        ) {
          addTags([control.value], "", "typing", event);
        }
      },
      { signal: events.signal },
    );
    return () => {
      events.abort();
    };
  }, [control]);
}
