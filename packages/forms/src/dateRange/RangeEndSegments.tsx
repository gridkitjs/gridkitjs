import type {
  FormsMessages,
  PartController,
  RangeEnd,
} from "@gridkitjs/forms-core";
import { useState } from "react";
import { SegmentFields, type SegmentShared } from "../date/segmentParts";
import {
  segmentsOptionsOf,
  useAttachedSegments,
  type SegmentsAccess,
  type SegmentsPicker,
  type SegmentTyping,
} from "../date/useSegmentedInput";

/** What both ends' segments share. */
export interface EndSettings {
  readonly locale: Intl.LocalesArgument;
  readonly messages: FormsMessages;
  readonly revertOnEscape: boolean | undefined;
  readonly picker: SegmentsPicker | undefined;
}

/**
 * One end of the range: its segments and free-text box in a group of
 * their own, which forms-dom's segments drive as the end's part of the
 * composite. Tab from it commits the end alone; Enter and Escape act on
 * the whole range.
 */
export function RangeEndSegments<T>({
  end,
  part,
  typing,
  segments,
  settings,
  shared,
  textLabelledBy,
}: {
  readonly end: RangeEnd;
  readonly part: PartController<T, Event>;
  readonly typing: SegmentTyping<T>;
  readonly segments: SegmentsAccess;
  readonly settings: EndSettings;
  readonly shared: SegmentShared;
  readonly textLabelledBy: string | undefined;
}) {
  const [group, setGroup] = useState<HTMLElement | null>(null);
  useAttachedSegments(
    group,
    part,
    segmentsOptionsOf(typing, part.read, settings),
    segments,
  );
  return (
    <span ref={setGroup} className={`gridkit-forms-range-${end}`}>
      <SegmentFields
        layout={typing.layout}
        text={part.getText()}
        shared={shared}
        textLabel={{ label: undefined, labelledBy: textLabelledBy }}
      />
    </span>
  );
}

/** Whether `target` is a control of its own, which a press on keeps for itself. */
function isOwnControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest("input, button, select, textarea, a, label") !== null
  );
}

/**
 * Whether a press on `target` lands in `group` beside the ends: not on
 * either end nor on a control of its own. React bubbles the portalled
 * popup's events through the group too, which this leaves out.
 */
export function isBesideEnds(
  group: HTMLElement,
  target: EventTarget | null,
): boolean {
  return (
    target instanceof Node &&
    group.contains(target) &&
    !isOwnControl(target) &&
    !(
      target instanceof Element &&
      target.closest(".gridkit-forms-range-start, .gridkit-forms-range-end") !==
        null
    )
  );
}
