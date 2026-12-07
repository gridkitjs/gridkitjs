import { sortFieldMessages, type FieldMessage } from "../messages/fieldMessage";
import type { FormatPurpose, ParseResult } from "../parse";
import type { CommitTrigger } from "./events";

/**
 * The reading of a draft's text: `pending` while it has not been read yet
 * (an input method is composing, a change delay is running, or the field
 * reads only on a commit), `resolving` while the field's `resolveText`
 * answers later (`attempt` is the commit waiting for it), else the parse
 * result. A minor release may add a member.
 */
export type TextReading<V> =
  | { readonly kind: "pending" }
  | { readonly kind: "resolving"; readonly attempt: number }
  | ParseResult<V>;

/**
 * What a field shows. `current` is its value, formatted, and follows the
 * value when the value changes (an untouched field follows a controlled
 * value); `text` is text the user typed, with how it reads. A minor release
 * may add a member.
 */
export type FieldDraft<V> =
  | { readonly kind: "current" }
  | {
      readonly kind: "text";
      readonly text: string;
      readonly reading: TextReading<V>;
    };

/**
 * Where the field is in an edit. A minor release may add a member, so a
 * `switch` over `kind` needs a `default`.
 *
 * - `idle`: not being edited.
 * - `editing`: focused. `initialValue` is the value when it gained focus;
 *   `committedValue` the value at its last commit since then (or at focus).
 * - `checking`: an asynchronous `onBeforeCommit` is deciding, or the
 *   field's `resolveText` is reading the text a commit waits for (the
 *   draft's reading is then `resolving`). `attempt` identifies it, so a
 *   superseded answer is ignored; `leaving` is true once focus has gone
 *   (its `onBlur` waits for the answer).
 * - `leaving`: Tab committed and focus is about to move; the blur that
 *   follows commits nothing more.
 */
export type FieldPhase<V> =
  | { readonly kind: "idle" }
  | {
      readonly kind: "editing";
      readonly initialValue: V | null;
      readonly committedValue: V | null;
    }
  | {
      readonly kind: "checking";
      readonly initialValue: V | null;
      readonly committedValue: V | null;
      readonly trigger: CommitTrigger;
      readonly attempt: number;
      readonly leaving: boolean;
    }
  | {
      readonly kind: "leaving";
      readonly initialValue: V | null;
      readonly committedValue: V | null;
    };

/** One field, whole. */
export interface FieldState<V> {
  /** The last valid value; `null` is empty. */
  readonly value: V | null;
  readonly draft: FieldDraft<V>;
  /** What the validators said about `value`. */
  readonly validation: readonly FieldMessage[];
  /** Why the last commit was refused, until the text or value changes again. */
  readonly refusal: FieldMessage | null;
  /**
   * Whether something has revealed the messages yet, under the field's
   * `ShowMessages`: by default false until the first commit attempt or
   * `reveal`. `messagesShown` says whether they show.
   */
  readonly revealed: boolean;
  readonly phase: FieldPhase<V>;
}

export const CURRENT_DRAFT: FieldDraft<never> = { kind: "current" };
export const IDLE_PHASE: FieldPhase<never> = { kind: "idle" };

/** A field holding `value`, untouched, with what its validators said. */
export function createFieldState<V>(
  value: V | null,
  validation: readonly FieldMessage[],
): FieldState<V> {
  return {
    value,
    draft: CURRENT_DRAFT,
    validation,
    refusal: null,
    revealed: false,
    phase: IDLE_PHASE,
  };
}

/** The text on screen: `format(value)` for a `current` draft, else the typed text. */
export function fieldText<V>(
  state: FieldState<V>,
  format: (value: V | null) => string,
): string {
  return state.draft.kind === "current"
    ? format(state.value)
    : state.draft.text;
}

/**
 * What the field's text is written for in `phase`: `edit` while the field
 * has focus (editing, leaving after Tab, or checking before focus went),
 * else `display`.
 */
export function formatPurpose<V>(phase: FieldPhase<V>): FormatPurpose {
  switch (phase.kind) {
    case "idle":
      return "display";
    case "checking":
      return phase.leaving ? "display" : "edit";
    case "editing":
    case "leaving":
      return "edit";
  }
}

/** Why `draft`'s text cannot be read, or `null` when it can (or has not been read yet). */
export function unreadableMessage<V>(draft: FieldDraft<V>): string | null {
  return draft.kind === "text" && draft.reading.kind === "unreadable"
    ? draft.reading.message
    : null;
}

/**
 * Every message the field holds, in display order, shown or not yet. Text
 * that cannot be read shows only why (and a refusal), not what the
 * validators said about the value it no longer shows.
 */
export function fieldMessages<V>(state: FieldState<V>): FieldMessage[] {
  const refusal = state.refusal === null ? [] : [state.refusal];
  const unreadable = unreadableMessage(state.draft);
  if (unreadable !== null) {
    return sortFieldMessages([
      {
        severity: "error",
        text: unreadable,
        code: "unreadable",
        source: "parse",
      },
      ...refusal,
    ]);
  }
  return sortFieldMessages([...refusal, ...state.validation]);
}

/**
 * The error that refuses a submit now, whether it shows yet or not:
 * `checkingText` while the field's `resolveText` reads the draft's text,
 * else the first error among `messages` (the field's, from `getMessages`),
 * else `null`. Warnings and info never refuse one. A control's custom
 * validity and an input handle's `getError` both read it, so they agree.
 */
export function fieldError<V>(
  state: FieldState<V>,
  messages: readonly FieldMessage[],
  checkingText: string,
): string | null {
  const { draft } = state;
  if (draft.kind === "text" && draft.reading.kind === "resolving") {
    return checkingText;
  }
  return messages.find((message) => message.severity === "error")?.text ?? null;
}

/**
 * When a field's own messages show (an app's own always do). A minor
 * release may add a member, so a `switch` over it needs a `default`.
 *
 * - `touched`: from the first commit attempt (Enter, leaving the field, a
 *   pick) or a form's submit. The default.
 * - `input`: from the user's first change, as well as those.
 * - `submit`: only once a form's submit, or the app, reveals them.
 * - `always`: from the start.
 */
export type ShowMessages = "touched" | "input" | "submit" | "always";

/**
 * What can reveal a field's messages: the user's first change (`input`),
 * a commit attempt (`commit`), a form's submit or the app (`submit`).
 */
export type RevealMoment = "input" | "commit" | "submit";

/** Whether `moment` reveals a field's messages under `showMessages`. */
export function revealsMessages(
  showMessages: ShowMessages,
  moment: RevealMoment,
): boolean {
  switch (showMessages) {
    case "touched":
      return moment !== "input";
    case "submit":
      return moment === "submit";
    case "input":
    case "always":
      return true;
  }
}

/** Whether the field shows its own messages now under `showMessages`. */
export function messagesShown<V>(
  state: FieldState<V>,
  showMessages: ShowMessages = "touched",
): boolean {
  return showMessages === "always" || state.revealed;
}

/** The messages the field shows now under `showMessages`: all of them, or none. */
export function shownMessages<V>(
  state: FieldState<V>,
  showMessages: ShowMessages = "touched",
): FieldMessage[] {
  return messagesShown(state, showMessages) ? fieldMessages(state) : [];
}
