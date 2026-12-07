import type { FormsMessages, PopupCloseReason } from "@gridkitjs/forms-core";
import {
  attachCombobox,
  createChoiceAnnouncer,
  type AttachedCombobox,
  type AttachedListbox,
  type ChoiceAnnouncer,
  type ComboboxController,
  type ComboboxOptions,
} from "@gridkitjs/forms-dom";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** What `useChoiceCombobox` reads, on every render. */
export interface ChoiceComboboxProps<V, D extends object> {
  readonly control: HTMLElement | null;
  /** A field, or the part of one the control chooses. */
  readonly controller: ComboboxController<V, D>;
  readonly enabled: boolean;
  /** The listbox while the popup shows it, else `null`. */
  readonly listbox: AttachedListbox | null;
  /** The input's root: chips inside it count as inside the combobox. */
  readonly root: HTMLElement | null;
  readonly editable: boolean;
  /** A list can open; without one the control is a plain text box. Default `true`. */
  readonly popup?: boolean | undefined;
  readonly multiple: boolean;
  readonly drivesField: boolean;
  readonly tabChooses: boolean;
  readonly readOnly: boolean;
  /** Whether F4 opens and closes the list. Default `true`; a lookup with a picker opens its dialog. */
  readonly openOnF4?: boolean | undefined;
  /** Elements outside the root that count as inside the field: a dialog it opened. */
  readonly isInside?: ((element: Element) => boolean) | undefined;
  readonly onOpenRequest: ComboboxOptions["onOpenRequest"];
  readonly onClose: (reason: PopupCloseReason) => void;
  readonly onChipKey: ComboboxOptions["onChipKey"];
}

function optionsOf<V, D extends object>({
  listbox,
  root,
  multiple,
  onClose,
  ...props
}: ChoiceComboboxProps<V, D>): ComboboxOptions {
  return {
    listbox,
    panel: listbox?.element.parentElement ?? null,
    editable: props.editable,
    popup: props.popup ?? true,
    multiple,
    drivesField: props.drivesField,
    isInside: (element) =>
      (element.closest(".gridkit-forms-chips") !== null &&
        root?.contains(element) === true) ||
      props.isInside?.(element) === true,
    tabChooses: props.tabChooses,
    readOnly: props.readOnly,
    openOnF4: props.openOnF4,
    onOpenRequest: props.onOpenRequest,
    onCloseRequest: (reason, nativeEvent) => {
      // Alt+↑ chooses the active option as it closes a one-value list.
      if (
        !multiple &&
        nativeEvent instanceof KeyboardEvent &&
        nativeEvent.altKey &&
        nativeEvent.key === "ArrowUp"
      ) {
        listbox?.chooseActive(nativeEvent);
      }
      onClose(reason);
    },
    onChipKey: props.onChipKey,
  };
}

/**
 * Attaches forms-dom's `attachCombobox` to a choice input's control once
 * per control, in a layout effect that detaches it, and hands it the
 * latest options after every render. The function it returns takes the
 * list from it at once, as the popup closes.
 */
export function useChoiceCombobox<V, D extends object>(
  props: ChoiceComboboxProps<V, D>,
): () => void {
  const { control, controller, enabled } = props;
  const combobox = useRef<AttachedCombobox | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    if (control === null || !enabled) {
      return undefined;
    }
    const attached = attachCombobox(
      control,
      controller,
      optionsOf(latest.current),
    );
    combobox.current = attached;
    return () => {
      attached.detach();
      combobox.current = null;
    };
  }, [control, controller, enabled]);
  useLayoutEffect(() => {
    combobox.current?.setOptions(optionsOf(props));
  });
  return useCallback(() => {
    combobox.current?.setOptions({
      ...optionsOf(latest.current),
      listbox: null,
      panel: null,
    });
  }, []);
}

/**
 * forms-dom's `createChoiceAnnouncer` on `root`, made in a layout effect
 * that destroys it, which announces each new `failure` of the source. The
 * getter it returns reads it, or `null` while there is none.
 */
export function useChoiceAnnouncer(
  root: HTMLElement | null,
  strings: FormsMessages,
  failure: object | null,
): () => ChoiceAnnouncer | null {
  const announcer = useRef<ChoiceAnnouncer | null>(null);
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const created = createChoiceAnnouncer(root, { messages: strings });
    announcer.current = created;
    return () => {
      announcer.current = null;
      created.destroy();
    };
  }, [root, strings]);
  useEffect(() => {
    if (failure !== null) {
      announcer.current?.announce(strings.optionsFailed);
    }
  }, [failure, strings]);
  return useCallback(() => announcer.current, []);
}
