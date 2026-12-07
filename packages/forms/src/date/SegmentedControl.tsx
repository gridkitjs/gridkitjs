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
  useOwnMessagesId,
} from "../text/parts";
import { useInputSettings } from "../useFieldInput";
import type { SegmentedInputProps } from "./segmentedProps";
import {
  SegmentFields,
  SegmentNames,
  type SegmentShared,
} from "./segmentParts";
import {
  useSegmentedInput,
  type SegmentedKind,
  type SegmentsAccess,
} from "./useSegmentedInput";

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
  picker,
}: {
  readonly props: SegmentedInputProps<V, D>;
  readonly kind: SegmentedKind<V, D>;
  /** The input's own class: `gridkit-forms-date-input`. */
  readonly rootClassName: string;
  /** Where forms-dom's segments are held, for the kind's reading. */
  readonly segments: SegmentsAccess;
  /** The input's picker button and popup; none without. */
  readonly picker?: SegmentedPicker<V> | undefined;
}) {
  const field = useFieldContext();
  const settings = useFormSettings();
  // Read before the field binds, which needs the popup's `isInside`.
  const { readOnly, disabled, mode } = useInputSettings(props);
  const fieldPicker = useFieldPicker(
    picker,
    mode !== "display" && !readOnly && !disabled,
  );
  const input = useSegmentedInput(props, kind, segments, {
    startAdornment: hasNode(prefix),
    picker: fieldPicker.segments,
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
  const popupId = `${controlId}-picker`;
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
  const shared: SegmentShared = {
    controlId,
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
        boxRef={fieldPicker.setBox}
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
        end={!input.readOnly && fieldPicker.button(popupId, input.disabled)}
      >
        <SegmentFields
          layout={kind.layout}
          text={input.text}
          shared={shared}
          textLabel={{
            label: groupLabelledBy === undefined ? ariaLabel : undefined,
            labelledBy: groupLabelledBy,
          }}
        />
      </ControlBox>
      {fieldPicker.popupElement(popupId, input.state.value, input.pick)}
      <SegmentNames layout={kind.layout} controlId={controlId} />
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
