/** What the stack needs of an attached overlay. */
export interface StackedOverlay {
  readonly panel: HTMLElement;
  /** Escape was pressed while this was the topmost overlay. */
  readonly onEscape: () => void;
  /** An overlay below this one detached, so this one has to go too. */
  readonly onParentDetached: () => void;
}

/** The stack and the one Escape listener that serves it. */
interface OverlayStack {
  /**
   * Every attached overlay, in the order it attached: a submenu opened from
   * a menu sits above it.
   */
  readonly overlays: StackedOverlay[];
  readonly onKeyDown: (event: KeyboardEvent) => void;
}

const STACK_KEY = Symbol.for("@gridkitjs/overlay-stack");

/*
 * One listener for the whole stack, on `window` in the capture phase: the
 * first place a key event reaches, so neither React's root listener nor a
 * page's own Escape handler hears an Escape the topmost overlay took. An
 * Escape that ends an IME composition is the input method's, not ours.
 */
function createStack(): OverlayStack {
  const overlays: StackedOverlay[] = [];
  return {
    overlays,
    onKeyDown: (event) => {
      const topmost = overlays.at(-1);
      if (
        event.key !== "Escape" ||
        event.isComposing ||
        topmost === undefined
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      topmost.onEscape();
    },
  };
}

/**
 * The page's one stack, made on first use. On `globalThis` because overlays
 * from separately bundled packages must nest.
 */
function pageStack(): OverlayStack {
  const holder = globalThis as Partial<Record<symbol, OverlayStack>>;
  const stack = holder[STACK_KEY] ?? createStack();
  holder[STACK_KEY] = stack;
  return stack;
}

/** Puts `overlay` on top of the stack. */
export function pushOverlay(overlay: StackedOverlay): void {
  const { overlays, onKeyDown } = pageStack();
  if (overlays.length === 0) {
    window.addEventListener("keydown", onKeyDown, true);
  }
  overlays.push(overlay);
}

/**
 * Takes `overlay` off the stack, and every overlay above it with it — each
 * told through `onParentDetached`, topmost first, so a submenu never outlives
 * the menu it opened from. Does nothing for an overlay no longer on it.
 */
export function removeOverlay(overlay: StackedOverlay): void {
  const { overlays, onKeyDown } = pageStack();
  const index = overlays.indexOf(overlay);
  if (index === -1) {
    return;
  }
  const above = overlays.splice(index).slice(1).reverse();
  for (const child of above) {
    child.onParentDetached();
  }
  if (overlays.length === 0) {
    window.removeEventListener("keydown", onKeyDown, true);
  }
}

/** Whether `target` is inside an overlay that sits above `overlay`. */
export function isInsideOverlayAbove(
  overlay: StackedOverlay,
  target: Node,
): boolean {
  const { overlays } = pageStack();
  const index = overlays.indexOf(overlay);
  return (
    index !== -1 &&
    overlays.slice(index + 1).some((above) => above.panel.contains(target))
  );
}
