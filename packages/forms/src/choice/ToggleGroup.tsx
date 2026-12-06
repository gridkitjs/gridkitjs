import {
  hasKey,
  keyText,
  toggleKey,
  valueKeys,
  type ChoiceDetails,
  type ChoiceOption,
  type OptionKey,
  type SingleChoiceDetails,
} from "@gridkitjs/forms-core";
import { attachRovingFocus } from "@gridkitjs/forms-dom";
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
import { ValidityCarrier } from "./ValidityCarrier";

/** An option of a `ToggleGroup`: a choice option, with an icon. */
export interface ToggleOption<
  K extends OptionKey = OptionKey,
  T = unknown,
> extends ChoiceOption<K, T> {
  /** Drawn before the label. */
  readonly icon?: ReactNode;
  /** Draws the icon alone; the label still names the button for assistive technology. */
  readonly iconOnly?: boolean | undefined;
}

/** How a toggle group is drawn: separate buttons, or one joined segmented control. */
export type ToggleGroupAppearance = "toggle" | "segmented";

/** The props every `ToggleGroup` takes, whatever its value. */
export interface ToggleGroupCommonProps<K extends OptionKey, T = unknown> {
  /** The options, one button each, in the order they are drawn. */
  readonly options: readonly ToggleOption<K, T>[];
  /** Default `"toggle"`. */
  readonly appearance?: ToggleGroupAppearance | undefined;
  /** The buttons in a row (`"horizontal"`, the default) or one under another. */
  readonly orientation?: "horizontal" | "vertical" | undefined;
  /** Draws a button's label your way; its icon stays the group's. */
  readonly renderOption?:
    | ((option: ToggleOption<K, T>, state: GroupOptionState) => ReactNode)
    | undefined;
  /** The group's root element. */
  readonly ref?: Ref<HTMLDivElement> | undefined;
}

/**
 * A `ToggleGroup` holding one key, `null` when no button is pressed. With
 * `required` the chosen button cannot be pressed off, and the group is a
 * radio group.
 */
export interface SingleToggleGroupProps<K extends OptionKey, T = unknown>
  extends
    ToggleGroupCommonProps<K, T>,
    Omit<
      GroupBaseProps<K, SingleChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple?: false | undefined;
  readonly handleRef?: Ref<InputHandle<K>> | undefined;
}

/** A `ToggleGroup` holding the pressed keys in the order pressed, `null` when none is. */
export interface MultipleToggleGroupProps<K extends OptionKey, T = unknown>
  extends
    ToggleGroupCommonProps<K, T>,
    Omit<
      GroupBaseProps<readonly K[], ChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple: true;
  readonly handleRef?: Ref<InputHandle<readonly K[]>> | undefined;
}

export type ToggleGroupProps<K extends OptionKey, T = unknown> =
  SingleToggleGroupProps<K, T> | MultipleToggleGroupProps<K, T>;

type ToggleGroupControlProps<
  K extends OptionKey,
  T,
  V,
  D extends object,
> = ToggleGroupCommonProps<K, T> &
  Omit<GroupBaseProps<V, D>, "handleRef"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly handleRef?: Ref<InputHandle<V>> | undefined;
  };

const BUTTON = ".gridkit-forms-toggle-group-button";
const PRESSED = '[aria-checked="true"], [aria-pressed="true"]';

/** The group's tab stop, the button Tab enters at. */
function toggleFocusTarget(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(`${BUTTON}[tabindex="0"]`);
}

/**
 * The value after a press on `key`: radio buttons choose it, pressed
 * buttons with one value press it on or off, and with several values
 * add or remove it. `undefined` when nothing changes.
 */
function pressedValue<K extends OptionKey, T, V, D extends object>(
  shape: SelectShape<K, T, V, D>,
  held: readonly K[],
  key: K,
  radio: boolean,
): V | null | undefined {
  if (shape.multiple) {
    return shape.fromKeys(valueKeys(toggleKey(held, key)));
  }
  if (hasKey(held, key)) {
    return radio ? undefined : null;
  }
  return shape.fromKeys([key]);
}

/**
 * Attaches forms-dom's `attachRovingFocus` to the buttons in a layout
 * effect that detaches it: the arrows move between them and, in a radio
 * group, choose the button they move to; Tab enters at the first pressed
 * button.
 */
function useToggleKeys(
  root: HTMLElement | null,
  vertical: boolean,
  onMove: (button: HTMLElement, nativeEvent: KeyboardEvent) => void,
): void {
  const latestMove = useRef(onMove);
  useLayoutEffect(() => {
    latestMove.current = onMove;
  });
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    return attachRovingFocus(root, {
      items: BUTTON,
      orientation: vertical ? "vertical" : "horizontal",
      wrap: true,
      preferred: PRESSED,
      onMove: (button, nativeEvent) => {
        latestMove.current(button, nativeEvent);
      },
    }).detach;
  }, [root, vertical]);
}

function ToggleGroupControl<K extends OptionKey, T, V, D extends object>({
  shape,
  options,
  appearance = "toggle",
  orientation = "horizontal",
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
}: ToggleGroupControlProps<K, T, V, D>) {
  const { multiple } = shape;
  const settings = useFormSettings();
  const { choice, chosenKeys, keyOfText } = useGroupField({
    name: "ToggleGroup",
    field: props,
    ref,
    shape,
    options,
    validate,
  });
  const { controller, control: root, controlId, strings } = choice;
  const { setControl, setCarrier } = choice;
  const ownMessagesId = useOwnMessagesId(controlId);
  const display = choice.mode === "display";
  const { readOnly, disabled } = choice;
  // One value that must be held is a radio group; otherwise pressed buttons.
  const radio = !multiple && choice.required;
  useRootFocus(root, controller);
  useGroupHandle(handleRef, controller, root, toggleFocusTarget);

  function press(key: K, nativeEvent: Event): void {
    if (readOnly) {
      return;
    }
    const held = shape.keys(controller.getState().value);
    const next = pressedValue(shape, held, key, radio);
    if (next !== undefined) {
      controller.pick(next, "toggle", "toggle", nativeEvent);
    }
  }
  useToggleKeys(root, orientation === "vertical", (button, nativeEvent) => {
    const key = keyOfText(button.dataset.gridkitFormsKey ?? "");
    if (radio && key !== null) {
      press(key, nativeEvent);
    }
  });

  const rootClass = classNames(
    "gridkit-forms-toggle-group",
    appearance === "segmented" && "is-segmented",
    multiple && "is-multiple",
    orientation === "vertical" && "is-vertical",
    disabled && "is-disabled",
    readOnly && "is-readonly",
    display && "is-display",
    choice.severity !== null && `is-${choice.severity}`,
    densityClass(density ?? settings.density),
    className,
  );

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
        tabIndex={-1}
        role={radio ? "radiogroup" : "group"}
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
        aria-required={radio || undefined}
        aria-invalid={choice.invalid || undefined}
        aria-readonly={(radio && readOnly) || undefined}
      >
        {options.map((option) => {
          const selected = hasKey(chosenKeys, option.value);
          const optionDisabled = disabled || option.disabled === true;
          const iconOnly = option.iconOnly === true && option.icon != null;
          return (
            <button
              key={keyText(option.value)}
              type="button"
              className={classNames(
                "gridkit-forms-toggle-group-button",
                selected && "is-pressed",
                optionDisabled && "is-disabled",
                iconOnly && "is-icon-only",
              )}
              data-gridkit-forms-key={keyText(option.value)}
              disabled={optionDisabled}
              role={radio ? "radio" : undefined}
              aria-checked={radio ? selected : undefined}
              aria-pressed={radio ? undefined : selected}
              aria-label={iconOnly ? option.label : undefined}
              title={iconOnly ? option.label : undefined}
              onClick={(event) => {
                press(option.value, event.nativeEvent);
              }}
            >
              {option.icon != null && (
                <span
                  className="gridkit-forms-toggle-group-icon"
                  aria-hidden="true"
                >
                  {option.icon}
                </span>
              )}
              {!iconOnly && (
                <span className="gridkit-forms-toggle-group-label">
                  {renderOption === undefined
                    ? option.label
                    : renderOption(option, {
                        selected,
                        disabled: optionDisabled,
                      })}
                </span>
              )}
            </button>
          );
        })}
        <ValidityCarrier
          carrierRef={setCarrier}
          disabled={disabled}
          readOnly={readOnly}
        />
        {choice.hiddenInputs}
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

function SingleToggleGroup<K extends OptionKey, T>(
  props: SingleToggleGroupProps<K, T>,
) {
  const [shape] = useState(singleShape<K, T>);
  return <ToggleGroupControl {...props} shape={shape} />;
}

function MultipleToggleGroup<K extends OptionKey, T>(
  props: MultipleToggleGroupProps<K, T>,
) {
  const [shape] = useState(multipleShape<K, T>);
  return <ToggleGroupControl {...props} shape={shape} />;
}

/**
 * A row of toggle buttons, drawn apart or, with `appearance="segmented"`,
 * joined into one segmented control. Its value is the pressed button's
 * key, `null` when none is pressed; with `multiple`, the pressed keys in
 * the order pressed. One value that is `required` makes it a radio group:
 * the arrows move and choose, and the chosen button cannot be pressed off.
 * Otherwise every button is a toggle (`aria-pressed`), the arrows move
 * focus and Space or Enter presses. An option with an `icon` and
 * `iconOnly` draws the icon alone, named by its label. Every change
 * commits at once (`source` and `trigger` `"toggle"`). It takes every
 * shared input prop: display mode, `readOnly`, `disabled`, messages with
 * their severity, density and the events of `@gridkitjs/forms`, whose
 * details carry the chosen options.
 *
 * Inside a `Field` the field's label names the group; outside one,
 * `label` and `description` draw a `Field` around it.
 */
export function ToggleGroup<K extends OptionKey, T = unknown>(
  props: ToggleGroupProps<K, T>,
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
        <MultipleToggleGroup {...props} />
      ) : (
        <SingleToggleGroup {...props} />
      )}
    </InputFrame>
  );
}
