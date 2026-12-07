import type { ChoiceOption, OptionKey } from "../choice/options";
import type { OptionSource } from "../choice/source";

/**
 * A record as a lookup reads it: an option whose `label` is the code the
 * user types and the field shows. `value` is the key the form holds (an
 * id, or the code itself), `description` the main description, `columns`
 * more text by column id, and `data` the app's whole record.
 */
export type LookupOption<
  K extends OptionKey = OptionKey,
  R = unknown,
> = ChoiceOption<K, R>;

/** A source of records: a choice input's source, plus an optional exact-code check. */
export interface LookupSource<
  O extends ChoiceOption,
  F = undefined,
  S = unknown,
> extends OptionSource<O, F, S> {
  /**
   * The records whose code is `code`, as the app defines "is" (case,
   * padding). Without it, a code no loaded page decides is searched for.
   */
  readonly matchCode?:
    | ((
        code: string,
        context: { readonly filters: F; readonly signal: S },
      ) => Promise<readonly O[]>)
    | undefined;
}

/**
 * How a typed code matched its records:
 *
 * - `exact`: one record has the code.
 * - `several`: more than one has it.
 * - `partial`: none has it, but these records matched the text otherwise
 *   (a code it starts, a description).
 * - `none`: nothing matched.
 */
export type CodeMatch<O> =
  | { readonly kind: "exact"; readonly option: O }
  | { readonly kind: "several"; readonly options: readonly O[] }
  | { readonly kind: "partial"; readonly options: readonly O[] }
  | { readonly kind: "none" };

export type CodeMatchKind = CodeMatch<unknown>["kind"];

/**
 * A lookup's answer to its typed code. `code` is the text as typed;
 * `request` numbers a question to the source, so an older answer is
 * ignored. A minor release may add a member.
 */
export type CodeResolution<O> =
  | { readonly kind: "idle" }
  | {
      readonly kind: "resolving";
      readonly code: string;
      readonly request: number;
    }
  | {
      readonly kind: "resolved";
      readonly code: string;
      readonly match: CodeMatch<O>;
    }
  | { readonly kind: "failed"; readonly code: string; readonly error: unknown };
