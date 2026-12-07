import type {
  FormsMessages,
  LookupOption,
  OptionKey,
} from "@gridkitjs/forms-core";
import type { AttachedListbox } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefCallback,
} from "react";
import type { ChoicePopupState } from "../choice/useChoicePopup";
import type { ChoiceOptions } from "../choice/useChoiceOptions";
import { warnOnce } from "../dev";
import type {
  LookupDropdownSlot,
  LookupPickerContentHandle,
} from "./lookupBaseProps";

/** What `useLookupDropdown` reads, on every render. */
export interface LookupDropdownProps<K extends OptionKey, R, F> {
  /** Whether the lookup draws a dropdown in place of its suggestion list. */
  readonly enabled: boolean;
  readonly control: HTMLElement | null;
  readonly list: ChoicePopupState<LookupOption<K, R>>;
  /** Where the content goes, from `usePickerInside`, so focus in it stays in the field. */
  readonly setDropdown: (element: HTMLElement | null) => void;
  /** The records the suggestions would list. */
  readonly options: readonly LookupOption<K, R>[];
  readonly keys: readonly K[];
  readonly catalog: ChoiceOptions<K, R, F>;
  /** The records are matched in the browser, so the content may sort them. */
  readonly local: boolean;
  readonly addRecord: (
    option: LookupOption<K, R>,
    nativeEvent: Event | null,
  ) => void;
  readonly label: string | undefined;
  readonly labelledBy: string | undefined;
  readonly strings: FormsMessages;
}

/** What `useLookupDropdown` gives the lookup. */
export interface LookupDropdown<K extends OptionKey, R> {
  readonly slot: LookupDropdownSlot<K, R>;
  /** The element around the content, drawn while the dropdown is open. */
  readonly setContent: RefCallback<HTMLElement>;
  /** The content's key handler: Tab and Shift+Tab, and printable keys, go back to the code field. */
  readonly onKeyDownCapture: (event: ReactKeyboardEvent) => void;
  /** The dropdown closed: focus in its content goes back to the code field. */
  readonly closed: () => void;
}

function isPrintable(event: ReactKeyboardEvent): boolean {
  return (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    Array.from(event.key).length === 1
  );
}

/**
 * The combobox's listbox while a dropdown shows: no rows of its own and
 * no active one, so the code field is open with no
 * `aria-activedescendant`, and ↓ or PageDown hands focus to the content,
 * which moves it among its rows itself. Every other key stays with the
 * code field: Enter reads the typed code.
 */
function contentListbox(
  element: HTMLElement,
  focusFirst: () => boolean,
): AttachedListbox {
  const nothing = (): void => undefined;
  return {
    element,
    setRows: nothing,
    setOptions: nothing,
    activate: nothing,
    handleKey: (event) =>
      (event.key === "ArrowDown" || event.key === "PageDown") &&
      !event.altKey &&
      !event.shiftKey &&
      focusFirst(),
    chooseActive: () => false,
    getActive: () => null,
    activeId: () => null,
    subscribe: () => nothing,
    detach: nothing,
  };
}

/**
 * A lookup's dropdown: the slot its content (a grid of records) draws
 * from, in place of the suggestion list, and the keys that pass focus
 * between the code field and the content. The suggestions' popup, source
 * and combobox stay as they are; the combobox holds a stand-in listbox
 * while the content shows, through which ↓ focuses its first row. Focus
 * in the content counts as inside the field, so the edit goes on, and
 * every way out of it lands back on the code field.
 */
export function useLookupDropdown<K extends OptionKey, R, F>(
  props: LookupDropdownProps<K, R, F>,
): LookupDropdown<K, R> {
  const { enabled, control, list, setDropdown, options, catalog } = props;
  const handle = useRef<LookupPickerContentHandle | null>(null);
  const content = useRef<HTMLElement | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const missing = options.find((option) => option.data === undefined);
    if (missing !== undefined) {
      warnOnce(
        `lookup-dropdown-data:${missing.label}`,
        `A lookup's dropdown grid draws each option's \`data\`, and the option "${missing.label}" has none, so it is left out. Give every option the source returns its record as \`data\`.`,
      );
    }
  }, [enabled, options]);

  const returnFocus = useCallback(() => {
    latest.current.control?.focus();
  }, []);
  const { setListbox, popup } = list;
  const setContent = useCallback(
    (element: HTMLElement | null) => {
      content.current = element;
      setDropdown(element);
      setListbox(
        element === null
          ? null
          : contentListbox(element, () => {
              if (handle.current === null) {
                return false;
              }
              handle.current.focusFirst();
              return true;
            }),
      );
    },
    [setDropdown, setListbox],
  );

  const { controller } = catalog;
  return {
    slot: {
      options,
      keys: props.keys,
      local: props.local,
      busy: catalog.busy,
      failed: catalog.failed,
      hasMore: catalog.pagedMore,
      loadMore: () => {
        controller.loadMore();
      },
      retry: () => {
        controller.retry();
      },
      choose: (option, nativeEvent) => {
        // Focus first, so the content leaving the page takes none with it.
        control?.focus();
        props.addRecord(option, nativeEvent);
        popup.close("picker");
      },
      returnFocus,
      label: props.label,
      labelledBy: props.labelledBy,
      strings: props.strings,
      scheme: popup.scope?.scheme ?? null,
      setHandle: useCallback((next: LookupPickerContentHandle | null) => {
        handle.current = next;
      }, []),
    },
    setContent,
    onKeyDownCapture: (event) => {
      if (event.nativeEvent.isComposing) {
        return;
      }
      if (
        event.key === "Tab" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey
      ) {
        event.preventDefault();
        returnFocus();
        popup.close("blur");
        return;
      }
      // Focus moves before the key's default, so the character lands in
      // the code field.
      if (isPrintable(event)) {
        returnFocus();
      }
    },
    closed: () => {
      const element = content.current;
      if (element?.contains(element.ownerDocument.activeElement) === true) {
        returnFocus();
      }
    },
  };
}
