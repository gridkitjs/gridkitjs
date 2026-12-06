export interface OverflowCountOptions {
  /** The selector of the items counted, inside the container: the chips. */
  readonly items: string;
  /**
   * The selector of the element kept at the end of the line when not every
   * item fits ("+3"), inside the container; its width is kept free.
   * `null` for none.
   */
  readonly reserve: string | null;
  /** Called with how many items fit on the line now, and again whenever that changes. */
  readonly onCount: (count: number) => void;
}

export interface AttachedOverflowCount {
  /** Stops watching. */
  readonly detach: () => void;
}

function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Counts how many of the items in `container`, in order, fit on its one
 * line with its column gap between them: every one when all fit, else as
 * many as leave room for the reserve element after them. What chips show
 * before "+3 more". It measures every item, so the renderer keeps the ones
 * it hides in the page and out of the line (`position: absolute` and
 * `visibility: hidden`), at their own width.
 *
 * It recounts whenever the container, an item or the reserve changes
 * width (a `ResizeObserver`) and as items come and go (a
 * `MutationObserver`), and calls `onCount` only when the count changes.
 * It holds both observers and the last count; `detach` disconnects them.
 */
export function attachOverflowCount(
  container: HTMLElement,
  { items, reserve, onCount }: OverflowCountOptions,
): AttachedOverflowCount {
  let count: number | null = null;
  const watched = new Set<Element>();

  function measure(): void {
    const style = getComputedStyle(container);
    const gap = pixels(style.columnGap);
    const room =
      container.clientWidth -
      pixels(style.paddingInlineStart) -
      pixels(style.paddingInlineEnd);
    const widths = Array.from(
      container.querySelectorAll(items),
      (item) => item.getBoundingClientRect().width,
    );
    const all = widths.reduce(
      (sum, width, index) => sum + width + (index > 0 ? gap : 0),
      0,
    );
    let next = widths.length;
    if (all > room) {
      const kept = reserve === null ? null : container.querySelector(reserve);
      const free =
        room - (kept === null ? 0 : kept.getBoundingClientRect().width + gap);
      let used = 0;
      next = 0;
      for (const width of widths) {
        const after = used + (next > 0 ? gap : 0) + width;
        if (after > free) {
          break;
        }
        used = after;
        next += 1;
      }
    }
    if (next !== count) {
      count = next;
      onCount(next);
    }
  }

  const sizes = new ResizeObserver(measure);

  /** Watches the container, every item and the reserve, as they are now. */
  function watch(): void {
    const now = new Set<Element>([
      container,
      ...container.querySelectorAll(items),
      ...(reserve === null ? [] : container.querySelectorAll(reserve)),
    ]);
    for (const element of watched) {
      if (!now.has(element)) {
        sizes.unobserve(element);
        watched.delete(element);
      }
    }
    for (const element of now) {
      if (!watched.has(element)) {
        sizes.observe(element);
        watched.add(element);
      }
    }
  }

  const changes = new MutationObserver(() => {
    watch();
    measure();
  });
  changes.observe(container, { childList: true, subtree: true });
  watch();
  measure();

  return {
    detach: () => {
      sizes.disconnect();
      changes.disconnect();
      watched.clear();
    },
  };
}
