import {
  createFieldController,
  dateParts,
  hasError,
  joinSegments,
  type ChangeCause,
  type DateLayout,
  type FieldMessage,
  type FieldMessageInput,
  type FieldOptions,
  type FieldState,
  type FormatContext,
  type FormsMessages,
  type ParseContext,
  type ParseResult,
  type PlainDate,
  type SegmentState,
  type SegmentType,
  type Severity,
} from "@gridkitjs/forms-core";
import {
  attachSegments,
  scheduleTimeout,
  type AttachedSegments,
  type SegmentsController,
  type SegmentsOptions,
} from "@gridkitjs/forms-dom";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type RefCallback,
} from "react";
import { warnOnce } from "../dev";
import { useHandleBasics } from "../inputHandle";
import type { PickSource } from "../picker/useFieldPicker";
import type { FieldMode } from "../settings";
import { withTypist } from "../typing";
import {
  isFocused,
  useControllerLifecycle,
  useFieldReport,
  ownMessages,
  useInputSettings,
  useShownMessages,
  validatorsOf,
  type FieldInputProps,
  type InputHandle,
} from "../useFieldInput";

/**
 * How segments type a value: its layout, how it reads and writes, and
 * where steps and shortcuts start. A segmented input's kind, and each end
 * of a range typed in segments.
 */
export interface SegmentTyping<V> {
  readonly layout: DateLayout;
  readonly defaultParse: (
    text: string,
    context: ParseContext<V>,
  ) => ParseResult<V>;
  /** The value in the field's segments. */
  readonly defaultFormat: (
    value: V | null,
    context: FormatContext<V>,
  ) => string;
  /** Whether `value` lies within the input's `min` and `max`: a step never leaves them. */
  readonly inLimits: (value: V) => boolean;
  /** Whether letters and signs open the free-text box. */
  readonly shortcuts: boolean;
  readonly minuteStep?: number | undefined;
  /** Today in the input's zone, read when a step or a shortcut needs it. */
  readonly today: () => PlainDate;
  /**
   * Where an empty segment steps from, read when a step needs it: today's
   * year, month or day and 0 for a time unless given (a period steps from
   * today's period).
   */
  readonly reference?: ((type: SegmentType) => number) | undefined;
  /** The year one or two digits left in the year segment mean. */
  readonly pivot: (digits: number) => number;
}

/** How a segmented input reads, writes, shows and limits its value. */
export interface SegmentedKind<V, D extends object> extends SegmentTyping<V> {
  /** The component's name, for warnings. */
  readonly name: string;
  readonly details: (
    current: FieldState<V>,
    previous: FieldState<V>,
    cause: ChangeCause<Event>,
  ) => D;
  /** The value as display mode writes it, before the app's `format`. */
  readonly display: (value: V) => string;
  /** The value as its hidden input submits it: the ISO string. */
  readonly serialize: (value: V) => string;
  /** Whether a value from the app is one; anything else is treated as empty, with a warning. */
  readonly isValue: (value: unknown) => value is V;
  /** A message shown beside the field's own while it holds `value`: an instant's skipped hour. */
  readonly note?: ((value: V | null) => FieldMessageInput | null) | undefined;
}

/** What the segments know of the input's picker popup. */
export interface SegmentsPicker {
  /** F4 or Alt+ArrowDown in a segment. */
  readonly onOpen: (nativeEvent: KeyboardEvent) => void;
  /** Whether `node` is in the popup, so focus moving there does not leave the field. */
  readonly isInside: (node: Node) => boolean;
}

/** The props `useSegmentedInput` reads. */
export type SegmentedHookProps<V, D extends object> = Omit<
  FieldInputProps<V, HTMLInputElement, D>,
  "ref"
> & {
  readonly revertOnEscape?: boolean | undefined;
};

/** What `useSegmentedInput` gives the input that calls it, to draw. */
export interface SegmentedInput<V> {
  readonly state: FieldState<V>;
  /** The segments' text, or the free text. */
  readonly text: string;
  readonly messages: readonly FieldMessage[];
  readonly severity: Severity | null;
  readonly invalid: boolean;
  readonly mode: FieldMode;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  /** The input's own `required`, or the `Field`'s. */
  readonly required: boolean;
  /** The first segment's `id`: the `Field`'s inside one, so its label points there. */
  readonly controlId: string;
  /** The `Field`'s description and messages. */
  readonly describedBy: string | undefined;
  readonly strings: FormsMessages;
  /** The value as display mode shows it, through the app's `format`; `""` when empty. */
  readonly displayText: string;
  /** Fires `onClear`, then empties the field and commits it. */
  readonly clear: (nativeEvent: Event | null) => void;
  /** The value chosen whole in a picker, then committed: `source` and `trigger` `"picker"` unless given. */
  readonly pick: (
    value: V | null,
    nativeEvent: Event,
    source?: PickSource,
  ) => void;
  /** The element around the segments and the free-text box. */
  readonly setGroup: RefCallback<HTMLElement>;
  /** The hidden input carrying `name` and the ISO value; `null` without a `name`. */
  readonly hiddenInput: ReactElement | null;
}

// `Array.isArray` does not narrow a readonly array, hence the guard.
function isMessageList(
  message: FieldMessageInput | readonly FieldMessageInput[],
): message is readonly FieldMessageInput[] {
  return Array.isArray(message);
}
const DATE_SEGMENTS = new Set(["year", "month", "day"]);

/**
 * Where forms-dom's segments are held once attached, so a kind's reading
 * can ask where typing stands. An input makes one with `useState` and
 * hands it to `useSegmentedInput`, which attaches and releases it.
 */
export interface SegmentsAccess {
  readonly attach: (attached: AttachedSegments | null) => void;
  readonly setOptions: (options: SegmentsOptions) => void;
  readonly getState: () => SegmentState | null;
  /** Focuses a segment, or the first empty one, as a press in the box does. */
  readonly focus: (segment?: number | "firstEmpty") => void;
  /** Types text where typing stands, as though the keyboard had. */
  readonly type: (text: string) => void;
}

export function createSegmentsAccess(): SegmentsAccess {
  let current: AttachedSegments | null = null;
  return {
    attach: (attached) => {
      current = attached;
    },
    setOptions: (options) => {
      current?.setOptions(options);
    },
    getState: () => current?.getState() ?? null,
    focus: (segment) => {
      current?.focus(segment);
    },
    type: (text) => {
      current?.type(text);
    },
  };
}

/** The segment typing is in, or `null`: a short year there is not pivoted yet. */
export function typingSegment(segments: SegmentsAccess): number | null {
  const entry = segments.getState()?.entry;
  return entry?.kind === "active" ||
    entry?.kind === "typing" ||
    entry?.kind === "composing"
    ? entry.segment
    : null;
}

/** The segments' text typing works on: the text the free-text box opened over while it shows. */
export function typedSegments(segments: SegmentsAccess): string {
  const state = segments.getState();
  if (state === null) {
    return "";
  }
  return state.entry.kind === "text" ? state.entry.before : state.text;
}

/**
 * The options forms-dom's segments run with for a value typed as `typing`
 * says: `read` reads the segments' text through the field (so the app's
 * `parse` sees a paste), and a step never leaves the limits.
 */
export function segmentsOptionsOf<V>(
  typing: SegmentTyping<V>,
  read: (text: string) => ParseResult<V>,
  {
    locale,
    messages,
    revertOnEscape,
    picker,
  }: {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
    readonly revertOnEscape: boolean | undefined;
    readonly picker: SegmentsPicker | undefined;
  },
): SegmentsOptions {
  const formatContext: FormatContext<V> = {
    defaultFormat: (shown) => typing.defaultFormat(shown, formatContext),
    locale,
    messages,
    purpose: "edit",
  };
  return {
    context: {
      layout: typing.layout,
      reference: (type) => {
        if (typing.reference !== undefined) {
          return typing.reference(type);
        }
        if (!DATE_SEGMENTS.has(type)) {
          return 0;
        }
        const today = dateParts(typing.today());
        return type === "year"
          ? today.year
          : type === "month"
            ? today.month
            : today.day;
      },
      pivotYear: typing.pivot,
      shortcuts: typing.shortcuts,
      readWhole: (text) => {
        const result = read(text);
        return result.kind === "value" && result.value !== null
          ? typing.defaultFormat(result.value, formatContext)
          : null;
      },
      minuteStep: typing.minuteStep,
      allows: (texts) => {
        const result = read(joinSegments(typing.layout, texts));
        return (
          result.kind !== "value" ||
          result.value === null ||
          typing.inLimits(result.value)
        );
      },
    },
    locale,
    messages,
    escape: revertOnEscape === false ? "none" : "revert",
    onOpenPicker: picker?.onOpen,
    isInside: picker?.isInside,
  };
}

/**
 * Attaches forms-dom's segments in `group` to `controller` (a field, or a
 * part of a composite) while both are there, hands them every render's
 * `options`, and holds them in `segments` for the kind's reading.
 */
export function useAttachedSegments<V, D extends object>(
  group: HTMLElement | null,
  controller: SegmentsController<V, D>,
  options: SegmentsOptions,
  segments: SegmentsAccess,
): void {
  const latestOptions = useRef(options);
  // Every render's options; on the first, before the effect below attaches.
  useLayoutEffect(() => {
    latestOptions.current = options;
    segments.setOptions(options);
  });
  useLayoutEffect(() => {
    if (group === null) {
      return undefined;
    }
    const attached = attachSegments(group, controller, latestOptions.current);
    segments.attach(attached);
    return () => {
      attached.detach();
      segments.attach(null);
    };
  }, [group, controller, segments]);
}

/**
 * Binds a segmented input to one field, as `useFieldInput` binds one
 * control: forms-core's controller, made once and handed the latest props
 * and `kind` on every render; a controlled `value` (one that is not a
 * value of the kind is empty, with a warning); the `Field` and form around
 * it; and forms-dom's `attachSegments` on `setGroup`, held in `segments`
 * so the kind's reading can ask where typing stands.
 *
 * The app's `format` writes display mode's text only: the segments are not
 * free text. Its `parse` reads the segments, pastes and free text, around
 * the kind's own.
 */
export function useSegmentedInput<V, D extends object>(
  props: SegmentedHookProps<V, D>,
  kind: SegmentedKind<V, D>,
  segments: SegmentsAccess,
  {
    startAdornment,
    picker,
  }: {
    /** Something sits at the box's start, where a resting floating label would cover it. */
    readonly startAdornment: boolean;
    /** The input's picker popup: F4 and Alt+ArrowDown open it, and focus in it stays in the field. */
    readonly picker?: SegmentsPicker | undefined;
  },
): SegmentedInput<V> {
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
        `${kind.name} was given a value that is not one it holds (an ISO string such as "2026-03-14"), so it shows nothing.`,
      );
    }
  }, [strayValue, kind.name]);

  const fieldOptions: FieldOptions<V, D, Event> = {
    value,
    defaultValue,
    parse: props.parse,
    defaultParse: kind.defaultParse,
    defaultFormat: kind.defaultFormat,
    details: kind.details,
    validators: validatorsOf(props.validate),
    schedule: scheduleTimeout,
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
  useControllerLifecycle(controller, value, form);

  const [group, setGroup] = useState<HTMLElement | null>(null);
  useAttachedSegments(
    group,
    controller,
    segmentsOptionsOf(kind, controller.read, {
      locale,
      messages,
      revertOnEscape: props.revertOnEscape,
      picker,
    }),
    segments,
  );

  const basics = useHandleBasics(controller, disabled, messages.lookupChecking);
  useImperativeHandle(
    props.handleRef,
    () => {
      const firstSegment = (): HTMLInputElement | null =>
        group?.querySelector<HTMLInputElement>(
          "input[data-gridkit-forms-segment]",
        ) ?? null;
      const handle: InputHandle<V> = {
        get element() {
          return firstSegment();
        },
        focus: (focusOptions) => {
          basics.focus(firstSegment(), focusOptions);
        },
        blur: () => {
          const active = group?.ownerDocument.activeElement;
          if (
            active instanceof HTMLElement &&
            group?.contains(active) === true
          ) {
            active.blur();
          }
        },
        getValue: () => controller.getState().value,
        getText: controller.getText,
        setValue: controller.setValue,
        reset: controller.reset,
        revealMessages: controller.reveal,
        getError: basics.getError,
        restart: basics.restart,
      };
      return withTypist(handle, segments.type);
    },
    [group, controller, basics, segments],
  );

  const text = controller.getText();
  const own = ownMessages(
    state,
    controller.getMessages,
    disabled,
    showMessages,
  );
  const note = kind.note?.(state.value) ?? null;
  const { message: appMessage } = props;
  const message = useMemo(() => {
    if (note === null) {
      return appMessage;
    }
    if (appMessage === undefined) {
      return note;
    }
    return [...(isMessageList(appMessage) ? appMessage : [appMessage]), note];
  }, [appMessage, note]);
  const { shown, severity } = useShownMessages(
    own,
    message,
    props.invalid,
    field,
  );
  const required = props.required === true;
  useFieldReport(field, ownId, shown, {
    focused: isFocused(state.phase),
    empty: text === "",
    required,
    startAdornment,
  });

  const { format, onClear } = props;
  const displayText =
    format === undefined
      ? state.value === null
        ? ""
        : kind.display(state.value)
      : format(state.value, {
          defaultFormat: (shown) => (shown === null ? "" : kind.display(shown)),
          locale,
          messages,
          purpose: "display",
        });

  return {
    state,
    text,
    messages: shown,
    severity,
    invalid:
      hasError(shown) || props.invalid === true || field?.invalid === true,
    mode,
    readOnly,
    disabled,
    required: required || field?.required === true,
    controlId: field?.controlId ?? props.id ?? ownId,
    describedBy: field?.describedBy,
    strings: messages,
    displayText,
    clear: (nativeEvent) => {
      onClear?.({
        previousValue: controller.getState().value,
        previousText: controller.getText(),
        nativeEvent,
      });
      controller.clear(nativeEvent);
    },
    pick: (picked, nativeEvent, source = "picker") => {
      controller.pick(picked, source, source, nativeEvent);
    },
    setGroup,
    hiddenInput:
      props.name === undefined ? null : (
        <input
          type="hidden"
          name={props.name}
          form={props.form}
          disabled={disabled}
          value={state.value === null ? "" : kind.serialize(state.value)}
        />
      ),
  };
}
