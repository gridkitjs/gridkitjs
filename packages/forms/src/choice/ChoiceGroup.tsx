import {
  hasKey,
  keyText,
  type ChoiceDetails,
  type ChoiceOption,
  type FieldController,
  type OptionKey,
  type SingleChoiceDetails,
} from "@gridkitjs/forms-core";
import {
  attachChoiceGroup,
  type AttachedChoiceGroup,
} from "@gridkitjs/forms-dom";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  CheckIcon,
  densityClass,
  InputFrame,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import type { InputHandle } from "../useFieldInput";
import { useRootFocus } from "../useRootFocus";
import {
  useGroupField,
  useGroupHandle,
  type GroupBaseProps,
  type GroupOptionState,
} from "./groupField";
import { multipleShape, singleShape, type SelectShape } from "./selectModel";

/**
 * How a choice group's options are drawn: a mark beside each label
 * (`"plain"`), cards with room for a description (`"card"`), or buttons
 * in a row. Only the look changes: radios stay radios, checkboxes stay
 * checkboxes.
 */
export type ChoiceGroupAppearance = "plain" | "card" | "button";

/** The props every `ChoiceGroup` takes, whatever its value. */
export interface ChoiceGroupCommonProps<K extends OptionKey, T = unknown> {
  /** The options, in the order they are drawn. A `description` shows under its label. */
  readonly options: readonly ChoiceOption<K, T>[];
  /** Default `"plain"`. */
  readonly appearance?: ChoiceGroupAppearance | undefined;
  /** The options one under another (`"vertical"`, the default) or in a row that wraps. */
  readonly orientation?: "vertical" | "horizontal" | undefined;
  /** Draws an option's label your way; its mark and description stay the group's. */
  readonly renderOption?:
    | ((option: ChoiceOption<K, T>, state: GroupOptionState) => ReactNode)
    | undefined;
  /** The group's root element. */
  readonly ref?: Ref<HTMLDivElement> | undefined;
}

/** A `ChoiceGroup` of radios, holding one key, `null` when none is chosen. */
export interface SingleChoiceGroupProps<K extends OptionKey, T = unknown>
  extends
    ChoiceGroupCommonProps<K, T>,
    Omit<
      GroupBaseProps<K, SingleChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple?: false | undefined;
  readonly handleRef?: Ref<InputHandle<K>> | undefined;
}

/** A `ChoiceGroup` of checkboxes, holding the ticked keys in the order ticked, `null` when none is. */
export interface MultipleChoiceGroupProps<K extends OptionKey, T = unknown>
  extends
    ChoiceGroupCommonProps<K, T>,
    Omit<
      GroupBaseProps<readonly K[], ChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple: true;
  readonly handleRef?: Ref<InputHandle<readonly K[]>> | undefined;
}

export type ChoiceGroupProps<K extends OptionKey, T = unknown> =
  SingleChoiceGroupProps<K, T> | MultipleChoiceGroupProps<K, T>;

type ChoiceGroupControlProps<
  K extends OptionKey,
  T,
  V,
  D extends object,
> = ChoiceGroupCommonProps<K, T> &
  Omit<GroupBaseProps<V, D>, "handleRef"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly handleRef?: Ref<InputHandle<V>> | undefined;
  };

/** The radio chosen, else the first that can be; a checkbox group's first. */
function groupFocusTarget(root: HTMLElement): HTMLElement | null {
  return (
    root.querySelector<HTMLElement>(
      ".gridkit-forms-choice-group-control:checked:not(:disabled)",
    ) ??
    root.querySelector<HTMLElement>(
      ".gridkit-forms-choice-group-control:not(:disabled)",
    )
  );
}

/**
 * Attaches forms-dom's `attachChoiceGroup` to the group's inputs in a
 * layout effect that detaches it, and has it write `checked` again after
 * every render, since the options can change while the value does not.
 */
function useChoiceGroupInputs<K extends OptionKey, T, V, D extends object>(
  root: HTMLElement | null,
  controller: FieldController<V, D, Event>,
  shape: SelectShape<K, T, V, D>,
  keyOfText: (text: string) => K | null,
  readOnly: boolean,
): void {
  const latest = useRef({ keyOfText, readOnly });
  useLayoutEffect(() => {
    latest.current = { keyOfText, readOnly };
  });
  const [attached, setAttached] = useState<AttachedChoiceGroup | null>(null);
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const group = attachChoiceGroup(
      root,
      controller,
      {
        multiple: shape.multiple,
        keyOf: (input) => latest.current.keyOfText(input.value),
        keys: shape.keys,
        fromKeys: shape.fromKeys,
      },
      { readOnly: latest.current.readOnly },
    );
    setAttached(group);
    return () => {
      group.detach();
      setAttached(null);
    };
  }, [root, controller, shape]);
  useLayoutEffect(() => {
    attached?.setOptions({ readOnly });
  }, [attached, readOnly]);
  useLayoutEffect(() => {
    attached?.refresh();
  });
}

function ChoiceGroupControl<K extends OptionKey, T, V, D extends object>({
  shape,
  options,
  appearance = "plain",
  orientation = "vertical",
  renderOption,
  ref,
  handleRef,
  validate,
  density,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: ChoiceGroupControlProps<K, T, V, D>) {
  const { multiple } = shape;
  const settings = useFormSettings();
  const { choice, chosenKeys, keyOfText } = useGroupField({
    name: "ChoiceGroup",
    field: props,
    ref,
    shape,
    options,
    validate,
  });
  const { controller, control: root, controlId, strings, setControl } = choice;
  const ownMessagesId = useOwnMessagesId(controlId);
  const display = choice.mode === "display";
  const readOnly = choice.readOnly;
  useRootFocus(root, controller);
  useGroupHandle(handleRef, controller, root, groupFocusTarget);

  useChoiceGroupInputs(root, controller, shape, keyOfText, readOnly);

  const rootClass = classNames(
    "gridkit-forms-choice-group",
    `is-${appearance}`,
    multiple && "is-multiple",
    orientation === "horizontal" && "is-horizontal",
    choice.disabled && "is-disabled",
    readOnly && "is-readonly",
    display && "is-display",
    choice.severity !== null && `is-${choice.severity}`,
    densityClass(density ?? settings.density),
    className,
  );
  const groupDisabled = choice.disabled;
  // The native inputs submit the value under the app's name. A chosen
  // option disabled on its own would drop out of the form, so a hidden
  // input stands in for it.
  const { name, form } = props;
  const inputName = name ?? (multiple ? undefined : `${controlId}-choice`);
  const describe = (index: number): string =>
    `${controlId}-option-${String(index)}-description`;

  if (display) {
    return (
      <div className={rootClass} style={style}>
        <DisplayValue text={choice.text} emptyText={strings.emptyValue} />
        {choice.hiddenInputs}
      </div>
    );
  }

  return (
    <>
      <div
        ref={setControl}
        id={controlId}
        className={rootClass}
        style={style}
        role={multiple ? "group" : "radiogroup"}
        aria-label={ariaLabel}
        aria-labelledby={
          ariaLabelledBy ??
          (ariaLabel === undefined ? choice.fieldLabelId : undefined)
        }
        aria-describedby={joinIds(
          choice.describedBy,
          ownMessagesId,
          ariaDescribedBy,
        )}
        aria-required={(!multiple && choice.required) || undefined}
        aria-invalid={choice.invalid || undefined}
        aria-readonly={(!multiple && readOnly) || undefined}
      >
        {options.map((option, index) => {
          const selected = hasKey(chosenKeys, option.value);
          const disabled = groupDisabled || option.disabled === true;
          const hasDescription = option.description !== undefined;
          return (
            <label
              key={keyText(option.value)}
              className={classNames(
                "gridkit-forms-choice-group-option",
                selected && "is-checked",
                disabled && "is-disabled",
              )}
            >
              <input
                type={multiple ? "checkbox" : "radio"}
                className="gridkit-forms-choice-group-control"
                name={inputName}
                form={form}
                value={keyText(option.value)}
                defaultChecked={selected}
                disabled={disabled}
                aria-describedby={hasDescription ? describe(index) : undefined}
                aria-readonly={(multiple && readOnly) || undefined}
              />
              <span
                className="gridkit-forms-choice-group-mark"
                aria-hidden="true"
              >
                {multiple && <CheckIcon />}
              </span>
              <span className="gridkit-forms-choice-group-label">
                {renderOption === undefined
                  ? option.label
                  : renderOption(option, { selected, disabled })}
              </span>
              {hasDescription && (
                <span
                  className="gridkit-forms-choice-group-description"
                  id={describe(index)}
                >
                  {option.description}
                </span>
              )}
              {selected && disabled && !groupDisabled && name !== undefined && (
                <input
                  type="hidden"
                  name={name}
                  form={form}
                  value={keyText(option.value)}
                />
              )}
            </label>
          );
        })}
      </div>
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </>
  );
}

function SingleChoiceGroup<K extends OptionKey, T>(
  props: SingleChoiceGroupProps<K, T>,
) {
  const [shape] = useState(singleShape<K, T>);
  return <ChoiceGroupControl {...props} shape={shape} />;
}

function MultipleChoiceGroup<K extends OptionKey, T>(
  props: MultipleChoiceGroupProps<K, T>,
) {
  const [shape] = useState(multipleShape<K, T>);
  return <ChoiceGroupControl {...props} shape={shape} />;
}

/**
 * A short list of options, always in view: native radios when one value
 * is chosen, native checkboxes with `multiple`, so the browser and
 * assistive technology treat them as such whatever `appearance` draws
 * (a mark beside each label, cards with a description, or buttons). Its
 * value is the chosen option's key, `null` when none is; with `multiple`,
 * the ticked keys in the order ticked. In a radio group the arrow keys
 * move and choose, following the writing direction, and Tab enters at the
 * chosen radio; every checkbox is a tab stop that Space ticks. Every
 * change commits at once (`source` and `trigger` `"toggle"`). It takes
 * every shared input prop: display mode, `readOnly`, `disabled`, messages
 * with their severity, density and the events of `@gridkitjs/forms`,
 * whose details carry the chosen options.
 *
 * Inside a `Field` the field's label names the group; outside one,
 * `label` and `description` draw a `Field` around it.
 */
export function ChoiceGroup<K extends OptionKey, T = unknown>(
  props: ChoiceGroupProps<K, T>,
) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      {props.multiple === true ? (
        <MultipleChoiceGroup {...props} />
      ) : (
        <SingleChoiceGroup {...props} />
      )}
    </InputFrame>
  );
}
