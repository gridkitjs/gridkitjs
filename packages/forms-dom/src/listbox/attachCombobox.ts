import type {
  FieldController,
  PopupCloseReason,
  PopupOpenReason,
} from "@gridkitjs/forms-core";
import { writingDirection } from "../writingDirection";
import type { AttachedListbox } from "./attachListbox";

/**
 * What `attachCombobox` asks of the field: a select-only control has no
 * text pipeline, so it starts, commits, ends and reverts the edit itself.
 */
export type ComboboxController<V, D extends object> = Pick<
  FieldController<V, D, Event>,
  "focus" | "blur" | "commit" | "revert"
>;

/** What a renderer can change about a combobox while it is attached. */
export interface ComboboxOptions {
  /** The open popup's listbox, attached in `"active-descendant"` mode; `null` while closed. */
  readonly listbox: AttachedListbox | null;
  /**
   * The popup panel while open, so a press in it leaves focus in the
   * control, and focus moving into it (a grid of rows that takes focus)
   * leaves the popup open.
   */
  readonly panel: HTMLElement | null;
  /**
   * A text box (a searchable select, an autocomplete, a tag input), which
   * `attachTextInput` drives and keeps its typing, Home, End and Space; or
   * a select-only button, whose keys all go to the list.
   */
  readonly editable: boolean;
  /**
   * Whether the combobox calls the controller's `focus`, `blur`,
   * `commit` and `revert` itself: a control no text pipeline drives, as a
   * select-only button, or a search box whose text is only a query (a select
   * with several values, whose chips hold its value). Default `!editable`.
   */
  readonly drivesField?: boolean | undefined;
  /**
   * Focus moving to an element this accepts stays in the field (a chip's
   * remove button): the popup closes, but the field is not left.
   */
  readonly isInside?: ((element: Element) => boolean) | undefined;
  /** Several values: Shift with the arrows and Ctrl+A reach a select-only list. */
  readonly multiple: boolean;
  /** Tab with the popup open chooses the active row, with one value. */
  readonly tabChooses: boolean;
  /** Nothing opens the popup. */
  readonly readOnly: boolean;
  /**
   * Whether F4 opens and closes the popup. False leaves F4 to the
   * control's own handlers, open or closed: a lookup's F4 opens its
   * dialog. Default true.
   */
  readonly openOnF4?: boolean | undefined;
  /**
   * Whether there is a popup at all. Without one (a tag input with no
   * suggestions) the control is a plain text box: nothing opens, and no
   * `aria-expanded`, `aria-controls` or `aria-activedescendant` is
   * written. Default true.
   */
  readonly popup?: boolean | undefined;
  readonly onOpenRequest: (reason: PopupOpenReason, nativeEvent: Event) => void;
  readonly onCloseRequest: (
    reason: PopupCloseReason,
    nativeEvent: Event,
  ) => void;
  /**
   * The chips before the text: the key toward them (←, or → right to left)
   * at the start of the text, or Backspace with no text.
   */
  readonly onChipKey?:
    | ((key: "previous" | "remove-last", nativeEvent: KeyboardEvent) => void)
    | undefined;
}

export interface AttachedCombobox {
  /** Replaces the options: the latest listbox and panel, after each open and close. */
  readonly setOptions: (options: ComboboxOptions) => void;
  /**
   * Removes every listener and the `aria-controls` and
   * `aria-activedescendant` it wrote. The controller is left as it is.
   */
  readonly detach: () => void;
}

/** Keys that open a closed popup from any combobox. */
const OPEN_KEYS = new Set(["ArrowDown", "ArrowUp", "F4"]);

/** Keys that also open a closed select-only popup. */
const SELECT_ONLY_OPEN_KEYS = new Set(["Enter", " ", "Home", "End"]);

function hasFocus(control: HTMLElement): boolean {
  const root = control.getRootNode();
  return (
    (root instanceof Document || root instanceof ShadowRoot) &&
    root.activeElement === control
  );
}

/**
 * `keyCode` is deprecated, but 229 is the only sign WebKit gives that the
 * Enter ending a composition went to the input method: it fires that
 * keydown after `compositionend`, with `isComposing` false.
 */
interface LegacyKeyboardEvent {
  readonly keyCode: number;
}

function isComposing(event: KeyboardEvent): boolean {
  const legacy: LegacyKeyboardEvent = event;
  return event.isComposing || legacy.keyCode === 229;
}

function isPrintable(event: KeyboardEvent): boolean {
  return (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    Array.from(event.key).length === 1
  );
}

/** The text box's caret is at its very start, with nothing selected. */
function caretAtStart(control: HTMLElement): boolean {
  return (
    (control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement) &&
    control.selectionStart === 0 &&
    control.selectionEnd === 0
  );
}

function textOf(control: HTMLElement): string {
  return control instanceof HTMLInputElement ||
    control instanceof HTMLTextAreaElement
    ? control.value
    : "";
}

/**
 * Makes `control`, a `role="combobox"` the renderer drew (a text box or a
 * select-only button), drive the popup listbox of the WAI-ARIA combobox:
 * focus stays in the control, and its keys open the popup, move the list's
 * active row and choose.
 *
 * - Closed, ↓, ↑, F4 and Alt+↓ ask to open it (`"keyboard"`); a
 *   select-only control also opens on Enter, Space, Home and End, and on a
 *   printable key (`"typing"`), which goes on to the list's type-ahead
 *   once it is open. A text box opens as it is typed in (`"typing"`), and
 *   either opens on a press (`"button"`).
 * - Open, the keys go to `listbox.handleKey`: in a text box only ↓, ↑,
 *   PageDown, PageUp and Enter (Home and End move the caret and clear the
 *   active row, as the WAI-ARIA editable combobox does). Escape asks to
 *   close (`"escape"`), F4 and Alt+↑ too (`"button"`), and so does a press
 *   on a select-only control. With `openOnF4` false, F4 is left alone
 *   whether open or closed. Tab leaves, choosing the active row first
 *   with `tabChooses`, and asks to close (`"blur"`), as leaving does.
 * - Keys an input method is using are left alone.
 * - It listens in the capture phase, so a key it takes is prevented before
 *   `attachTextInput` sees it and skips it.
 * - A select-only control calls the controller's `focus` and `blur`,
 *   commits on Tab (staying when the commit is refused), and reverts on
 *   Escape while closed; so does a search box with `drivesField`, which
 *   also commits on Enter while closed. Another text box leaves those to
 *   `attachTextInput`. Focus moving to an element `isInside` accepts
 *   closes the popup without leaving the field; focus moving into the
 *   popup's panel leaves it open.
 * - It prevents `mousedown` on the panel, which keeps focus in the control
 *   and still lets the click through (WebKit sends no click after a tap
 *   whose `pointerdown` was prevented).
 *
 * It writes `aria-expanded`, `aria-controls` (the listbox's `id`) and
 * `aria-activedescendant` (the active row's `id` while it is mounted) on
 * the control.
 */
export function attachCombobox<V, D extends object>(
  control: HTMLElement,
  controller: ComboboxController<V, D>,
  initialOptions: ComboboxOptions,
): AttachedCombobox {
  let options = initialOptions;
  let attached = true;
  /**
   * Printable keys typed on a closed select-only control, for the list's
   * type-ahead once the popup they opened has its list.
   */
  let pendingKeys: KeyboardEvent[] = [];
  let unsubscribe: (() => void) | null = null;
  let panelEvents: AbortController | null = null;
  const events = new AbortController();
  const { signal } = events;

  const isOpen = (): boolean => options.listbox !== null;
  const drivesField = (): boolean => options.drivesField ?? !options.editable;
  const takesF4 = (): boolean => options.openOnF4 ?? true;

  function writeAria(): void {
    if (!attached) {
      return;
    }
    if (options.popup === false) {
      control.removeAttribute("aria-expanded");
      control.removeAttribute("aria-controls");
      control.removeAttribute("aria-activedescendant");
      return;
    }
    const { listbox } = options;
    control.setAttribute("aria-expanded", String(listbox !== null));
    const listId = listbox?.element.id ?? "";
    if (listId === "") {
      control.removeAttribute("aria-controls");
    } else {
      control.setAttribute("aria-controls", listId);
    }
    const activeId = listbox?.activeId() ?? null;
    if (activeId === null) {
      control.removeAttribute("aria-activedescendant");
    } else {
      control.setAttribute("aria-activedescendant", activeId);
    }
  }

  function connect(
    next: ComboboxOptions,
    previous: ComboboxOptions | null,
  ): void {
    if (next.listbox !== previous?.listbox) {
      unsubscribe?.();
      unsubscribe = next.listbox?.subscribe(writeAria) ?? null;
    }
    if (next.panel !== previous?.panel) {
      panelEvents?.abort();
      panelEvents = null;
      if (next.panel !== null) {
        panelEvents = new AbortController();
        next.panel.addEventListener(
          "mousedown",
          (event) => {
            event.preventDefault();
          },
          { signal: panelEvents.signal },
        );
      }
    }
  }

  function requestOpen(reason: PopupOpenReason, event: Event): void {
    if (!options.readOnly && options.popup !== false) {
      options.onOpenRequest(reason, event);
    }
  }

  /** Hands the keys that opened the popup to the list, once there is one. */
  function forwardPendingKeys(): void {
    const { listbox } = options;
    if (listbox === null) {
      return;
    }
    const keys = pendingKeys;
    pendingKeys = [];
    for (const key of keys) {
      listbox.handleKey(key);
    }
  }

  function onChipKey(event: KeyboardEvent): boolean {
    const { onChipKey: handler } = options;
    if (
      handler === undefined ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return false;
    }
    const previousKey =
      writingDirection(control) === "rtl" ? "ArrowRight" : "ArrowLeft";
    if (
      event.key === previousKey &&
      !event.shiftKey &&
      (!options.editable || caretAtStart(control))
    ) {
      handler("previous", event);
      return true;
    }
    if (event.key === "Backspace" && textOf(control) === "") {
      handler("remove-last", event);
      return true;
    }
    return false;
  }

  function onClosedKey(event: KeyboardEvent): boolean {
    const { editable } = options;
    if (event.key === "Escape") {
      return drivesField() && controller.revert(event);
    }
    if (event.ctrlKey || event.metaKey) {
      return false;
    }
    if (
      (OPEN_KEYS.has(event.key) &&
        (event.key !== "F4" || takesF4()) &&
        (!event.altKey || event.key === "ArrowDown")) ||
      (!editable && !event.altKey && SELECT_ONLY_OPEN_KEYS.has(event.key))
    ) {
      requestOpen("keyboard", event);
      return true;
    }
    // A search box no text pipeline drives commits on Enter here instead.
    if (
      editable &&
      drivesField() &&
      event.key === "Enter" &&
      !event.altKey &&
      !event.shiftKey
    ) {
      controller.commit("enter", event);
      return true;
    }
    if (!editable && isPrintable(event) && !options.readOnly) {
      pendingKeys.push(event);
      requestOpen("typing", event);
      forwardPendingKeys();
      return true;
    }
    return onChipKey(event);
  }

  /** Keys a select-only list takes but a text box keeps. */
  function textBoxKeeps(event: KeyboardEvent): boolean {
    return (
      event.key === "Home" ||
      event.key === "End" ||
      event.key === " " ||
      isPrintable(event) ||
      ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") ||
      (event.shiftKey && (event.key === "ArrowDown" || event.key === "ArrowUp"))
    );
  }

  function onOpenKey(event: KeyboardEvent, listbox: AttachedListbox): boolean {
    switch (event.key) {
      case "Escape":
        options.onCloseRequest("escape", event);
        return true;
      case "F4":
        if (!takesF4()) {
          return false;
        }
        options.onCloseRequest("button", event);
        return true;
    }
    if (event.altKey) {
      if (event.key === "ArrowUp") {
        options.onCloseRequest("button", event);
        return true;
      }
      return false;
    }
    if (options.editable && textBoxKeeps(event)) {
      if (event.key === "Home" || event.key === "End") {
        listbox.activate(null, "keyboard");
      }
      return false;
    }
    if (listbox.handleKey(event)) {
      return true;
    }
    return onChipKey(event);
  }

  /** Tab always leaves; it is prevented only when a select-only commit is refused. */
  function onTab(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const { listbox } = options;
    if (
      listbox !== null &&
      options.tabChooses &&
      !options.multiple &&
      !event.shiftKey
    ) {
      listbox.chooseActive(event);
    }
    // A choice may have closed the popup already.
    if (isOpen()) {
      options.onCloseRequest("blur", event);
    }
    // A control no text pipeline drives commits here, as the pipeline does
    // for a text box, so leaving does not commit again.
    if (drivesField() && controller.commit("tab", event).kind === "refused") {
      event.preventDefault();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isComposing(event)) {
      return;
    }
    if (event.key === "Tab") {
      onTab(event);
      return;
    }
    const { listbox } = options;
    const taken =
      listbox === null ? onClosedKey(event) : onOpenKey(event, listbox);
    if (taken) {
      event.preventDefault();
    }
  }

  function onInput(event: Event): void {
    if (options.editable && !isOpen()) {
      requestOpen("typing", event);
    }
  }

  function onClick(event: MouseEvent): void {
    if (!isOpen()) {
      requestOpen("button", event);
    } else if (!options.editable) {
      options.onCloseRequest("button", event);
    }
  }

  function onFocus(event: FocusEvent): void {
    if (drivesField()) {
      controller.focus(event);
    }
  }

  function onBlur(event: FocusEvent): void {
    pendingKeys = [];
    const to = event.relatedTarget;
    // A popup that takes focus itself (a grid of rows) stays open for it.
    const intoPanel =
      to instanceof Node && options.panel?.contains(to) === true;
    if (isOpen() && !intoPanel) {
      options.onCloseRequest("blur", event);
    }
    const staying = to instanceof Element && (options.isInside?.(to) ?? false);
    if (drivesField() && !staying) {
      controller.blur(event);
    }
  }

  control.addEventListener("keydown", onKeyDown, { signal, capture: true });
  control.addEventListener("input", onInput, { signal });
  control.addEventListener("click", onClick, { signal });
  control.addEventListener("focus", onFocus, { signal });
  control.addEventListener("blur", onBlur, { signal });
  connect(options, null);
  writeAria();

  // A control focused before it was attached (`autofocus`) starts its edit now.
  if (drivesField() && hasFocus(control)) {
    controller.focus(null);
  }

  return {
    setOptions(next) {
      if (!attached) {
        return;
      }
      const previous = options;
      options = next;
      connect(next, previous);
      if (previous.listbox !== null && next.listbox === null) {
        pendingKeys = [];
      }
      writeAria();
      forwardPendingKeys();
    },
    detach() {
      if (!attached) {
        return;
      }
      attached = false;
      events.abort();
      panelEvents?.abort();
      unsubscribe?.();
      pendingKeys = [];
      control.removeAttribute("aria-controls");
      control.removeAttribute("aria-activedescendant");
    },
  };
}
