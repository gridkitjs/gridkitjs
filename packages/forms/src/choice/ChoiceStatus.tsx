import type { FormsMessages, SourceState } from "@gridkitjs/forms-core";
import { classNames } from "../field/parts";
import type { Creation } from "./useCreateOption";

/** What the status line under the list says. */
export interface Status {
  readonly kind: "loading" | "empty" | "error" | "hint";
  readonly text: string;
}

/** Where a choice list stands, for its status line. */
export interface StatusContext<O, F> {
  readonly query: string;
  /** The source's state, or `null` for a local list. */
  readonly source: SourceState<O, F> | null;
  /** The source's `minQueryLength`. */
  readonly minLength: number;
  readonly creation: Creation;
  readonly optionCount: number;
  /** A "Create" row shows. */
  readonly createRow: boolean;
  readonly strings: FormsMessages;
}

/**
 * The status line under a choice list, or `null` for none: asking for a
 * longer query, a failure, loading, or no options.
 */
export function choiceStatus<O, F>({
  query,
  source,
  minLength,
  creation,
  optionCount,
  createRow,
  strings,
}: StatusContext<O, F>): Status | null {
  if (source !== null && query.trim().length < minLength) {
    return { kind: "hint", text: strings.typeMore(minLength) };
  }
  if (source?.kind === "failed") {
    return { kind: "error", text: strings.optionsFailed };
  }
  if (creation.kind === "failed") {
    return { kind: "error", text: strings.createFailed(creation.text) };
  }
  if (source?.kind === "waiting" || source?.kind === "loading") {
    return { kind: "loading", text: `${strings.loading}…` };
  }
  if (optionCount === 0 && !createRow) {
    return {
      kind: "empty",
      text: query === "" ? strings.noOptions : strings.noMatches(query),
    };
  }
  return null;
}

/** The lines under a choice list: its status, and the limit reached. */
export function ChoiceStatus({
  status,
  limitHint,
}: {
  readonly status: Status | null;
  /** The text saying the most choices are made, or `null`. */
  readonly limitHint: string | null;
}) {
  return (
    <>
      {status !== null && (
        <div
          className={classNames(
            "gridkit-forms-choice-status",
            `is-${status.kind}`,
          )}
          aria-hidden="true"
        >
          {status.text}
        </div>
      )}
      {limitHint !== null && (
        <div className="gridkit-forms-choice-status is-hint" aria-hidden="true">
          {limitHint}
        </div>
      )}
    </>
  );
}
