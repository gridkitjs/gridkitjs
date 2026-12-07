import {
  isRelativeRange,
  rangeDetails,
  rangeEnds,
  rangeSpan,
  readRangeEnds,
  resolveRange,
  sameRange,
  type ChangeCause,
  type FieldState,
  type FormsMessages,
  type PartController,
  type Range,
  type RangeBounds,
  type RangeEnd,
  type RangeEnds,
  type RangeKind,
  type RangeValue,
} from "@gridkitjs/forms-core";
import { useState, type MouseEvent } from "react";
import { DisplayValue } from "../DisplayValue";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { useFieldPicker, type SegmentedPicker } from "../picker/useFieldPicker";
import { useFormSettings } from "../settings";
import {
  ControlBox,
  densityClass,
  hasNode,
  joinIds,
  OwnMessages,
  useControlElement,
  useOwnMessagesId,
} from "../text/parts";
import {
  useCompositeInput,
  type CompositeInputSpec,
} from "../useCompositeInput";
import { useInputSettings } from "../useFieldInput";
import {
  SegmentFields,
  SegmentNames,
  type SegmentShared,
} from "../date/segmentParts";
import {
  segmentsOptionsOf,
  useAttachedSegments,
  type SegmentsAccess,
  type SegmentsPicker,
  type SegmentTyping,
} from "../date/useSegmentedInput";
import type { SegmentedRangeDetails, SegmentedRangeProps } from "./rangeProps";

/** How a range input typed in segments reads, measures and writes its range. */
export interface SegmentedRangeKind<
  T extends string,
  F extends object,
  C,
  R,
  E extends object,
> {
  readonly rangeKind: RangeKind<T, F, number, C, R>;
  /** The range kind's context: today and the zone, for spans and rules. */
  readonly context: C;
  readonly bounds: RangeBounds;
  readonly reversed: "swap" | "error";
  readonly allowEmpty: boolean;
  /** How each end is typed: its layout, reading and limits. */
  readonly ends: { readonly [K in RangeEnd]: SegmentTyping<T> };
  /**
   * Whether an end as shown may stand: within the limits and not a
   * disabled day. A message while one end is not marks that end alone.
   */
  readonly endAllowed: (value: T) => boolean;
  /** One end's own details, as its single input's events carry them. */
  readonly endDetails: (
    state: FieldState<T>,
    cause: ChangeCause<Event> | null,
  ) => E;
  /** The range as display mode writes it. */
  readonly display: (range: Range<T, F>) => string;
  /** A span as the span text writes it: "14 days", "23 hr". */
  readonly formatSpan: (span: number) => string;
}

/** Whether `target` is a control of its own, which a press on keeps for itself. */
function isOwnControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest("input, button, select, textarea, a, label") !== null
  );
}

/** What both ends' segments share. */
interface EndSettings {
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
function RangeEndSegments<T>({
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

/**
 * The drawing and binding every range input typed in segments shares:
 * one field of two ends in one box (`useCompositeInput`, each end a part
 * driven by forms-dom's segments), the separator, the span, the clear and
 * picker buttons, the popup, the hidden inputs and a bare input's own
 * messages; in display mode, the range as text. The value is fixed ends
 * or a rule, which the ends show resolved; typing in an end makes it
 * fixed ends.
 */
export function SegmentedRangeControl<
  T extends string,
  F extends object,
  C,
  R,
  E extends object,
>({
  props: {
    loading = false,
    density,
    autoFocus,
    prefix,
    suffix,
    clearable = false,
    autoComplete,
    enterKeyHint,
    className,
    style,
    showSpan = false,
    startRef,
    endRef,
    revertOnEscape,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    ...props
  },
  kind,
  rootClassName,
  segments,
  picker,
}: {
  readonly props: SegmentedRangeProps<
    RangeValue<T, F, R>,
    SegmentedRangeDetails<T, F, R, E>
  >;
  readonly kind: SegmentedRangeKind<T, F, C, R, E>;
  /** The input's own class: `gridkit-forms-date-range-input`. */
  readonly rootClassName: string;
  /** Where forms-dom's segments are held for each end, for its reading. */
  readonly segments: { readonly [K in RangeEnd]: SegmentsAccess };
  /** The picker button and popup; none without. */
  readonly picker?: SegmentedPicker<RangeValue<T, F, R>> | undefined;
}) {
  type V = RangeValue<T, F, R>;
  const field = useFieldContext();
  const settings = useFormSettings();
  const { rangeKind, context, bounds } = kind;
  // Read before the field binds, which needs the popup's `isInside`.
  const inputSettings = useInputSettings(props);
  const fieldPicker = useFieldPicker(
    picker,
    inputSettings.mode !== "display" &&
      !inputSettings.readOnly &&
      !inputSettings.disabled,
  );
  const resolve = (value: V | null): Range<T, F> | null =>
    value === null ? null : resolveRange(rangeKind, value, context);

  const spec: CompositeInputSpec<
    V,
    RangeEnds<T>,
    SegmentedRangeDetails<T, F, R, E>
  > = {
    parts: {
      start: {
        defaultParse: kind.ends.start.defaultParse,
        defaultFormat: kind.ends.start.defaultFormat,
      },
      end: {
        defaultParse: kind.ends.end.defaultParse,
        defaultFormat: kind.ends.end.defaultFormat,
      },
    },
    assemble: (ends, assembleContext) =>
      readRangeEnds(
        rangeKind,
        ends,
        { bounds, reversed: kind.reversed, allowEmpty: kind.allowEmpty },
        context,
        assembleContext,
      ),
    split: (value) => rangeEnds(rangeKind, resolve(value), bounds, context),
    join: (texts) =>
      texts.start + inputSettings.messages.rangeSeparator + texts.end,
    equals: (a, b) => sameRange(rangeKind, a, b),
    details: (current, _previous, { changed, parts, texts, cause }) => {
      const { value } = current;
      return {
        ...rangeDetails(
          rangeKind,
          resolve(value),
          changed,
          texts,
          bounds,
          context,
          value !== null && isRelativeRange(value) ? value.rule : null,
        ),
        startDetails: kind.endDetails(
          parts.start,
          changed === "start" ? cause : null,
        ),
        endDetails: kind.endDetails(
          parts.end,
          changed === "end" ? cause : null,
        ),
      };
    },
  };
  const [startElement, startControlRef] =
    useControlElement<HTMLInputElement>(startRef);
  const input = useCompositeInput(
    props,
    spec,
    startElement,
    fieldPicker.segments?.isInside,
  );
  const {
    composite,
    state,
    strings,
    severity,
    invalid,
    readOnly,
    disabled,
    messages,
    setRoot,
  } = input;
  const resolvedDensity = density ?? settings.density;
  const id = input.controlId;
  const editable = !readOnly && !disabled;
  const ownMessagesId = useOwnMessagesId(id);
  const root = classNames(
    rootClassName,
    densityClass(resolvedDensity),
    className,
  );
  const resolved = resolve(state.field.value);

  const { name } = props;
  const hiddenInputs =
    name === undefined
      ? null
      : (["start", "end"] as const).map((end) => (
          <input
            key={end}
            type="hidden"
            name={`${name}.${end}`}
            form={props.form}
            disabled={disabled}
            value={resolved?.[end] ?? ""}
          />
        ));

  if (input.mode === "display") {
    return (
      <div className={root} style={style}>
        <DisplayValue
          text={resolved === null ? "" : kind.display(resolved)}
          emptyText={strings.emptyValue}
        />
        {hiddenInputs}
      </div>
    );
  }

  // A message about one end marks that end; one about the range, both.
  const atFault = (end: RangeEnd): boolean => {
    const { draft, value } = state.parts[end];
    return (
      (draft.kind === "text" && draft.reading.kind === "unreadable") ||
      (value !== null && !kind.endAllowed(value))
    );
  };
  const faults = { start: atFault("start"), end: atFault("end") };
  const invalidEnd = (end: RangeEnd) =>
    invalid && (faults.start || faults.end ? faults[end] : true);

  const span =
    showSpan && resolved !== null
      ? rangeSpan(rangeKind, resolved, context)
      : null;
  const spanId = `${id}-span`;
  const nameId = `${id}-name`;
  const prefixId = `${id}-prefix`;
  const suffixId = `${id}-suffix`;
  const popupId = `${id}-picker`;
  const endId = `${id}-end`;
  const fieldLabelId =
    field === null || field.controlId === null ? undefined : `${id}-label`;
  const labelIds = joinIds(
    fieldLabelId,
    ariaLabelledBy,
    ariaLabel !== undefined && nameId,
  );
  const endSettings: EndSettings = {
    locale: input.locale,
    messages: strings,
    revertOnEscape,
    picker: fieldPicker.segments,
  };
  const sharedFor = (end: RangeEnd): SegmentShared => ({
    controlId: end === "start" ? id : endId,
    labelledBy: joinIds(labelIds, `${id}-${end}-label`),
    describedBy: joinIds(
      hasNode(prefix) && prefixId,
      hasNode(suffix) && suffixId,
      input.describedBy,
      ownMessagesId,
      end === "end" && span !== null && spanId,
      ariaDescribedBy,
    ),
    readOnly,
    disabled,
    invalid: invalidEnd(end),
    required: input.required,
    loading,
    autoFocus: end === "start" ? autoFocus : undefined,
    autoComplete,
    enterKeyHint,
    firstRef: end === "start" ? startControlRef : endRef,
  });
  const endSegments = (end: RangeEnd) => (
    <RangeEndSegments<T>
      end={end}
      part={composite.parts[end]}
      typing={kind.ends[end]}
      segments={segments[end]}
      settings={endSettings}
      shared={sharedFor(end)}
      textLabelledBy={joinIds(labelIds, `${id}-${end}-label`)}
    />
  );
  const hasText =
    composite.parts.start.getText() !== "" ||
    composite.parts.end.getText() !== "";
  // React bubbles the portalled popup's events through the root too.
  const outsideEnds = (group: HTMLElement, target: EventTarget | null) =>
    target instanceof Node &&
    group.contains(target) &&
    !isOwnControl(target) &&
    !(
      target instanceof Element &&
      target.closest(".gridkit-forms-range-start, .gridkit-forms-range-end") !==
        null
    );
  const focusWithin = (element: HTMLElement) =>
    element.contains(element.ownerDocument.activeElement);

  return (
    <div
      ref={setRoot}
      className={root}
      style={style}
      role="group"
      aria-labelledby={labelIds}
      // A press in the box beside the ends keeps focus where it is, and
      // the click that follows goes to the first end still empty.
      onMouseDown={(event: MouseEvent<HTMLDivElement>) => {
        if (
          outsideEnds(event.currentTarget, event.target) &&
          focusWithin(event.currentTarget)
        ) {
          event.preventDefault();
        }
      }}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        if (!editable || !outsideEnds(event.currentTarget, event.target)) {
          return;
        }
        const startEmpty = composite.parts.start.getState().value === null;
        segments[startEmpty ? "start" : "end"].focus("firstEmpty");
      }}
    >
      <ControlBox
        className="gridkit-forms-range-control"
        boxRef={fieldPicker.setBox}
        severity={severity}
        disabled={disabled}
        readOnly={readOnly}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        clear={
          clearable && editable && hasText
            ? {
                label: strings.clear,
                onClear: (event) => {
                  input.clear(event.nativeEvent);
                },
              }
            : null
        }
        end={!readOnly && fieldPicker.button(popupId, disabled)}
      >
        {endSegments("start")}
        <span className="gridkit-forms-range-separator" aria-hidden="true">
          {strings.rangeSeparator}
        </span>
        {endSegments("end")}
        {span !== null && (
          <span className="gridkit-forms-range-span" id={spanId}>
            {kind.formatSpan(span)}
          </span>
        )}
      </ControlBox>
      {fieldPicker.popupElement(popupId, state.field.value, (value, event) => {
        composite.field.pick(value, "picker", "picker", event);
      })}
      {ariaLabel !== undefined && (
        <span className="gridkit-forms-sr-only" id={nameId}>
          {ariaLabel}
        </span>
      )}
      <span className="gridkit-forms-sr-only" id={`${id}-start-label`}>
        {strings.rangeStart}
      </span>
      <span className="gridkit-forms-sr-only" id={`${id}-end-label`}>
        {strings.rangeEnd}
      </span>
      <SegmentNames layout={kind.ends.start.layout} controlId={id} />
      <SegmentNames layout={kind.ends.end.layout} controlId={endId} />
      {hiddenInputs}
      <OwnMessages
        id={`${id}-messages`}
        messages={messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}
