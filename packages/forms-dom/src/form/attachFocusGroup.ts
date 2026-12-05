export interface FocusGroupOptions {
  /**
   * Focus left the group: by Tab or Shift+Tab (`"tab"`), or any other way
   * (`"blur"`), the window losing focus included.
   */
  readonly onLeave: (by: "tab" | "blur", nativeEvent: FocusEvent) => void;
  /**
   * Whether `node`, outside the group's root, still counts as inside the
   * group: a popup the input opened, portalled to the body. Focus moving
   * there is not a leave; focus moving on from there to anywhere that is
   * neither the root nor inside is.
   */
  readonly isInside?: ((node: Node) => boolean) | undefined;
}

export interface AttachedFocusGroup {
  /** Replaces the options, from the next event on. */
  readonly setOptions: (options: FocusGroupOptions) => void;
  /** Removes every listener. */
  readonly detach: () => void;
}

/**
 * Tells focus moving between the controls inside `root` (the two ends of
 * a range) from focus leaving it, which a control's own blur cannot: a
 * `focusout` whose `relatedTarget` is outside `root`, or none, leaves the
 * group. A Tab that nothing prevented, pressed in the group just before,
 * makes it a leave by Tab.
 *
 * Focus moving to a node `isInside` names (a popup outside `root`) is not
 * a leave. While focus is out there, the group follows it on the document:
 * back into `root` it is home again, and anywhere else that is not inside
 * leaves the group.
 *
 * It holds whether the last key pressed in the group was such a Tab,
 * cleared by the next `focusout`, key or pointer press, and, while focus
 * is in a node `isInside` names, the document listeners that follow it.
 */
export function attachFocusGroup(
  root: HTMLElement,
  initialOptions: FocusGroupOptions,
): AttachedFocusGroup {
  let options = initialOptions;
  let tabbing = false;
  let away: AbortController | null = null;
  const listeners = new AbortController();
  const { signal } = listeners;

  const isInside = (node: Node): boolean =>
    root.contains(node) || options.isInside?.(node) === true;

  function comeHome(): void {
    away?.abort();
    away = null;
  }

  function onKeyDown(event: KeyboardEvent): void {
    tabbing = event.key === "Tab" && !event.defaultPrevented;
  }

  function onPointerDown(): void {
    tabbing = false;
  }

  /** Focus has gone to a node `isInside` names, outside `root`: follow it. */
  function goAway(): void {
    if (away !== null) {
      return;
    }
    away = new AbortController();
    const document = root.ownerDocument;
    document.addEventListener(
      "focusin",
      (event) => {
        const { target } = event;
        if (!(target instanceof Node)) {
          return;
        }
        if (root.contains(target)) {
          comeHome();
          return;
        }
        if (isInside(target)) {
          return;
        }
        const by = tabbing ? "tab" : "blur";
        tabbing = false;
        comeHome();
        options.onLeave(by, event);
      },
      { signal: away.signal },
    );
    // Keys and presses in the popup tell a Tab out of it from any other leave.
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.target instanceof Node && !root.contains(event.target)) {
          onKeyDown(event);
        }
      },
      { signal: away.signal },
    );
    document.addEventListener("pointerdown", onPointerDown, {
      signal: away.signal,
    });
  }

  root.addEventListener("keydown", onKeyDown, { signal });
  root.addEventListener("pointerdown", onPointerDown, { signal });
  root.addEventListener(
    "focusout",
    (event) => {
      const by = tabbing ? "tab" : "blur";
      tabbing = false;
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) {
        return;
      }
      if (next instanceof Node && isInside(next)) {
        goAway();
        return;
      }
      options.onLeave(by, event);
    },
    { signal },
  );

  return {
    setOptions: (next) => {
      options = next;
    },
    detach: () => {
      listeners.abort();
      comeHome();
    },
  };
}
