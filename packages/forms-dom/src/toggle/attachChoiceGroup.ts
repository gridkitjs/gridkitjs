import {
  hasKey,
  toggleKey,
  valueKeys,
  type FieldController,
  type OptionKey,
} from "@gridkitjs/forms-core";
import { firstErrorText } from "../form/attachValidityCarrier";
import { writingDirection } from "../writingDirection";

/** What a renderer can change about a choice group while it is attached. */
export interface ChoiceGroupOptions {
  /** Refuses every change and stays focusable: a native input ignores `readonly`. */
  readonly readOnly: boolean;
}

/** How the group's inputs and its field's value relate. */
export interface ChoiceGroupAccess<K extends OptionKey, V> {
  /**
   * Checkboxes, each ticked on its own, for a value of several keys;
   * otherwise radios, one chosen.
   */
  readonly multiple: boolean;
  /** The key a native input stands for, or `null` for none. */
  readonly keyOf: (input: HTMLInputElement) => K | null;
  /** The keys a value holds. */
  readonly keys: (value: V | null) => readonly K[];
  /** The value holding `keys`, in their order. */
  readonly fromKeys: (keys: readonly K[]) => V | null;
}

export interface AttachedChoiceGroup {
  /** Replaces the options, from the next event on. */
  readonly setOptions: (options: ChoiceGroupOptions) => void;
  /**
   * Writes `checked` and the validity again: the renderer drew inputs
   * that were not there before.
   */
  readonly refresh: () => void;
  /** Removes every listener and clears the inputs' custom validity. */
  readonly detach: () => void;
}

const INPUTS = 'input[type="radio"], input[type="checkbox"]';

/**
 * Connects the native radios (one value) or checkboxes (several values)
 * inside `root` to a forms-core field controller holding their keys, as
 * `attachToggle` does for one checkbox: the controller decides what each
 * press means and the inputs show what it holds.
 *
 * - The browser's `click`, from a pointer, a label or <kbd>Space</kbd>,
 *   chooses the radio's key, or ticks or unticks the checkbox's, through
 *   `controller.pick` with `source` and `trigger` `"toggle"`. A press on
 *   the radio already chosen changes nothing.
 * - In a radio group the arrow keys move to the previous or next radio
 *   that is not disabled, wrapping at the ends, and choose it, as a native
 *   radio group does; ← and → follow the writing direction, which not
 *   every browser does on its own.
 * - With `readOnly` a click is prevented and the arrows only move focus.
 * - A `reset` of the inputs' form that nobody prevented resets the field,
 *   with `source: "api"`.
 *
 * After every change of the field it writes each input's `checked` and
 * holds the field's first error as the first input's custom validity, so
 * a plain `<form>` refuses to submit it. Focus entering and leaving the
 * group is the renderer's to tell the controller, since the group is
 * several controls.
 */
export function attachChoiceGroup<K extends OptionKey, V, D extends object>(
  root: HTMLElement,
  controller: FieldController<V, D, Event>,
  access: ChoiceGroupAccess<K, V>,
  initialOptions: ChoiceGroupOptions,
): AttachedChoiceGroup {
  let options = initialOptions;
  let attached = true;
  // The key whose `click` is coming: the change reports the key.
  let pressedKey: KeyboardEvent | null = null;
  const listeners = new AbortController();
  const { signal } = listeners;

  function inputs(): HTMLInputElement[] {
    return Array.from(root.querySelectorAll<HTMLInputElement>(INPUTS));
  }

  function inputOf(target: EventTarget | null): HTMLInputElement | null {
    return target instanceof HTMLInputElement &&
      target.matches(INPUTS) &&
      root.contains(target)
      ? target
      : null;
  }

  function render(): void {
    if (!attached) {
      return;
    }
    const held = access.keys(controller.getState().value);
    const validity = firstErrorText(controller.getMessages());
    inputs().forEach((input, index) => {
      const key = access.keyOf(input);
      input.checked = key !== null && hasKey(held, key);
      input.setCustomValidity(index === 0 ? validity : "");
    });
  }

  /** The value with `key` chosen, or `undefined` when nothing would change. */
  function nextValue(key: K): V | null | undefined {
    const held = access.keys(controller.getState().value);
    if (access.multiple) {
      return access.fromKeys(valueKeys(toggleKey(held, key)));
    }
    return held.length === 1 && hasKey(held, key)
      ? undefined
      : access.fromKeys([key]);
  }

  function choose(input: HTMLInputElement, nativeEvent: Event): void {
    const key = access.keyOf(input);
    const next = key === null ? undefined : nextValue(key);
    if (next !== undefined) {
      controller.pick(next, "toggle", "toggle", nativeEvent);
    }
    render();
  }

  function onClick(event: MouseEvent): void {
    const input = inputOf(event.target);
    if (input === null) {
      return;
    }
    const nativeEvent = pressedKey ?? event;
    pressedKey = null;
    if (options.readOnly) {
      event.preventDefault();
      return;
    }
    choose(input, nativeEvent);
  }

  function step(event: KeyboardEvent): -1 | 1 | null {
    const rtl = writingDirection(root) === "rtl";
    switch (event.key) {
      case "ArrowUp":
        return -1;
      case "ArrowDown":
        return 1;
      case "ArrowLeft":
        return rtl ? 1 : -1;
      case "ArrowRight":
        return rtl ? -1 : 1;
      default:
        return null;
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    const input = inputOf(event.target);
    pressedKey =
      input !== null && event.key === " " && !event.defaultPrevented
        ? event
        : null;
    if (
      input === null ||
      access.multiple ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    const by = step(event);
    if (by === null) {
      return;
    }
    event.preventDefault();
    const enabled = inputs().filter((candidate) => !candidate.disabled);
    const from = enabled.indexOf(input);
    const to = enabled.at((from + by) % enabled.length);
    if (to === undefined || to === input) {
      return;
    }
    to.focus();
    if (!options.readOnly) {
      choose(to, event);
    }
  }

  // On the document, so the app's own listeners have had their say first.
  function onReset(event: Event): void {
    const form = inputs()[0]?.form ?? null;
    if (event.defaultPrevented || form === null || event.target !== form) {
      return;
    }
    controller.reset();
    // The browser's reset, which follows this event, puts back this state.
    const held = access.keys(controller.getState().value);
    for (const input of inputs()) {
      const key = access.keyOf(input);
      input.defaultChecked = key !== null && hasKey(held, key);
    }
  }

  root.addEventListener("click", onClick, { signal });
  root.addEventListener("keydown", onKeyDown, { signal });
  root.addEventListener(
    "pointerdown",
    () => {
      pressedKey = null;
    },
    { signal },
  );
  root.addEventListener(
    "focusout",
    () => {
      pressedKey = null;
    },
    { signal },
  );
  root.ownerDocument.addEventListener("reset", onReset, { signal });
  const unsubscribe = controller.subscribe(render);
  render();

  return {
    setOptions: (next) => {
      options = next;
    },
    refresh: render,
    detach: () => {
      if (!attached) {
        return;
      }
      attached = false;
      listeners.abort();
      unsubscribe();
      for (const input of inputs()) {
        input.setCustomValidity("");
      }
    },
  };
}
