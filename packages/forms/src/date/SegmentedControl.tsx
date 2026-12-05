import {
  segmentRuns,
  splitSegments,
  type DateLayout,
  type SegmentType,
} from "@gridkitjs/forms-core";
import { Fragment, type ReactNode, type Ref } from "react";
import { DisplayValue } from "../DisplayValue";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  ControlBox,
  densityClass,
  hasNode,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import type { SegmentedInputProps } from "./segmentedProps";
import {
  useSegmentedInput,
  type SegmentedKind,
  type SegmentsAccess,
} from "./useSegmentedInput";

/** A segment's state class: `is-month`, `is-day-period`. */
function segmentClass(type: SegmentType): string {
  return `is-${type.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/** What every segment input shares, beside its own place in the layout. */
interface SegmentShared {
  readonly controlId: string;
  readonly texts: readonly string[] | null;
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
  shared,
}: {
  readonly layout: DateLayout;
  readonly index: number;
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
      defaultValue={shared.texts?.[index] ?? ""}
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
  shared,
  hidden,
}: {
  readonly layout: DateLayout;
  readonly shared: SegmentShared;
  readonly hidden: boolean;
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
        shared={shared}
      />
    );
  };
  return (
    <span
      className="gridkit-forms-segments"
      data-gridkit-forms-segments=""
      hidden={hidden}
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
 * The drawing every segmented input shares: the group with its box, the
 * segments, the free-text box for shortcuts, each segment's hidden name,
 * the hidden input and a bare input's own messages; in display mode, the
 * value as text.
 */
export function SegmentedControl<V, D extends object>({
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
    ref,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    ...props
  },
  kind,
  rootClassName,
  segments,
}: {
  readonly props: SegmentedInputProps<V, D>;
  readonly kind: SegmentedKind<V, D>;
  /** The input's own class: `gridkit-forms-date-input`. */
  readonly rootClassName: string;
  /** Where forms-dom's segments are held, for the kind's reading. */
  readonly segments: SegmentsAccess;
}) {
  const field = useFieldContext();
  const settings = useFormSettings();
  const input = useSegmentedInput(props, kind, segments, {
    startAdornment: hasNode(prefix),
  });
  const { controlId, strings, setGroup } = input;
  const ownMessagesId = useOwnMessagesId(controlId);
  const resolvedDensity = density ?? settings.density;
  const root = classNames(
    rootClassName,
    densityClass(resolvedDensity),
    className,
  );

  if (input.mode === "display") {
    return (
      <div className={root} style={style}>
        <DisplayValue text={input.displayText} emptyText={strings.emptyValue} />
        {input.hiddenInput}
      </div>
    );
  }

  const groupId = `${controlId}-group`;
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  const fieldLabelId =
    field?.controlId === null || field === null
      ? undefined
      : `${controlId}-label`;
  const groupLabelledBy =
    ariaLabelledBy ?? (ariaLabel === undefined ? fieldLabelId : undefined);
  const describedBy = joinIds(
    hasNode(prefix) && prefixId,
    hasNode(suffix) && suffixId,
    input.describedBy,
    ownMessagesId,
    ariaDescribedBy,
  );
  const texts = splitSegments(kind.layout, input.text);
  const shared: SegmentShared = {
    controlId,
    texts,
    labelledBy: ariaLabel === undefined ? groupLabelledBy : groupId,
    describedBy,
    readOnly: input.readOnly,
    disabled: input.disabled,
    invalid: input.invalid,
    required: input.required,
    loading,
    autoFocus,
    autoComplete,
    enterKeyHint,
    firstRef: ref,
  };
  const editable = !input.readOnly && !input.disabled;

  return (
    <div
      ref={setGroup}
      className={root}
      style={style}
      role="group"
      id={groupId}
      aria-label={ariaLabel}
      aria-labelledby={groupLabelledBy}
      aria-describedby={describedBy}
    >
      <ControlBox
        severity={input.severity}
        disabled={input.disabled}
        readOnly={input.readOnly}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        clear={
          clearable && editable && input.text !== ""
            ? {
                label: strings.clear,
                onClear: (event) => {
                  input.clear(event.nativeEvent);
                },
              }
            : null
        }
      >
        <SegmentList
          layout={kind.layout}
          shared={shared}
          hidden={texts === null}
        />
        <input
          className="gridkit-forms-date-text"
          data-gridkit-forms-segment-text=""
          type="text"
          hidden={texts !== null}
          defaultValue={texts === null ? input.text : ""}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint={enterKeyHint}
          readOnly={input.readOnly}
          disabled={input.disabled}
          aria-label={groupLabelledBy === undefined ? ariaLabel : undefined}
          aria-labelledby={groupLabelledBy}
          aria-describedby={describedBy}
          aria-invalid={input.invalid || undefined}
        />
      </ControlBox>
      {kind.layout.segments.map((segment) => (
        <span
          key={segment.type}
          className="gridkit-forms-sr-only"
          id={nameId(controlId, segment.type)}
        >
          {segment.label}
        </span>
      ))}
      {input.hiddenInput}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={input.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}
