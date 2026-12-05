import { attachOverlay, writingDirection } from "@gridkitjs/forms-dom";
import { useLayoutEffect, useReducer, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { colorSchemeOf, type PickerScope } from "../picker/usePickerPopup";
import { classNames } from "./parts";

/**
 * Where a field's help is: `closed`; `opening`, its panel drawn with the
 * live region in it still empty; `open`, the text in that region. The text
 * goes in a frame after the region appears, because a screen reader reads
 * what changes in a live region, not what it held as it appeared.
 */
type HelpState =
  | { readonly kind: "closed" }
  | { readonly kind: "opening"; readonly scope: PickerScope }
  | { readonly kind: "open"; readonly scope: PickerScope };

type HelpAction =
  | { readonly type: "open"; readonly scope: PickerScope }
  | { readonly type: "fill" }
  | { readonly type: "close" };

const CLOSED: HelpState = { kind: "closed" };

function helpReducer(state: HelpState, action: HelpAction): HelpState {
  switch (action.type) {
    case "open":
      return state.kind === "closed"
        ? { kind: "opening", scope: action.scope }
        : state;
    case "fill":
      return state.kind === "opening"
        ? { kind: "open", scope: state.scope }
        : state;
    case "close":
      return CLOSED;
  }
}

/** The space between the button and the panel, for its shadow. */
const ANCHOR_GAP = 4;

function HelpIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </svg>
  );
}

/**
 * A field's help toggletip: a button after the label, outside the
 * `<label>` so it never joins the control's name, that shows `help` in a
 * small panel beside it. The panel is portalled into `document.body`, so
 * no scrolling ancestor clips it, in the button's colour scheme and `dir`,
 * and its text sits in a `role="status"` region, read out as it opens
 * while focus stays on the button. Pressing the button again, Escape, a
 * press outside or focus leaving closes it, through forms-dom's
 * `attachOverlay`.
 */
export function FieldHelp({
  id,
  label,
  describedBy,
  help,
}: {
  /** The panel's id. */
  readonly id: string;
  /** The button's accessible name. */
  readonly label: string;
  /** The field label's id, read after the button's name. */
  readonly describedBy: string | undefined;
  readonly help: ReactNode;
}) {
  const [state, dispatch] = useReducer(helpReducer, CLOSED);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (button === null || panel === null) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      dispatch({ type: "fill" });
    });
    const detach = attachOverlay(button, panel, {
      placement: "bottom-start",
      gap: ANCHOR_GAP,
      initialFocus: "none",
      // Focus never enters the panel, so it has nothing to give back, and
      // closing as focus leaves the button must not pull it back there.
      returnFocusTo: null,
      onDismiss: () => {
        dispatch({ type: "close" });
      },
    });
    return () => {
      cancelAnimationFrame(frame);
      detach();
    };
  }, [button, panel]);

  const opened = state.kind !== "closed";
  return (
    <>
      <button
        ref={setButton}
        type="button"
        className={classNames(
          "gridkit-forms-field-help-button",
          opened && "is-open",
        )}
        aria-label={label}
        aria-describedby={describedBy}
        aria-expanded={opened}
        aria-controls={opened ? id : undefined}
        onClick={(event) => {
          const target = event.currentTarget;
          dispatch(
            opened
              ? { type: "close" }
              : {
                  type: "open",
                  scope: {
                    scheme: colorSchemeOf(target),
                    direction: writingDirection(target),
                  },
                },
          );
        }}
        // The overlay watches focus leaving its panel, which focus never
        // enters here, so focus moving on from the button closes it. Focus
        // going nowhere, as a press on the panel's text sends it, does not.
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (opened && next !== null && panel?.contains(next) !== true) {
            dispatch({ type: "close" });
          }
        }}
      >
        <HelpIcon />
      </button>
      {opened &&
        createPortal(
          <div
            ref={setPanel}
            id={id}
            className={classNames(
              "gridkit-forms-field-help",
              state.scope.scheme !== null && `is-${state.scope.scheme}`,
            )}
            dir={state.scope.direction}
            role="status"
          >
            {state.kind === "open" ? help : null}
          </div>,
          document.body,
        )}
    </>
  );
}
