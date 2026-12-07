import {
  segmentRuns,
  splitSegments,
  type DateLayout,
  type PopupOpenReason,
  type SegmentType,
} from "@gridkitjs/forms-core";
import { Fragment, type ReactNode, type Ref } from "react";
import { classNames } from "../field/parts";
import { joinIds } from "../text/parts";
import type { SegmentedInputProps } from "./segmentedProps";

/** Where focus goes back to in a field's box: the free-text box while it shows, else the first segment. */
export function fieldFocusTarget(box: HTMLElement): HTMLElement | null {
  return box.querySelector<HTMLElement>(
    "[data-gridkit-forms-segment-text]:not([hidden]), [data-gridkit-forms-segments]:not([hidden]) input[data-gridkit-forms-segment]",
  );
}

/**
 * What opened a field's popup, where focus goes back to as it closes:
 * the picker button when it was pressed, else the control in the box a
 * key was pressed in.
 */
export function openerOf(
  box: HTMLElement,
  openedBy: PopupOpenReason,
  button: HTMLElement | null,
): HTMLElement | null {
  if (openedBy === "button" && button !== null) {
    return button;
  }
  const active = box.ownerDocument.activeElement;
  return active instanceof HTMLElement &&
    box.contains(active) &&
    active.matches("input")
    ? active
    : fieldFocusTarget(box);
}

/** A segment's state class: `is-month`, `is-day-period`. */
function segmentClass(type: SegmentType): string {
  return `is-${type.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/** What every segment input of one field shares, beside its own place in the layout. */
export interface SegmentShared {
  /** The first segment's `id`; the others add their type. */
  readonly controlId: string;
  readonly labelledBy: string | undefined;
  readonly describedBy: string | undefined;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly required: boolean;
  readonly loading: boolean;
  readonly autoFocus: boolean | undefined;
  readonly autoComplete: string | undefined;
  readonly enterKeyHint: SegmentedInputProps<unknown, object>["enterKeyHint"];
  readonly firstRef: Ref<HTMLInputElement> | undefined;
}

/** The id of the hidden text naming segment `type`: "month". */
function nameId(controlId: string, type: SegmentType): string {
  return `${controlId}-name-${type}`;
}

/** Segment `index`'s native control: a spinbutton typed into through forms-dom. */
function SegmentInput({
  layout,
  index,
  text,
  shared,
}: {
  readonly layout: DateLayout;
  readonly index: number;
  readonly text: string;
  readonly shared: SegmentShared;
}) {
  const segment = layout.segments[index];
  if (segment === undefined) {
    return null;
  }
  const first = index === 0;
  return (
    <input
      ref={first ? shared.firstRef : undefined}
      id={first ? shared.controlId : `${shared.controlId}-${segment.type}`}
      className={classNames(
        "gridkit-forms-segment",
        segmentClass(segment.type),
      )}
      data-gridkit-forms-segment={segment.type}
      type="text"
      role="spinbutton"
      inputMode={segment.type === "dayPeriod" ? "text" : "numeric"}
      autoComplete={shared.autoComplete ?? "off"}
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint={shared.enterKeyHint}
      autoFocus={first ? shared.autoFocus : undefined}
      tabIndex={first ? 0 : -1}
      size={Math.max(segment.width, segment.placeholder.length)}
      placeholder={segment.placeholder}
      defaultValue={text}
      readOnly={shared.readOnly}
      disabled={shared.disabled}
      aria-labelledby={joinIds(
        shared.labelledBy,
        nameId(shared.controlId, segment.type),
      )}
      aria-describedby={shared.describedBy}
      aria-invalid={shared.invalid || undefined}
      aria-required={(first && shared.required) || undefined}
      aria-busy={shared.loading || undefined}
    />
  );
}

/**
 * The segments in the layout's order with the literals between them, each
 * run of number segments that reads left to right wrapped in `dir="ltr"`,
 * so a right-to-left field orders them as the locale writes them; in a
 * left-to-right field the wrapper changes nothing.
 */
function SegmentList({
  layout,
  texts,
  shared,
}: {
  readonly layout: DateLayout;
  readonly texts: readonly string[] | null;
  readonly shared: SegmentShared;
}) {
  const part = (partIndex: number): ReactNode => {
    const layoutPart = layout.parts[partIndex];
    if (layoutPart === undefined) {
      return null;
    }
    return layoutPart.kind === "literal" ? (
      <span
        key={partIndex}
        className="gridkit-forms-segment-literal"
        aria-hidden="true"
      >
        {layoutPart.text}
      </span>
    ) : (
      <SegmentInput
        key={partIndex}
        layout={layout}
        index={layoutPart.index}
        text={texts?.[layoutPart.index] ?? ""}
        shared={shared}
      />
    );
  };
  return (
    <span
      className="gridkit-forms-segments"
      data-gridkit-forms-segments=""
      hidden={texts === null}
    >
      {segmentRuns(layout, "rtl").map((run, runIndex) =>
        run.leftToRight ? (
          <span key={runIndex} className="gridkit-forms-segment-run" dir="ltr">
            {run.parts.map(part)}
          </span>
        ) : (
          <Fragment key={runIndex}>{run.parts.map(part)}</Fragment>
        ),
      )}
    </span>
  );
}

/**
 * One field's segments and the free-text box shown in their place for
 * shortcuts and text that is not segments, as forms-dom's
 * `attachSegments` expects them inside its group. `text` is the field's
 * text.
 */
export function SegmentFields({
  layout,
  text,
  shared,
  textLabel,
}: {
  readonly layout: DateLayout;
  readonly text: string;
  readonly shared: SegmentShared;
  /** How the free-text box is named, which has no segment name to add. */
  readonly textLabel: {
    readonly label: string | undefined;
    readonly labelledBy: string | undefined;
  };
}) {
  const texts = splitSegments(layout, text);
  return (
    <>
      <SegmentList layout={layout} texts={texts} shared={shared} />
      <input
        className="gridkit-forms-date-text"
        data-gridkit-forms-segment-text=""
        type="text"
        hidden={texts !== null}
        defaultValue={texts === null ? text : ""}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint={shared.enterKeyHint}
        readOnly={shared.readOnly}
        disabled={shared.disabled}
        aria-label={textLabel.label}
        aria-labelledby={textLabel.labelledBy}
        aria-describedby={shared.describedBy}
        aria-invalid={shared.invalid || undefined}
      />
    </>
  );
}

/** The hidden text naming each segment, which each segment's label ends with. */
export function SegmentNames({
  layout,
  controlId,
}: {
  readonly layout: DateLayout;
  readonly controlId: string;
}) {
  return layout.segments.map((segment) => (
    <span
      key={segment.type}
      className="gridkit-forms-sr-only"
      id={nameId(controlId, segment.type)}
    >
      {segment.label}
    </span>
  ));
}
