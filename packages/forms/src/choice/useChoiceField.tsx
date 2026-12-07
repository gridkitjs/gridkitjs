import {
  createFieldController,
  hasError,
  messagesShown,
  sortFieldMessages,
  type ChangeCause,
  type CommitTrigger,
  type FieldController,
  type FieldMessage,
  type FieldOptions,
  type FieldState,
  type FormatContext,
  type FormsMessages,
  type ParseResult,
  type Severity,
} from "@gridkitjs/forms-core";
import {
  attachFormReset,
  attachTextInput,
  attachValidityCarrier,
  type AttachedTextInput,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type Ref,
  type RefCallback,
} from "react";
import type { FieldClearEvent } from "../events";
import { setRef } from "../refs";
import type { FieldMode } from "../settings";
import {
  isFocused,
  useControllerLifecycle,
  useFieldReport,
  useInputSettings,
  useShownMessages,
  type FieldInputProps,
} from "../useFieldInput";

/** How a choice input reads, writes and submits its value. */
export interface ChoiceKind<V, D extends object> {
  /** The value as text: the chosen labels, what events carry as `text`. */
  readonly defaultFormat: (
    value: V | null,
    context: FormatContext<V>,
  ) => string;
  /**
   * What the search box's text reads as when it is committed, given the
   * value held: a select keeps its value whatever is typed, since only a
   * pick changes it.
   */
  readonly defaultParse: (text: string, current: V | null) => ParseResult<V>;
  /**
   * When the search box's text is read: as it is typed (`"input"`, the
   * default), or only by a commit (`"commit"`), for a lookup's code.
   */
  readonly readOn?: "input" | "commit" | undefined;
  /**
   * Reads the search box's text for a commit in place of `defaultParse`:
   * a lookup's code, which its source may answer later.
   */
  readonly resolveText?:
    ((text: string) => ParseResult<V> | Promise<ParseResult<V>>) | undefined;
  readonly details: (
    current: FieldState<V>,
    previous: FieldState<V>,
    cause: ChangeCause<Event>,
  ) => D;
  /** The hidden inputs' values: one per key, `[""]` for an empty single value. */
  readonly submitted: (value: V | null) => readonly string[];
  readonly equals?: ((a: V, b: V) => boolean) | undefined;
  /**
   * With a search box whose text is the field's: nodes outside it that
   * focus may move to without ending the edit (a dialog the input opened).
   */
  readonly isInside?: ((node: Node) => boolean) | undefined;
}

/** The props `useChoiceField` reads. */
export type ChoiceFieldProps<V, D extends object> = Omit<
  FieldInputProps<V, HTMLInputElement, D>,
  "ref" | "handleRef" | "parse" | "format" | "validate"
> & {
  /** The validators, the input's own `required` check among them. */
  readonly validators: FieldOptions<V, D, Event>["validators"];
  /**
   * Messages the input finds itself beside the validators': a chosen key
   * whose option no longer exists. They show with the validators', when
   * `showMessages` reveals them. Memoized: it is asked again only when it
   * or the state changes.
   */
  readonly notices?:
    | ((value: V | null, messages: FormsMessages) => readonly FieldMessage[])
    | undefined;
  /**
   * Messages answering what the user just did, about text that never
   * became part of the value (a tag refused as it is added): they show at
   * once, whatever `showMessages` says. Memoized.
   */
  readonly replies?: readonly FieldMessage[] | undefined;
  /**
   * Whether leaving the field commits it. Default true; false for a list
   * always in view, whose every change commits at once.
   */
  readonly commitOnLeave?: boolean | undefined;
};

/** What `useChoiceField` gives the input that calls it, to draw. */
export interface ChoiceField<V, D extends object> {
  readonly controller: FieldController<V, D, Event>;
  readonly state: FieldState<V>;
  /** The text the control shows: the chosen labels, or the typed search text. */
  readonly text: string;
  /** The search text typed since the last commit; `""` when the labels show. */
  readonly query: string;
  readonly messages: readonly FieldMessage[];
  readonly severity: Severity | null;
  readonly invalid: boolean;
  readonly mode: FieldMode;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  /** The input's own `required`, or the `Field`'s. */
  readonly required: boolean;
  /** The control's `id`: the `Field`'s, the props', else one of its own. */
  readonly controlId: string;
  /** The `Field`'s label, when the input is in one. */
  readonly fieldLabelId: string | undefined;
  /** The `Field`'s description and messages. */
  readonly describedBy: string | undefined;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** The focusable control, while it is in the page. */
  readonly control: HTMLElement | null;
  /** The ref of the control: the search box, or the select-only button. */
  readonly setControl: RefCallback<HTMLElement>;
  /** The ref of the hidden input a select-only control's errors are held on. */
  readonly setCarrier: RefCallback<HTMLInputElement>;
  /** A value chosen whole, then committed with `trigger`: `source` `"picker"`. */
  readonly pick: (
    value: V | null,
    trigger: CommitTrigger,
    nativeEvent: Event | null,
  ) => void;
  /**
   * Fires `onClear`, then empties the field and commits it (`source` and
   * `trigger` `"clear"`), down to `kept` when given: the chosen options
   * the user may not remove.
   */
  readonly clear: (nativeEvent: Event | null, kept?: V | null) => void;
  /** The hidden inputs carrying `name`; `null` without one. */
  readonly hiddenInputs: ReactElement[] | null;
}

const NO_MESSAGES: readonly FieldMessage[] = [];

/** The search text a choice field's state holds: typed text not yet committed. */
export function queryOf<V>(state: FieldState<V>): string {
  return state.draft.kind === "text" ? state.draft.text : "";
}

/**
 * Binds a choice input (a select) to one field, as `useFieldInput` binds a
 * text control: forms-core's controller, made once and handed the latest
 * props on every render, a controlled `value`, and the `Field` and form
 * around it.
 *
 * With `searchText`, the control is a search box whose text is the
 * field's: forms-dom's text pipeline drives it, so its typing is the
 * field's draft (the query), read with `kind.defaultParse` when it
 * commits, and it is written again whenever the labels change without the
 * field changing. Without, the control is a select-only button, or a
 * search box holding only a query (several values, shown as chips): the
 * combobox calls the controller's focus, blur and commits, and the hidden
 * carrier input holds its errors and hears the form's reset.
 */
export function useChoiceField<V, D extends object>(
  props: ChoiceFieldProps<V, D>,
  kind: ChoiceKind<V, D>,
  searchText: boolean,
  ref: Ref<HTMLElement> | undefined,
): ChoiceField<V, D> {
  const {
    field,
    form,
    ownId,
    readOnly,
    disabled,
    mode,
    showMessages,
    locale,
    messages,
  } = useInputSettings(props);
  const fieldOptions: FieldOptions<V, D, Event> = {
    value: props.value,
    defaultValue: props.defaultValue,
    // Called only once the controller exists, as typed text is read.
    defaultParse: (text) =>
      kind.defaultParse(text, controller.getState().value),
    defaultFormat: kind.defaultFormat,
    readOn: kind.readOn,
    resolveText: kind.resolveText,
    equals: kind.equals,
    details: kind.details,
    commitOnLeave: props.commitOnLeave,
    validators: props.validators,
    showMessages,
    locale,
    messages,
    onFocus: props.onFocus,
    onBeforeInput: props.onBeforeInput,
    onInput: props.onInput,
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
  useControllerLifecycle(controller, props.value, form);

  const [control, setControlElement] = useState<HTMLElement | null>(null);
  const setControl = useCallback<RefCallback<HTMLElement>>(
    (element) => {
      setControlElement(element);
      const release = setRef(ref, element);
      return () => {
        setControlElement(null);
        release?.();
      };
    },
    [ref],
  );
  const [carrier, setCarrier] = useState<HTMLInputElement | null>(null);

  const { onClear } = props;
  const fireClear = (nativeEvent: Event | null): void => {
    const event: FieldClearEvent<V> = {
      previousValue: controller.getState().value,
      previousText: controller.getText(),
      nativeEvent,
    };
    onClear?.(event);
  };

  const pipeline = useRef<AttachedTextInput | null>(null);
  const resolvingValidity = messages.lookupChecking;
  const { isInside } = kind;
  useLayoutEffect(() => {
    if (!searchText || !(control instanceof HTMLInputElement)) {
      return undefined;
    }
    const attached = attachTextInput(control, controller, {
      escape: "revert",
      resolvingValidity,
      isInside,
    });
    pipeline.current = attached;
    return () => {
      attached.detach();
      pipeline.current = null;
    };
  }, [searchText, control, controller, resolvingValidity, isInside]);
  // The labels can change with the options while the field does not, so
  // nothing else would write the search box again.
  useLayoutEffect(() => {
    pipeline.current?.refresh();
  });

  useLayoutEffect(() => {
    if (searchText || control === null || carrier === null) {
      return undefined;
    }
    return attachValidityCarrier(carrier, control, controller).detach;
  }, [searchText, control, carrier, controller]);
  // No native control holds the value, so the carrier hears the form's reset.
  useLayoutEffect(() => {
    if (searchText || carrier === null) {
      return undefined;
    }
    return attachFormReset(carrier, controller).detach;
  }, [searchText, carrier, controller]);

  const text = controller.getText();
  // A disabled field is not validated, so it shows none of its own messages.
  const { notices, replies = NO_MESSAGES } = props;
  const own = useMemo(() => {
    if (disabled) {
      return NO_MESSAGES;
    }
    const revealed = messagesShown(state, showMessages);
    const validated = revealed ? controller.getMessages() : NO_MESSAGES;
    const noticed = revealed
      ? (notices?.(state.value, messages) ?? NO_MESSAGES)
      : NO_MESSAGES;
    return noticed.length === 0 && replies.length === 0
      ? validated
      : sortFieldMessages([...validated, ...noticed, ...replies]);
  }, [state, disabled, showMessages, notices, replies, messages, controller]);
  const { shown, severity } = useShownMessages(
    own,
    props.message,
    props.invalid,
    field,
  );
  const required = props.required === true;
  useFieldReport(field, ownId, shown, {
    focused: isFocused(state.phase),
    empty: text === "",
    required,
  });

  return {
    controller,
    state,
    text,
    query: queryOf(state),
    messages: shown,
    severity,
    invalid:
      hasError(shown) || props.invalid === true || field?.invalid === true,
    mode,
    readOnly,
    disabled,
    required: required || field?.required === true,
    controlId: field?.controlId ?? props.id ?? ownId,
    fieldLabelId:
      field === null || field.controlId === null
        ? undefined
        : `${field.controlId}-label`,
    describedBy: field?.describedBy,
    locale,
    strings: messages,
    control,
    setControl,
    setCarrier,
    pick: (value, trigger, nativeEvent) => {
      controller.pick(value, "picker", trigger, nativeEvent);
    },
    clear: (nativeEvent, kept = null) => {
      fireClear(nativeEvent);
      if (kept === null) {
        controller.clear(nativeEvent);
      } else {
        controller.pick(kept, "clear", "clear", nativeEvent);
      }
    },
    hiddenInputs:
      props.name === undefined
        ? null
        : kind
            .submitted(state.value)
            .map((submitted, index) => (
              <input
                key={index}
                type="hidden"
                name={props.name}
                form={props.form}
                disabled={disabled}
                value={submitted}
              />
            )),
  };
}
