import type { FieldMessage } from "../messages/fieldMessage";
import type { ParseResult } from "../parse";
import type { CommitTrigger } from "./events";
import {
  CURRENT_DRAFT,
  IDLE_PHASE,
  revealsMessages,
  unreadableMessage,
  type FieldDraft,
  type FieldPhase,
  type FieldState,
  type RevealMoment,
  type ShowMessages,
} from "./state";

/**
 * A step of a field's edit, as its controller asks for it. Parsing, the
 * app's hooks and value equality are the controller's, which passes their
 * results in (`read.reading`, `sync.equal`).
 *
 * - `focus`: the field gained focus.
 * - `edit`: the user changed the text; it is not read yet.
 * - `resolve`: a commit (`attempt`) waits for the field's `resolveText` to
 *   read the text, as for an asynchronous check.
 * - `read`: how the typed text reads; it ends a `resolve` wait.
 * - `change`: the value changes; `text` is typed text that reads as it, or
 *   `null` to show the value formatted.
 * - `revert`: the draft is put back (a refused change, Escape).
 * - `validated`: what the validators say about the value now.
 * - `check`: an asynchronous `onBeforeCommit` starts deciding.
 * - `accept`, `refuse`: a commit is allowed or refused; `next` is the phase
 *   it leaves the field in.
 * - `blur`: the field lost focus.
 * - `sync`: a controlled value arrived; `equal` says whether it equals the
 *   field's value.
 * - `reveal`: `moment` happened, which shows the messages from now on if
 *   the field's `ShowMessages` says so.
 * - `restart`: the field starts over holding `value`, untouched, with what
 *   the validators say about it (a form library's reset).
 *
 * A commit attempt (`accept`, `refuse`, a `blur` that ends an edit) is a
 * `commit` moment and an `edit` an `input` one, with no `reveal` needed.
 */
export type FieldAction<V> =
  | { readonly type: "focus" }
  | { readonly type: "edit"; readonly text: string }
  | {
      readonly type: "resolve";
      readonly trigger: CommitTrigger;
      readonly attempt: number;
      readonly leaving: boolean;
    }
  | { readonly type: "read"; readonly reading: ParseResult<V> }
  | {
      readonly type: "change";
      readonly value: V | null;
      readonly text: string | null;
    }
  | { readonly type: "revert"; readonly draft: FieldDraft<V> }
  | { readonly type: "validated"; readonly messages: readonly FieldMessage[] }
  | {
      readonly type: "check";
      readonly trigger: CommitTrigger;
      readonly attempt: number;
      readonly leaving: boolean;
    }
  | { readonly type: "accept"; readonly next: "editing" | "leaving" | "idle" }
  | {
      readonly type: "refuse";
      readonly message: FieldMessage;
      readonly next: "editing" | "idle";
    }
  | { readonly type: "blur" }
  | { readonly type: "sync"; readonly value: V | null; readonly equal: boolean }
  | { readonly type: "reveal"; readonly moment: RevealMoment }
  | {
      readonly type: "restart";
      readonly value: V | null;
      readonly validation: readonly FieldMessage[];
    };

type EditPhase<V> = Exclude<FieldPhase<V>, { kind: "idle" }>;

/** `phase` as plain editing, keeping its two values. */
function editing<V>(phase: EditPhase<V>): FieldPhase<V> {
  return phase.kind === "editing"
    ? phase
    : {
        kind: "editing",
        initialValue: phase.initialValue,
        committedValue: phase.committedValue,
      };
}

/**
 * Every transition of a field. Pure: no parsing, no callbacks, no equality
 * of its own. An action that means nothing in the field's phase returns the
 * state unchanged. `showMessages` decides which moments reveal the
 * field's messages.
 */
export function fieldReducer<V>(
  state: FieldState<V>,
  action: FieldAction<V>,
  showMessages: ShowMessages = "touched",
): FieldState<V> {
  const { phase } = state;
  const revealedBy = (moment: RevealMoment): boolean =>
    state.revealed || revealsMessages(showMessages, moment);
  switch (action.type) {
    case "focus":
      if (phase.kind === "idle") {
        return {
          ...state,
          phase: {
            kind: "editing",
            initialValue: state.value,
            committedValue: state.value,
          },
        };
      }
      return phase.kind === "leaving"
        ? { ...state, phase: editing(phase) }
        : state;

    case "edit":
      // An idle field takes no typing: autofill reaches it through a focus.
      return phase.kind === "idle"
        ? state
        : {
            ...state,
            draft: { kind: "text", text: action.text, reading: PENDING },
            refusal: null,
            revealed: revealedBy("input"),
            phase: editing(phase),
          };

    case "resolve":
      return phase.kind === "editing" &&
        state.draft.kind === "text" &&
        state.draft.reading.kind === "pending"
        ? {
            ...state,
            draft: {
              ...state.draft,
              reading: { kind: "resolving", attempt: action.attempt },
            },
            phase: {
              kind: "checking",
              initialValue: phase.initialValue,
              committedValue: phase.committedValue,
              trigger: action.trigger,
              attempt: action.attempt,
              leaving: action.leaving,
            },
          }
        : state;

    case "read":
      if (state.draft.kind !== "text") {
        return state;
      }
      return {
        ...state,
        draft: { ...state.draft, reading: action.reading },
        phase:
          phase.kind === "checking" && isResolving(state.draft)
            ? editing(phase)
            : phase,
      };

    case "change":
      return {
        ...state,
        value: action.value,
        draft:
          action.text === null
            ? CURRENT_DRAFT
            : {
                kind: "text",
                text: action.text,
                reading: { kind: "value", value: action.value },
              },
        refusal: null,
        // A change supersedes a pending check.
        phase: phase.kind === "checking" ? editing(phase) : phase,
      };

    case "revert":
      if (phase.kind !== "checking") {
        return { ...state, draft: action.draft };
      }
      // A pending check is about the value, which a revert leaves; text
      // still being read is what a revert puts back.
      return isResolving(state.draft)
        ? { ...state, draft: action.draft, phase: editing(phase) }
        : state;

    case "validated":
      return { ...state, validation: action.messages };

    case "check":
      return phase.kind === "editing"
        ? {
            ...state,
            phase: {
              kind: "checking",
              initialValue: phase.initialValue,
              committedValue: phase.committedValue,
              trigger: action.trigger,
              attempt: action.attempt,
              leaving: action.leaving,
            },
          }
        : state;

    case "accept":
      if (phase.kind !== "editing" && phase.kind !== "checking") {
        return state;
      }
      return {
        ...state,
        draft:
          unreadableMessage(state.draft) === null ? CURRENT_DRAFT : state.draft,
        refusal: null,
        revealed: revealedBy("commit"),
        phase:
          action.next === "idle"
            ? IDLE_PHASE
            : {
                kind: action.next,
                initialValue: phase.initialValue,
                committedValue: state.value,
              },
      };

    case "refuse":
      if (phase.kind !== "editing" && phase.kind !== "checking") {
        return state;
      }
      return {
        ...state,
        refusal: action.message,
        revealed: revealedBy("commit"),
        phase: action.next === "idle" ? IDLE_PHASE : editing(phase),
      };

    case "blur":
      return blur(state, revealedBy("commit"));

    case "sync":
      return sync(state, action.value, action.equal);

    case "reveal":
      return revealedBy(action.moment) === state.revealed
        ? state
        : { ...state, revealed: true };

    case "restart":
      return {
        value: action.value,
        draft: CURRENT_DRAFT,
        validation: action.validation,
        refusal: null,
        revealed: false,
        phase: restartedPhase(phase, action.value),
      };
  }
}

/**
 * Where a restarted field is: a focused one keeps its focus, both its
 * values the new one, and a pending check or reading is dropped (one whose
 * focus has gone ends idle, its `onBlur` with it).
 */
function restartedPhase<V>(
  phase: FieldPhase<V>,
  value: V | null,
): FieldPhase<V> {
  switch (phase.kind) {
    case "idle":
      return IDLE_PHASE;
    case "checking":
      return phase.leaving
        ? IDLE_PHASE
        : { kind: "editing", initialValue: value, committedValue: value };
    case "editing":
    case "leaving":
      return { kind: phase.kind, initialValue: value, committedValue: value };
  }
}

const PENDING = { kind: "pending" } as const;

/** Whether `draft`'s text is being read by an asynchronous `resolveText`. */
function isResolving<V>(draft: FieldDraft<V>): boolean {
  return draft.kind === "text" && draft.reading.kind === "resolving";
}

/**
 * Focus went. A focused field goes idle, `revealed` as a commit attempt
 * leaves it; this is reached only when leaving commits nothing (unreadable
 * text, a toggle). A pending check notes it, so its answer ends the edit.
 */
function blur<V>(state: FieldState<V>, revealed: boolean): FieldState<V> {
  const { phase } = state;
  switch (phase.kind) {
    case "idle":
      return state;
    case "editing":
      return { ...state, phase: IDLE_PHASE, revealed };
    case "checking":
      return { ...state, phase: { ...phase, leaving: true } };
    case "leaving":
      return { ...state, phase: IDLE_PHASE };
  }
}

/**
 * A controlled value is adopted whenever the user is not typing: always in
 * an idle field, and in a focused one while its draft shows the value. A
 * pending check, or text still being read, holds it off; the next `sync`
 * after the edit ends adopts it.
 */
function sync<V>(
  state: FieldState<V>,
  value: V | null,
  equal: boolean,
): FieldState<V> {
  const { phase } = state;
  if (equal || phase.kind === "checking") {
    return state;
  }
  if (phase.kind === "idle") {
    return { ...state, value, draft: CURRENT_DRAFT, refusal: null };
  }
  return state.draft.kind === "current"
    ? {
        ...state,
        value,
        refusal: null,
        phase: { ...phase, committedValue: value },
      }
    : state;
}
