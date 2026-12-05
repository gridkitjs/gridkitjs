export interface FitCountOptions {
  /** The most items wanted side by side. */
  readonly max: number;
  /** Called with the count now, and again whenever it changes. */
  readonly onCount: (count: number) => void;
}

export interface AttachedFitCount {
  /** Stops watching. */
  readonly detach: () => void;
}

function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Counts how many items as wide as `root`'s first child fit side by side
 * in the element around `root`, `root`'s column gap between them, from 1
 * to `max`: how many months a range calendar shows. It recounts whenever
 * that element or the item changes width (a `ResizeObserver`), and calls
 * `onCount` only when the count changes.
 *
 * It holds the observer and the last count; `detach` disconnects it.
 */
export function attachFitCount(
  root: HTMLElement,
  { max, onCount }: FitCountOptions,
): AttachedFitCount {
  let count: number | null = null;
  const container = root.parentElement;

  function measure(): void {
    const item = root.firstElementChild;
    if (container === null || !(item instanceof HTMLElement)) {
      return;
    }
    const gap = pixels(getComputedStyle(root).columnGap);
    const room = container.clientWidth;
    const width = item.offsetWidth;
    const fits = width === 0 ? max : Math.floor((room + gap) / (width + gap));
    const next = Math.min(Math.max(fits, 1), max);
    if (next !== count) {
      count = next;
      onCount(next);
    }
  }

  const observer = new ResizeObserver(measure);
  if (container !== null) {
    observer.observe(container);
  }
  if (root.firstElementChild !== null) {
    observer.observe(root.firstElementChild);
  }
  measure();

  return {
    detach: () => {
      observer.disconnect();
    },
  };
}
