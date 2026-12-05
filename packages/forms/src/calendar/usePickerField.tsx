import {
  createFieldController,
  hasError,
  parsed,
  unreadable,
  type ChangeCause,
  type FieldController,
  type FieldMessage,
  type FieldOptions,
  type FieldState,
  type FormatContext,
  type FormsMessages,
  type Severity,
} from "@gridkitjs/forms-core";
import { attachFocusGroup } from "@gridkitjs/forms-dom";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type RefCallback,
} from "react";
import { warnOnce } from "../dev";
import type { FieldMode } from "../settings";
import {
  isFocused,
  useControllerLifecycle,
  useFieldReport,
  useInputSettings,
  useShownMessages,
  validatorsOf,
  type FieldInputProps,
} from "../useFieldInput";

/** How an input whose value is only ever chosen whole (a calendar) writes, shows and checks it. */
export interface PickerKind<V, D extends object> {
  /** The component's name, for warnings. */
  readonly name: string;
  /** The value as the events' `text` carries it. */
  readonly defaultFormat: (
    value: V | null,
    context: FormatContext<V>,
  ) => string;
  readonly details: (
    current: FieldState<V>,
    previous: FieldState<V>,
    cause: ChangeCause<Event>,
  ) => D;
  /** The value as display mode writes it. */
  readonly display: (value: V) => string;
  /** Whether a value from the app is one; anything else is treated as empty, with a warning. */
  readonly isValue: (value: unknown) => value is V;
  readonly equals?: ((a: V, b: V) => boolean) | undefined;
}

/** The props `usePickerField` reads. */
export type PickerFieldProps<V, D extends object> = Omit<
  FieldInputProps<V, HTMLInputElement, D>,
  "ref" | "parse" | "format" | "onBeforeInput" | "onInput"
>;

/** What `usePickerField` gives the input that calls it, to draw. */
export interface PickerField<V, D extends object> {
  readonly controller: FieldController<V, D, Event>;
  readonly state: FieldState<V>;
  readonly messages: readonly FieldMessage[];
  readonly severity: Severity | null;
  readonly invalid: boolean;
  readonly mode: FieldMode;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  /** The input's own `required`, or the `Field`'s. */
  readonly required: boolean;
  /** The root's `id`: the props', else one of its own. */
  readonly rootId: string;
  /** The `Field`'s label, when the input is in one. */
  readonly fieldLabelId: string | undefined;
  /** The `Field`'s description and messages. */
  readonly describedBy: string | undefined;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** The value as display mode shows it; `""` when empty. */
  readonly displayText: string;
  /** The value chosen whole, then committed: `source` and `trigger` `"picker"`. */
  readonly pick: (value: V | null, nativeEvent: Event) => void;
  /** The element around every focusable part: focus leaving it blurs the field. */
  readonly setRoot: RefCallback<HTMLElement>;
}

const NO_MESSAGES: readonly FieldMessage[] = [];

/**
 * Binds an input whose value is chosen whole, never typed (a calendar), to
 * one field, as `useFieldInput` binds a text control: forms-core's
 * controller, made once and handed the latest props on every render; a
 * controlled `value` (one that is not a value of the kind is empty, with a
 * warning); the `Field` and form around it. Focus entering the root starts
 * the field's edit and leaving it (forms-dom's focus group) ends it, so
 * `onFocus` and `onBlur` fire once for the whole input. `focusTarget`
 * finds the element `handleRef`'s `focus` moves to.
 */
export function usePickerField<V, D extends object>(
  props: PickerFieldProps<V, D>,
  kind: PickerKind<V, D>,
  focusTarget: (root: HTMLElement) => HTMLElement | null,
): PickerField<V, D> {
  const { field, form, ownId, readOnly, disabled, mode, locale, messages } =
    useInputSettings(props);
  const valueOf = (value: V | null | undefined): V | null | undefined =>
    value === undefined || value === null || kind.isValue(value) ? value : null;
  const value = valueOf(props.value);
  const defaultValue = valueOf(props.defaultValue);
  const strayValue =
    (value === null && props.value !== null && props.value !== undefined) ||
    (defaultValue === null &&
      props.defaultValue !== null &&
      props.defaultValue !== undefined);
  useEffect(() => {
    if (strayValue) {
      warnOnce(
        `${kind.name}-value`,
        `${kind.name} was given a value that is not one it holds, so it shows nothing.`,
      );
    }
  }, [strayValue, kind.name]);

  const fieldOptions: FieldOptions<V, D, Event> = {
    value,
    defaultValue,
    // Nothing is typed into a picker, so its text never needs reading.
    defaultParse: (text) =>
      text === "" ? parsed(null) : unreadable(messages.unreadable),
    defaultFormat: kind.defaultFormat,
    // Every pick commits, so leaving has nothing more to commit.
    commitOnLeave: false,
    equals: kind.equals,
    details: kind.details,
    validators: validatorsOf(props.validate),
    locale,
    messages,
    onFocus: props.onFocus,
    onBeforeChange: props.onBeforeChange,
    onChange: props.onChange,
    onValidate: props.onValidate,
    onBeforeCommit: props.onBeforeCommit,
    onCommit: props.onCommit,
    onBlur: props.onBlur,
  };
  const [controller] = useState(() => createFieldController(fieldOptions));
  controller.setOptions(fieldOptions);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  useControllerLifecycle(controller, value, form);

  const [root, setRoot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!isFocused(controller.getState().phase)) {
        controller.focus(event);
      }
    };
    root.addEventListener("focusin", onFocusIn);
    // A focused day can leave the page as the months change, which moves
    // focus nowhere until the calendar focuses the new day; focus is only
    // gone once it has not come back by then.
    const group = attachFocusGroup(root, {
      onLeave: (_by, nativeEvent) => {
        queueMicrotask(() => {
          if (!root.contains(root.ownerDocument.activeElement)) {
            controller.blur(nativeEvent);
          }
        });
      },
    });
    return () => {
      root.removeEventListener("focusin", onFocusIn);
      group.detach();
    };
  }, [root, controller]);

  useImperativeHandle(
    props.handleRef,
    () => ({
      get element() {
        return root === null ? null : focusTarget(root);
      },
      focus: (focusOptions) => {
        if (root !== null) {
          focusTarget(root)?.focus(focusOptions);
        }
      },
      blur: () => {
        const active = root?.ownerDocument.activeElement;
        if (active instanceof HTMLElement && root?.contains(active) === true) {
          active.blur();
        }
      },
      getValue: () => controller.getState().value,
      getText: controller.getText,
      setValue: controller.setValue,
      reset: controller.reset,
      revealMessages: controller.reveal,
    }),
    [root, controller, focusTarget],
  );

  // A disabled field is not validated, so it shows none of its own messages.
  const own =
    state.revealed && !disabled ? controller.getMessages() : NO_MESSAGES;
  const { shown, severity } = useShownMessages(
    own,
    props.message,
    props.invalid,
    field,
  );
  const required = props.required === true;
  useFieldReport(field, ownId, shown, {
    focused: isFocused(state.phase),
    empty: state.value === null,
    required,
    startAdornment: false,
  });

  return {
    controller,
    state,
    messages: shown,
    severity,
    invalid:
      hasError(shown) || props.invalid === true || field?.invalid === true,
    mode,
    readOnly,
    disabled,
    required: required || field?.required === true,
    rootId: field?.controlId ?? props.id ?? ownId,
    fieldLabelId:
      field === null || field.controlId === null
        ? undefined
        : `${field.controlId}-label`,
    describedBy: field?.describedBy,
    locale,
    strings: messages,
    displayText: state.value === null ? "" : kind.display(state.value),
    pick: (picked, nativeEvent) => {
      controller.pick(picked, "picker", "picker", nativeEvent);
    },
    setRoot,
  };
}

/** The hidden inputs that submit `values` under `name`, or `null` without a name. */
export function hiddenInputs(
  name: string | undefined,
  form: string | undefined,
  disabled: boolean,
  values: readonly (readonly [suffix: string, value: string])[],
): ReactElement[] | null {
  if (name === undefined) {
    return null;
  }
  return values.map(([suffix, submitted]) => (
    <input
      key={suffix}
      type="hidden"
      name={`${name}${suffix}`}
      form={form}
      disabled={disabled}
      value={submitted}
    />
  ));
}
