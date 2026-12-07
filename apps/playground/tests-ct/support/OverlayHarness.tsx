import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  attachOverlay,
  type OverlayDismissReason,
  type OverlayPlacement,
} from "@gridkitjs/dom";
import { attachDialog } from "@gridkitjs/forms-dom";

export interface OverlayHarnessProps {
  /** Where the anchor button sits; it is `position: fixed`, so this places it in the viewport. */
  anchorStyle?: CSSProperties | undefined;
  placement?: OverlayPlacement | undefined;
  gap?: number | undefined;
  /** Opens beside this point, in viewport coordinates, instead of beside the anchor. */
  point?: { x: number; y: number } | undefined;
  /**
   * The panel's `initialFocus`. An element cannot come from a spec, so
   * `"open-child"` stands for passing the panel's "Open child" button.
   */
  initialFocus?: "first" | "panel" | "none" | "open-child" | undefined;
  /** Passed as `trapFocus` to both the panel and the child above it. */
  trapFocus?: boolean | undefined;
  /** Gives the panel a `returnFocusFallback` naming the "Fallback" button. */
  withFallback?: boolean | undefined;
  /**
   * Which overlay is a modal dialog (`attachDialog`) in place of a popup:
   * the panel, drawn centred over a backdrop, or the child above it.
   */
  modal?: "panel" | "child" | undefined;
}

/** Covers the page behind a modal panel, as a dialog's backdrop does. */
const BACKDROP_STYLE: CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgb(0 0 0 / 0.3)",
};

/** A modal panel sits where `attachDialog` leaves it: here, the viewport's top right. */
const DIALOG_STYLE: CSSProperties = { position: "fixed", top: 80, right: 40 };

/**
 * `attachOverlay` wired up the way a renderer would: the anchor toggles a
 * panel rendered into `document.body`, attached in a layout effect and
 * detached when it closes. `onDismiss` is a function the overlay calls and
 * this component answers, which a callback passed from a spec cannot do, so
 * it lives here and writes the reason where a spec can read it.
 *
 * "Elsewhere" is a control outside the overlay to click or focus. The
 * anchor scroller is a scrolling element holding the anchor (which stays
 * where `anchorStyle` fixes it), and the scroller one elsewhere on the
 * page. "Open child" in the panel opens a second overlay above the first,
 * the way a submenu opens from a menu, and
 * "Close panel" in the child closes the panel, as a submenu item closes the
 * menu it came from. The child's open state lives here rather than in the
 * panel, so closing the panel leaves the child to the overlay stack to close.
 * A page-level Escape listener counts the Escapes that reach the page.
 * "Shrink" halves the panel's height, for its re-placement, and "Drop anchor"
 * takes the anchor out of the page while the panel stays open. "Fallback"
 * is where focus goes back to, with `withFallback`, once the anchor is gone.
 * With `modal`, the panel or the child is an `attachDialog` dialog instead,
 * the panel over a backdrop that covers the rest of the page.
 *
 * The anchor, "Elsewhere" and "Open child" have `tabIndex={0}`: WebKit, as
 * Safari does, focuses a button on a click only when it has a `tabindex`,
 * and the specs click them to put focus where they check it comes back to.
 */
export default function OverlayHarness({
  anchorStyle,
  placement,
  gap,
  point,
  initialFocus,
  trapFocus,
  withFallback,
  modal,
}: OverlayHarnessProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const fallbackRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const childAnchorRef = useRef<HTMLButtonElement>(null);
  const childRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [panelHeight, setPanelHeight] = useState(120);
  const [anchorDropped, setAnchorDropped] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [dismissed, setDismissed] = useState<OverlayDismissReason | null>(null);
  const [childDismissed, setChildDismissed] =
    useState<OverlayDismissReason | null>(null);
  const [pageEscapes, setPageEscapes] = useState(0);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setPageEscapes((count) => count + 1);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    const childAnchor = childAnchorRef.current;
    if (!open || anchor === null || panel === null || childAnchor === null) {
      return undefined;
    }
    const onDismiss = (reason: OverlayDismissReason): void => {
      setDismissed(reason);
      setOpen(false);
    };
    if (modal === "panel") {
      return attachDialog(panel, {
        initialFocus:
          initialFocus === "open-child" ? childAnchor : initialFocus,
        returnFocusFallback:
          withFallback === true ? () => fallbackRef.current : undefined,
        onDismiss,
      });
    }
    return attachOverlay(point ?? anchor, panel, {
      placement,
      gap,
      initialFocus: initialFocus === "open-child" ? childAnchor : initialFocus,
      trapFocus,
      returnFocusFallback:
        withFallback === true ? () => fallbackRef.current : undefined,
      onDismiss,
    });
  }, [
    open,
    point,
    placement,
    gap,
    initialFocus,
    trapFocus,
    withFallback,
    modal,
  ]);

  useLayoutEffect(() => {
    const anchor = childAnchorRef.current;
    const child = childRef.current;
    if (!childOpen || anchor === null || child === null) {
      return undefined;
    }
    const onDismiss = (reason: OverlayDismissReason): void => {
      setChildDismissed(reason);
      setChildOpen(false);
    };
    return modal === "child"
      ? attachDialog(child, { onDismiss })
      : attachOverlay(anchor, child, {
          placement: "right-start",
          trapFocus,
          onDismiss,
        });
  }, [childOpen, trapFocus, modal]);

  return (
    // Clear of every place the panel opens, so nothing here sits under it.
    <div style={{ paddingLeft: 400 }}>
      <div
        data-testid="anchor-scroller"
        style={{ height: 40, overflow: "auto" }}
      >
        <div style={{ height: 400 }} />
        {!anchorDropped && (
          <button
            ref={anchorRef}
            type="button"
            tabIndex={0}
            style={{ position: "fixed", top: 20, left: 20, ...anchorStyle }}
            onClick={() => {
              setOpen((current) => !current);
            }}
          >
            Anchor
          </button>
        )}
      </div>
      <button type="button" tabIndex={0}>
        Elsewhere
      </button>
      <button ref={fallbackRef} type="button">
        Fallback
      </button>
      <div data-testid="scroller" style={{ height: 40, overflow: "auto" }}>
        <div style={{ height: 400 }} />
      </div>
      <output data-testid="dismissed">{dismissed ?? "none"}</output>
      <output data-testid="child-dismissed">{childDismissed ?? "none"}</output>
      <output data-testid="page-escapes">{pageEscapes}</output>
      {open &&
        modal === "panel" &&
        createPortal(
          <div data-testid="backdrop" style={BACKDROP_STYLE} />,
          document.body,
        )}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Panel"
            aria-modal={modal === "panel" || undefined}
            style={{
              width: 200,
              height: panelHeight,
              background: "white",
              ...(modal === "panel" ? DIALOG_STYLE : null),
            }}
          >
            <button type="button">First</button>
            <div
              data-testid="panel-scroller"
              style={{ height: 40, overflow: "auto" }}
            >
              <div style={{ height: 400 }} />
            </div>
            <button
              ref={childAnchorRef}
              type="button"
              tabIndex={0}
              onClick={() => {
                setChildOpen(true);
              }}
            >
              Open child
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelHeight(60);
              }}
            >
              Shrink
            </button>
            <button
              type="button"
              onClick={() => {
                setAnchorDropped(true);
              }}
            >
              Drop anchor
            </button>
          </div>,
          document.body,
        )}
      {childOpen &&
        createPortal(
          <div
            ref={childRef}
            role="dialog"
            aria-label="Child"
            aria-modal={modal === "child" || undefined}
            style={{
              width: 150,
              height: 60,
              background: "white",
              ...(modal === "child" ? DIALOG_STYLE : null),
            }}
          >
            <button type="button">Child item</button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
              }}
            >
              Close panel
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
