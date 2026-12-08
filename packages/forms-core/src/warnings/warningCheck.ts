import type { FieldMessage } from "../messages/fieldMessage";

/**
 * Where one field's warning rules stand. The messages of the last run stay
 * while a newer run is `running`, so a field does not flicker while its
 * rules answer.
 */
export type WarningCheck =
  | { readonly kind: "idle"; readonly messages: readonly FieldMessage[] }
  | {
      readonly kind: "running";
      readonly attempt: number;
      readonly messages: readonly FieldMessage[];
    };

/**
 * What can happen to a field's warnings.
 *
 * - `start`: the rules run, as attempt `attempt`.
 * - `answer`: every rule of attempt `attempt` has answered.
 * - `clear`: the warnings went: a reset, the field restarting, or a run
 *   abandoned.
 */
export type WarningAction =
  | { readonly type: "start"; readonly attempt: number }
  | {
      readonly type: "answer";
      readonly attempt: number;
      readonly messages: readonly FieldMessage[];
    }
  | { readonly type: "clear" };

const NO_MESSAGES: readonly FieldMessage[] = [];

export const WARNINGS_IDLE: WarningCheck = {
  kind: "idle",
  messages: NO_MESSAGES,
};

/** Whether `a` and `b` would show the same. */
function sameMessages(
  a: readonly FieldMessage[],
  b: readonly FieldMessage[],
): boolean {
  return (
    a.length === b.length &&
    a.every((message, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        message.severity === other.severity &&
        message.text === other.text &&
        message.code === other.code &&
        message.source === other.source
      );
    })
  );
}

/**
 * A field's warnings after `action`. Pure. An `answer` whose `attempt` is
 * not the one running is ignored, so a stale run never replaces a newer
 * one. An answer that shows the same as before keeps the same `messages`
 * array, so whoever reads them sees no change.
 */
export function warningReducer(
  state: WarningCheck,
  action: WarningAction,
): WarningCheck {
  switch (action.type) {
    case "start":
      return {
        kind: "running",
        attempt: action.attempt,
        messages: state.messages,
      };
    case "answer":
      if (state.kind !== "running" || state.attempt !== action.attempt) {
        return state;
      }
      return {
        kind: "idle",
        messages: sameMessages(state.messages, action.messages)
          ? state.messages
          : action.messages,
      };
    case "clear":
      return state.kind === "idle" && state.messages.length === 0
        ? state
        : WARNINGS_IDLE;
  }
}
