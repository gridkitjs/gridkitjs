import {
  PICKER_CLOSED,
  pickerReducer,
  sameKey,
  type LookupOption,
  type OptionKey,
  type PickerAction,
  type PickerState,
  type PopupOpenChange,
  type PopupOpenReason,
} from "@gridkitjs/forms-core";
import { attachDialog, writingDirection } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type Ref,
  type RefCallback,
  type RefObject,
} from "react";
import { choiceHandle } from "../choice/useChoicePopup";
import { useHandleBasics } from "../inputHandle";
import {
  useCreateOption,
  type CreateHandler,
  type Creation,
} from "../choice/useCreateOption";
import {
  colorSchemeOf,
  type PickerPopup,
  type PickerScope,
} from "../picker/usePickerPopup";
import { isFocused } from "../useFieldInput";
import type {
  LookupBaseHandle,
  LookupBasePicker,
  LookupPickerContentHandle,
  PickerSearchField,
} from "./lookupBaseProps";
import type { LookupShape } from "./lookupModel";
import type { LookupField } from "./useLookupField";

/** What `useLookupPicker` reads, on every render. */
export interface LookupPickerProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> {
  readonly picker: LookupBasePicker<K, R, F> | undefined;
  readonly shape: LookupShape<K, R, V, D>;
  readonly field: LookupField<K, R, F, V, D>;
  /** Whether the picker can open now: drawn, enabled and not read-only. */
  readonly enabled: boolean;
  /** The lookup's root, whose colour scheme and direction the dialog copies. */
  readonly root: HTMLElement | null;
  readonly onPickerOpenChange: ((change: PopupOpenChange) => void) | undefined;
  /** The picker is opening: the suggestions close. */
  readonly onOpening: () => void;
  /** Where the dialog's panel goes, from `usePickerInside`. */
  readonly panelRef: RefObject<HTMLElement | null>;
  /** The suggestions, which the handle opens and closes. */
  readonly list: Pick<PickerPopup, "open" | "close">;
  readonly handleRef: Ref<LookupBaseHandle<V>> | undefined;
  readonly ariaLabel: string | undefined;
  /** The app's `onCreate`, which the dialog's New button asks for a record. */
  readonly onCreate: CreateHandler<LookupOption<K, R>> | undefined;
}

/** What `useLookupPicker` gives the lookup. */
export interface LookupPickerState<K extends OptionKey, R> {
  readonly state: PickerState<LookupOption<K, R>>;
  /** Read as the dialog opened; `null` while it is closed. */
  readonly scope: PickerScope | null;
  /** The search fields the dialog draws. */
  readonly searchFields: readonly PickerSearchField[];
  readonly open: (reason: PopupOpenReason) => void;
  /** Asks for a transition, with the browser event behind it. */
  readonly dispatch: (
    action: PickerAction<LookupOption<K, R>>,
    nativeEvent?: Event | null,
  ) => void;
  /** Grows each time Enter in a search field asks for the search now. */
  readonly searchSubmits: number;
  readonly submitSearch: () => void;
  /** The field's name, for the button's label and the dialog's title. */
  readonly name: string;
  /** The field's locale. */
  readonly locale: Intl.LocalesArgument;
  /** The code field's key handler: F4 opens the picker. */
  readonly keyDown: (event: ReactKeyboardEvent) => void;
  /** The dialog's panel, drawn while it is open. */
  readonly setPanel: RefCallback<HTMLElement>;
  readonly setContentHandle: (handle: LookupPickerContentHandle | null) => void;
  /** Focuses the content's first row, else the first thing in `content` that takes focus. */
  readonly focusContent: (content: HTMLElement | null) => void;
  /** The New button's record, asked of `onCreate`: awaited, or failed. */
  readonly creation: Creation;
  /**
   * Asks `onCreate` for a record from the first search field's text,
   * or `null` without an `onCreate`.
   */
  readonly create: ((nativeEvent: Event) => void) | null;
}

/** The search field a picker has when the app defines none. */
const TEXT_FIELD_ID = "text";

/** What a press or a key moves focus to in the content, when it gave no handle. */
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

/** The search values on opening: the first field holds the text typed in the lookup. */
function startingSearch(
  fields: readonly PickerSearchField[],
  typed: string,
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    fields.map((field, index) => [field.id, index === 0 ? typed : ""]),
  );
}

/** Whether `event` is F4 with no modifier, which opens the picker. */
function isPickerKey(event: ReactKeyboardEvent): boolean {
  return (
    event.key === "F4" &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

/**
 * The field's name as text, for the picker's button and title:
 * `aria-label`, else the text of what labels the control, without the
 * required or optional marker; `""` while there is none.
 */
function fieldName(
  control: HTMLElement | null,
  ariaLabel: string | undefined,
): string {
  if (ariaLabel !== undefined) {
    return ariaLabel;
  }
  // Null on the server, where `HTMLInputElement` is not defined.
  if (control === null) {
    return "";
  }
  const label =
    control instanceof HTMLInputElement ? control.labels?.[0] : undefined;
  if (label === undefined) {
    return "";
  }
  const copy = label.cloneNode(true);
  if (!(copy instanceof Element)) {
    return "";
  }
  for (const marker of copy.querySelectorAll(
    ".gridkit-forms-field-required, .gridkit-forms-field-optional",
  )) {
    marker.remove();
  }
  return copy.textContent.trim();
}

/**
 * Where a lookup's picker dialog will draw its panel, and its dropdown's
 * content, and whether a node is in either, which counts as inside the
 * field. Made before the field, which the picker needs; `isInside` is
 * stable.
 */
export function usePickerInside(): {
  readonly panelRef: RefObject<HTMLElement | null>;
  /** Where the dropdown's content goes; `null` as it goes. */
  readonly setDropdown: (element: HTMLElement | null) => void;
  readonly isInside: (node: Node) => boolean;
} {
  const panelRef = useRef<HTMLElement | null>(null);
  const dropdownRef = useRef<HTMLElement | null>(null);
  const isInside = useCallback(
    (node: Node) =>
      panelRef.current?.contains(node) === true ||
      dropdownRef.current?.contains(node) === true,
    [],
  );
  const setDropdown = useCallback((element: HTMLElement | null) => {
    dropdownRef.current = element;
  }, []);
  return { panelRef, setDropdown, isInside };
}

/**
 * A lookup's picker dialog: what it has chosen (forms-core's
 * `pickerReducer`, telling `onPickerOpenChange` each change once) and,
 * while its panel is drawn, forms-dom's `attachDialog` on it, which
 * moves focus in and hands it back to the code field.
 *
 * Opening does not commit the field: the dialog counts as inside it, so
 * the edit goes on. Choose adds the records chosen to the input's cache
 * and picks them (`source` and `trigger` `"picker"`); every way of
 * closing detaches the dialog at once, so focus is back in the code
 * field before React redraws. A field that stops being `enabled` closes
 * it with `"disabled"`. With `onCreate`, the New button's record is
 * chosen the same way. It also makes the lookup's handle, and answers F4
 * in the code field.
 */
export function useLookupPicker<K extends OptionKey, R, F, V, D extends object>(
  props: LookupPickerProps<K, R, F, V, D>,
): LookupPickerState<K, R> {
  type O = LookupOption<K, R>;
  const { picker, field, enabled, panelRef, list, handleRef } = props;
  const [state, setState] = useState<PickerState<O>>(PICKER_CLOSED);
  const [scope, setScope] = useState<PickerScope | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const [searchSubmits, setSearchSubmits] = useState(0);
  const latestState = useRef<PickerState<O>>(PICKER_CLOSED);
  const latest = useRef(props);
  const detachDialog = useRef<(() => void) | null>(null);
  const contentHandle = useRef<LookupPickerContentHandle | null>(null);
  const cancelCreation = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    latest.current = props;
    panelRef.current = panel;
  });

  const searchFields = picker?.searchFields ?? [
    { id: TEXT_FIELD_ID, label: field.choice.strings.lookupSearch },
  ];
  const latestFields = useRef(searchFields);
  useLayoutEffect(() => {
    latestFields.current = searchFields;
  });

  const dispatch = useCallback(
    (action: PickerAction<O>, nativeEvent: Event | null = null): void => {
      const step = pickerReducer(latestState.current, action);
      if (step.state === latestState.current) {
        return;
      }
      latestState.current = step.state;
      setState(step.state);
      const { shape, field: current, onPickerOpenChange } = latest.current;
      const { choice } = current;
      if (step.chosen !== null) {
        // The records join the cache, so their codes and descriptions show at once.
        current.catalog.controller.getCache().addOptions(step.chosen.options);
        if (shape.multiple) {
          current.search.setTyped("", "picker", nativeEvent);
        }
        choice.pick(shape.fromKeys(step.chosen.keys), "picker", nativeEvent);
      }
      if (step.change?.open === false) {
        detachDialog.current?.();
        detachDialog.current = null;
        cancelCreation.current();
        setScope(null);
        // Focus could not go back to the code field (it turned disabled,
        // or the dialog closed with the overlay below it): the field is left.
        const { control, controller } = choice;
        if (
          control?.ownerDocument.activeElement !== control &&
          isFocused(controller.getState().phase)
        ) {
          controller.blur(nativeEvent);
        }
      }
      if (step.change !== null) {
        onPickerOpenChange?.(step.change);
      }
    },
    [],
  );

  /**
   * A record the app made from the search text: chosen, with the records
   * ticked so far when there are several, and the dialog closes. Closing
   * first drops it.
   */
  const creator = useCreateOption<O>(props.onCreate, (option, nativeEvent) => {
    const current = latestState.current;
    if (current.kind !== "open") {
      return;
    }
    if (!current.multiple) {
      dispatch({ type: "choose", options: [option] }, nativeEvent);
      return;
    }
    if (!current.keys.some((key) => sameKey(key, option.value))) {
      dispatch({ type: "toggle", options: [option] });
    }
    dispatch({ type: "choose" }, nativeEvent);
  });
  useLayoutEffect(() => {
    cancelCreation.current = creator.cancel;
  });

  const open = useCallback(
    (reason: PopupOpenReason): void => {
      const { picker: current, enabled: canOpen, root, shape } = latest.current;
      if (current === undefined || !canOpen || root === null) {
        return;
      }
      if (latestState.current.kind === "open") {
        return;
      }
      latest.current.onOpening();
      const { field: bound } = latest.current;
      setScope({
        scheme: colorSchemeOf(root),
        direction: writingDirection(root),
      });
      dispatch({
        type: "open",
        reason,
        multiple: shape.multiple,
        keys: shape.keys(bound.choice.controller.getState().value),
        search: startingSearch(latestFields.current, bound.search.current()),
      });
    },
    [dispatch],
  );

  const isOpen = state.kind === "open";
  useLayoutEffect(() => {
    if (!enabled && isOpen) {
      dispatch({ type: "cancel", reason: "disabled" });
    }
  }, [enabled, isOpen, dispatch]);

  const control = field.choice.control;
  useLayoutEffect(() => {
    if (panel === null) {
      return undefined;
    }
    const detach = attachDialog(panel, {
      returnFocusTo: control,
      onDismiss: (reason) => {
        dispatch({
          type: "cancel",
          reason: reason === "escape" ? "cancel" : "parent",
        });
      },
    });
    detachDialog.current = detach;
    return () => {
      detach();
      if (detachDialog.current === detach) {
        detachDialog.current = null;
      }
    };
  }, [panel, control, dispatch]);

  const { controller } = field.choice;
  const sourceController = field.catalog.controller;
  const { open: openList, close: closeList } = list;
  const basics = useHandleBasics(
    controller,
    field.choice.disabled,
    field.choice.strings.lookupChecking,
  );
  useImperativeHandle(
    handleRef,
    () => ({
      ...choiceHandle(
        control,
        controller,
        basics,
        { open: openList, close: closeList },
        sourceController,
      ),
      openPicker: () => {
        open("button");
      },
      closePicker: () => {
        dispatch({ type: "cancel", reason: "cancel" });
      },
    }),
    [
      control,
      controller,
      basics,
      openList,
      closeList,
      sourceController,
      open,
      dispatch,
    ],
  );

  return {
    state,
    scope,
    searchFields,
    open,
    dispatch,
    searchSubmits,
    submitSearch: useCallback(() => {
      setSearchSubmits((count) => count + 1);
    }, []),
    // Read from the page once the control is in it.
    name: fieldName(control, props.ariaLabel),
    locale: field.locale,
    keyDown: (event) => {
      if (picker !== undefined && isPickerKey(event)) {
        event.preventDefault();
        open("keyboard");
      }
    },
    setPanel,
    setContentHandle: useCallback(
      (handle: LookupPickerContentHandle | null) => {
        contentHandle.current = handle;
      },
      [],
    ),
    focusContent: useCallback((content: HTMLElement | null) => {
      if (contentHandle.current !== null) {
        contentHandle.current.focusFirst();
        return;
      }
      content?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }, []),
    creation: creator.creation,
    create:
      props.onCreate === undefined
        ? null
        : (nativeEvent) => {
            const firstField = searchFields[0];
            const text =
              state.kind === "open" && firstField !== undefined
                ? (state.search[firstField.id] ?? "")
                : "";
            creator.create(text.trim(), nativeEvent);
          },
  };
}
