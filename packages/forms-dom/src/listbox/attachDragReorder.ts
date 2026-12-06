/** A drag under way: the row dragged, and the row it would land before. */
export interface DragReorderPlace {
  readonly from: number;
  /** A row's index; one past the last row for the end of the list. */
  readonly before: number;
}

export interface DragReorderOptions {
  /** Whether a press may start a drag: off while the list is read-only or disabled. */
  readonly enabled: boolean;
  /** Where the drag would drop, as it moves; `null` as it ends either way. */
  readonly onDragChange: (place: DragReorderPlace | null) => void;
  /** The drag was let go over the list. */
  readonly onDrop: (place: DragReorderPlace, nativeEvent: PointerEvent) => void;
}

export interface AttachedDragReorder {
  /** Replaces the options, from the next event on. */
  readonly setOptions: (options: DragReorderOptions) => void;
  /** Ends a drag under way, dropping nothing, and removes every listener. */
  readonly detach: () => void;
}

/**
 * Where a drag of a row is:
 *
 * - `idle`: no press.
 * - `pressed`: a row pressed, the pointer not yet moved far enough to drag.
 * - `dragging`: the row follows the pointer, which the list has captured.
 * - `detached`: every listener is gone.
 *
 * `dragging` holds the pointer's capture, which every way out of it
 * releases.
 */
export type DragReorderState =
  | { readonly kind: "idle" }
  | {
      readonly kind: "pressed";
      readonly pointerId: number;
      readonly from: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly kind: "dragging";
      readonly pointerId: number;
      readonly from: number;
      readonly before: number;
    }
  | { readonly kind: "detached" };

const IDLE: DragReorderState = { kind: "idle" };

const ROW_ATTRIBUTE = "data-gridkit-forms-row";

/** How far, in CSS pixels, a press moves before it becomes a drag. */
const DRAG_THRESHOLD = 4;

/** How close to the list's top or bottom edge a drag scrolls it. */
const SCROLL_EDGE = 24;
const SCROLL_STEP = 8;

function rowIndex(row: Element): number {
  return Number(row.getAttribute(ROW_ATTRIBUTE));
}

/**
 * Lets a mouse or a pen drag the rows of `list`, a listbox whose rows
 * carry `data-gridkit-forms-row`, to a new place: a press on a row that
 * moves a few pixels starts a drag, the list captures the pointer, and
 * `onDragChange` tells the renderer where the row would land so it can
 * draw the gap; near the list's top or bottom edge the drag scrolls it.
 * Letting go over the list calls `onDrop`; letting go elsewhere, Escape,
 * a cancelled pointer or lost capture drop nothing. The `click` that
 * follows a drag is swallowed, so it does not choose a row.
 *
 * Touch is left alone: a finger scrolls the list, and the renderer offers
 * buttons for the same moves. A press with Shift, Ctrl or Cmd is a
 * listbox's range or toggle, never a drag.
 */
export function attachDragReorder(
  list: HTMLElement,
  initialOptions: DragReorderOptions,
): AttachedDragReorder {
  let options = initialOptions;
  let state: DragReorderState = IDLE;
  /** A drag just ended: the click its release makes chooses nothing. */
  let swallowClick = false;
  const listeners = new AbortController();
  const { signal } = listeners;

  /** Leaves the current state for `next`, releasing a drag's capture. */
  function release(next: DragReorderState): void {
    if (state.kind === "detached") {
      return;
    }
    const previous = state;
    state = next;
    if (previous.kind === "dragging") {
      if (list.hasPointerCapture(previous.pointerId)) {
        list.releasePointerCapture(previous.pointerId);
      }
      options.onDragChange(null);
    }
  }

  /** The row the pointer at `clientY` would drop before, among the rows mounted. */
  function dropBefore(clientY: number): number {
    const rows = Array.from(list.querySelectorAll(`[${ROW_ATTRIBUTE}]`));
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (clientY < box.top + box.height / 2) {
        return rowIndex(row);
      }
    }
    const last = rows.at(-1);
    return last === undefined ? 0 : rowIndex(last) + 1;
  }

  function scrollNearEdge(clientY: number): void {
    const box = list.getBoundingClientRect();
    if (clientY < box.top + SCROLL_EDGE) {
      list.scrollTop -= SCROLL_STEP;
    } else if (clientY > box.bottom - SCROLL_EDGE) {
      list.scrollTop += SCROLL_STEP;
    }
  }

  function onPointerDown(event: PointerEvent): void {
    swallowClick = false;
    const row =
      event.target instanceof Element
        ? event.target.closest(`[${ROW_ATTRIBUTE}]`)
        : null;
    if (
      state.kind !== "idle" ||
      !options.enabled ||
      row === null ||
      !list.contains(row) ||
      event.pointerType === "touch" ||
      event.button !== 0 ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    state = {
      kind: "pressed",
      pointerId: event.pointerId,
      from: rowIndex(row),
      x: event.clientX,
      y: event.clientY,
    };
  }

  function onPointerMove(event: PointerEvent): void {
    if (
      (state.kind !== "pressed" && state.kind !== "dragging") ||
      event.pointerId !== state.pointerId
    ) {
      return;
    }
    if (state.kind === "pressed") {
      if (
        Math.hypot(event.clientX - state.x, event.clientY - state.y) <
        DRAG_THRESHOLD
      ) {
        return;
      }
      try {
        list.setPointerCapture(event.pointerId);
      } catch {
        // A pointer the browser has already let go of cannot be captured.
        release(IDLE);
        return;
      }
    }
    // The press's text selection would grow as the pointer moves.
    event.preventDefault();
    scrollNearEdge(event.clientY);
    const before = dropBefore(event.clientY);
    if (state.kind === "dragging" && state.before === before) {
      return;
    }
    state = {
      kind: "dragging",
      pointerId: state.pointerId,
      from: state.from,
      before,
    };
    options.onDragChange({ from: state.from, before });
  }

  function onPointerUp(event: PointerEvent): void {
    if (
      (state.kind !== "pressed" && state.kind !== "dragging") ||
      event.pointerId !== state.pointerId
    ) {
      return;
    }
    const ended = state;
    release(IDLE);
    if (ended.kind !== "dragging") {
      return;
    }
    swallowClick = true;
    const box = list.getBoundingClientRect();
    if (
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom
    ) {
      options.onDrop({ from: ended.from, before: ended.before }, event);
    }
  }

  function onPointerEnd(event: PointerEvent): void {
    if (
      (state.kind === "pressed" || state.kind === "dragging") &&
      event.pointerId === state.pointerId
    ) {
      release(IDLE);
    }
  }

  function onClick(event: MouseEvent): void {
    if (swallowClick) {
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape" && state.kind === "dragging") {
      event.preventDefault();
      release(IDLE);
    }
  }

  list.addEventListener("pointerdown", onPointerDown, { signal });
  list.addEventListener("pointermove", onPointerMove, { signal });
  list.addEventListener("pointerup", onPointerUp, { signal });
  list.addEventListener("pointercancel", onPointerEnd, { signal });
  list.addEventListener("lostpointercapture", onPointerEnd, { signal });
  // Before the listbox's own click listener on the list.
  list.addEventListener("click", onClick, { signal, capture: true });
  list.ownerDocument.addEventListener("keydown", onKeyDown, {
    signal,
    capture: true,
  });

  return {
    setOptions: (next) => {
      options = next;
      if (!next.enabled) {
        release(IDLE);
      }
    },
    detach: () => {
      release({ kind: "detached" });
      listeners.abort();
    },
  };
}
