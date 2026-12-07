import {
  PICKER_CLOSED,
  pickerReducer,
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
  useLayoutEffect,
  useRef,
  useState,
  type RefCallback,
} from "react";
import { colorSchemeOf, type PickerScope } from "../picker/usePickerPopup";
import { isFocused } from "../useFieldInput";
import type {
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
  /** Whether `node` is in the dialog, which counts as inside the field. Stable. */
  readonly isInside: (node: Node) => boolean;
  /** The dialog's panel, drawn while it is open. */
  readonly setPanel: RefCallback<HTMLElement>;
  readonly setContentHandle: (handle: LookupPickerContentHandle | null) => void;
  /** Focuses the content's first row, else the first thing in `content` that takes focus. */
  readonly focusContent: (content: HTMLElement | null) => void;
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
 * it with `"disabled"`.
 */
export function useLookupPicker<K extends OptionKey, R, F, V, D extends object>(
  props: LookupPickerProps<K, R, F, V, D>,
): LookupPickerState<K, R> {
  type O = LookupOption<K, R>;
  const { picker, field, enabled } = props;
  const [state, setState] = useState<PickerState<O>>(PICKER_CLOSED);
  const [scope, setScope] = useState<PickerScope | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const [searchSubmits, setSearchSubmits] = useState(0);
  const latestState = useRef<PickerState<O>>(PICKER_CLOSED);
  const latest = useRef(props);
  const panelRef = useRef<HTMLElement | null>(null);
  const detachDialog = useRef<(() => void) | null>(null);
  const contentHandle = useRef<LookupPickerContentHandle | null>(null);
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
    isInside: useCallback(
      (node: Node) => panelRef.current?.contains(node) === true,
      [],
    ),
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
  };
}
