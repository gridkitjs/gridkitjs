import type { FieldMessageInput, ShowMessages } from "@gridkitjs/forms-core";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
  type RefCallback,
} from "react";
import type {
  FieldChangeEvent,
  FieldCommitEvent,
  FieldFocusEvent,
  FieldValidateEvent,
} from "../events";
import { setRef } from "../refs";
import { useFormSettings } from "../settings";
import type { InputHandle } from "../useFieldInput";
import { libraryErrorText } from "./libraryErrorText";
import { attachCheck, checkedHandle, type InputCheck } from "./useInputCheck";

/** When the input hands its value to the form library: each change, or on commit. */
export type UpdateOn = "change" | "commit";

/**
 * How an input binds to a form library: the options every adapter takes.
 * The handlers are the app's own, called after the binding's; their value
 * is read-only, as the inputs give it (a multiple `Select` gives
 * `readonly K[]`).
 */
export interface BindingOptions<V> {
  /** `"change"` by default. */
  readonly updateOn?: UpdateOn | undefined;
  readonly onChange?:
    ((event: FieldChangeEvent<Readonly<V>>) => void) | undefined;
  readonly onCommit?:
    ((event: FieldCommitEvent<Readonly<V>>) => void) | undefined;
  readonly onBlur?: ((event: FieldFocusEvent<Readonly<V>>) => void) | undefined;
  readonly onValidate?:
    ((event: FieldValidateEvent<Readonly<V>>) => void) | undefined;
  /** The app's own messages, shown beside the library's errors. */
  readonly message?:
    FieldMessageInput | readonly FieldMessageInput[] | undefined;
  /** The input's handle, which the binding needs too. */
  readonly handleRef?: Ref<InputHandle<Readonly<V>>> | undefined;
}

/** The props a binding gives any forms input, to spread onto it. */
export interface BoundInputProps<V> {
  readonly name: string;
  readonly value: V | null;
  readonly onChange: (event: FieldChangeEvent<Readonly<V>>) => void;
  readonly onCommit: (event: FieldCommitEvent<Readonly<V>>) => void;
  readonly onBlur: (event: FieldFocusEvent<Readonly<V>>) => void;
  readonly onValidate: (event: FieldValidateEvent<Readonly<V>>) => void;
  readonly handleRef: RefCallback<InputHandle<Readonly<V>>>;
  readonly message: readonly FieldMessageInput[] | undefined;
  readonly invalid: boolean | undefined;
  readonly disabled: boolean | undefined;
}

/**
 * What an adapter reads from its library for one field and hands to
 * `useFieldBinding`, with the app's `BindingOptions`.
 */
export interface FieldBindingOptions<V> extends BindingOptions<V> {
  /** From `useInputCheck`, made before the library was called. */
  readonly check: InputCheck;
  readonly name: string;
  /** The library's value; `undefined` is empty. */
  readonly value: V | null | undefined;
  /** Gives the library a new value, as the user's change. */
  readonly setValue: (value: V | null) => void;
  /** Tells the library the field lost focus. */
  readonly markBlurred: () => void;
  /** Asks the library to validate the field now. */
  readonly revalidate: () => void;
  /** The library's errors for the field; `undefined`, `null` and `false` are none. */
  readonly errors: readonly unknown[];
  /**
   * When the library's errors show: whenever it holds one (`"library"`,
   * for a library whose own mode decides that), or under the forms
   * `showMessages` setting around the input (`"showMessages"`).
   */
  readonly errorTiming: "library" | "showMessages";
  readonly touched: boolean;
  readonly blurred: boolean;
  readonly dirty: boolean;
  /** Whether the form has been submitted, or a submit attempted. */
  readonly submitted: boolean;
  readonly disabled?: boolean | undefined;
}

/** What has happened to a field that `showMessages` reveals its messages on. */
interface FieldMoments {
  readonly committed: boolean;
  readonly blurred: boolean;
  readonly dirty: boolean;
  readonly submitted: boolean;
}

/** Whether a library's errors show under `showMessages`, after `moments`. */
function libraryErrorsShown(
  showMessages: ShowMessages,
  { committed, blurred, dirty, submitted }: FieldMoments,
): boolean {
  switch (showMessages) {
    case "always":
      return true;
    case "submit":
      return submitted;
    case "input":
      return dirty || committed || blurred || submitted;
    default:
      return committed || blurred || submitted;
  }
}

/** A value the input changed to that the library has not been given yet. */
type Pending<V> = { readonly value: V | null } | null;

// `Array.isArray` does not narrow a readonly array, hence the guard.
function isMessageList(
  message: FieldMessageInput | readonly FieldMessageInput[],
): message is readonly FieldMessageInput[] {
  return Array.isArray(message);
}

function messageList(
  message: FieldMessageInput | readonly FieldMessageInput[] | undefined,
): readonly FieldMessageInput[] {
  if (message === undefined) {
    return [];
  }
  return isMessageList(message) ? message : [message];
}

/**
 * Binds one forms input to a field of a form library: the props to spread
 * onto the input, from the library's state and the adapter's calls.
 *
 * The library's value goes in as a controlled `value`, which the input
 * adopts with no `onChange`. The input's `onChange` (or, with `updateOn:
 * "commit"`, its `onCommit`) calls `setValue`; its `onBlur` calls
 * `markBlurred`. When the input's own error changes (`check`), it calls
 * `revalidate` if the library holds an error or the form was submitted,
 * so a stale "cannot read" clears as soon as the text reads. When
 * `touched` goes from true to false (a library reset), the input restarts
 * silently. A library error equal to the input's own reveals the input's
 * message; any other shows as `message`, held back while the input holds
 * an error of its own, or as `invalid` when it has no text.
 */
export function useFieldBinding<V>(
  options: FieldBindingOptions<V>,
): BoundInputProps<V> {
  const {
    check,
    name,
    setValue,
    markBlurred,
    revalidate,
    errors,
    errorTiming,
    touched,
    blurred,
    dirty,
    submitted,
    disabled,
    updateOn = "change",
    handleRef: appHandleRef,
  } = options;
  const libraryValue = options.value ?? null;
  const settings = useFormSettings();

  // The library's value last seen: a new one drops a pending change.
  const [seenValue, setSeenValue] = useState(libraryValue);
  const [pending, setPending] = useState<Pending<V>>(null);
  if (!Object.is(seenValue, libraryValue)) {
    setSeenValue(libraryValue);
    setPending(null);
  }
  const [committed, setCommitted] = useState(false);
  // The input's own error as last noted, kept in state so that a change
  // renders the binding again.
  const [, setInputError] = useState<string | null>(null);
  const seenError = useRef<string | null>(null);
  const noteInputError = useCallback((error: string | null): boolean => {
    if (error === seenError.current) {
      return false;
    }
    seenError.current = error;
    setInputError(error);
    return true;
  }, []);

  const handleRef = useCallback<RefCallback<InputHandle<Readonly<V>>>>(
    (handle) => {
      attachCheck(check, handle);
      const release = setRef(appHandleRef, handle);
      return () => {
        attachCheck(check, null);
        release?.();
      };
    },
    [check, appHandleRef],
  );

  // Read at render, since some changes of the input's error (a code check
  // starting) fire no `onValidate`.
  const ownError = check.error();
  const present = errors.filter(
    (error) => error !== undefined && error !== null && error !== false,
  );
  const shown =
    errorTiming === "library" ||
    libraryErrorsShown(settings.showMessages, {
      committed,
      blurred,
      dirty,
      submitted,
    });
  const texts = present.map(libraryErrorText);
  const revealOwn =
    shown && ownError !== null && texts.some((text) => text === ownError);
  const libraryTexts =
    shown && ownError === null
      ? texts.filter((text): text is string => text !== null)
      : [];
  const textless = shown && texts.some((text) => text === null);

  const appMessage = options.message;
  // Keyed by the texts, so a library that hands a new array each render
  // gives the input the same messages.
  const libraryKey = JSON.stringify(libraryTexts);
  const message = useMemo(() => {
    const all = [
      ...messageList(appMessage),
      ...(JSON.parse(libraryKey) as string[]),
    ];
    return all.length === 0 ? undefined : all;
  }, [appMessage, libraryKey]);

  const previousTouched = useRef(touched);
  useLayoutEffect(() => {
    const wasTouched = previousTouched.current;
    previousTouched.current = touched;
    if (!wasTouched || touched) {
      return;
    }
    const handle = checkedHandle(check);
    handle?.restart(libraryValue);
    setPending(null);
    setCommitted(false);
    noteInputError(check.error());
  }, [touched, check, libraryValue, noteInputError]);

  useLayoutEffect(() => {
    noteInputError(check.error());
  }, [check, noteInputError]);

  useLayoutEffect(() => {
    if (revealOwn) {
      checkedHandle(check)?.revealMessages();
    }
  }, [revealOwn, check]);

  const holdsError = present.length > 0;
  return {
    name,
    value: pending === null ? libraryValue : pending.value,
    onChange: (event) => {
      const { value } = event;
      if (updateOn === "change") {
        setValue(value);
      } else {
        setPending({ value });
      }
      options.onChange?.(event);
    },
    onCommit: (event) => {
      setCommitted(true);
      if (updateOn === "commit") {
        if (event.changed) {
          setValue(event.value);
        }
        setPending(null);
      }
      options.onCommit?.(event);
    },
    onBlur: (event) => {
      markBlurred();
      options.onBlur?.(event);
    },
    onValidate: (event) => {
      if (noteInputError(check.error()) && (holdsError || submitted)) {
        revalidate();
      }
      options.onValidate?.(event);
    },
    handleRef,
    message,
    invalid: textless || undefined,
    disabled,
  };
}
