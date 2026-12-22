import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { createLiveAnnouncer, type LiveAnnouncer } from "@gridkitjs/dom";

/**
 * How long an announcement keeps the live region to itself, in milliseconds.
 * The region holds one text at a time, and a screen reader never reads one
 * replaced moments after it was written.
 */
const HOLD_MS = 500;

export interface GridAnnouncer {
  /** Announces `text` at once, in place of whatever the region holds. */
  readonly announce: (text: string) => void;
  /**
   * Announces `text` once the last announcement has had its time: at once
   * when that has passed. The returned function cancels one still waiting.
   */
  readonly announceAfterLast: (text: string) => () => void;
}

/**
 * The grid's live region, added as the last child of `containerRef`'s element
 * once it mounts. `@gridkitjs/dom` owns the element, so React never renders
 * it and an announcement re-renders nothing.
 *
 * A layout effect, so the region is in place from the first paint — where it
 * was when React rendered it. Both returned functions keep their identity
 * for the grid's whole life.
 */
export default function useLiveAnnouncer(
  containerRef: RefObject<HTMLElement | null>,
): GridAnnouncer {
  const announcer = useRef<LiveAnnouncer | null>(null);
  const lastAnnouncedAt = useRef(-Infinity);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return undefined;
    }
    const created = createLiveAnnouncer(container);
    announcer.current = created;
    return () => {
      created.destroy();
      announcer.current = null;
    };
  }, [containerRef]);

  const announce = useCallback((text: string) => {
    lastAnnouncedAt.current = performance.now();
    announcer.current?.announce(text);
  }, []);

  const announceAfterLast = useCallback(
    (text: string) => {
      let timer: number | undefined;
      function announceOrWait(): void {
        const wait = lastAnnouncedAt.current + HOLD_MS - performance.now();
        if (wait > 0) {
          timer = window.setTimeout(announceOrWait, wait);
        } else {
          announce(text);
        }
      }
      announceOrWait();
      return () => {
        window.clearTimeout(timer);
      };
    },
    [announce],
  );

  return { announce, announceAfterLast };
}
