import type { AbortFactory } from "../choice/source";
import {
  toFieldMessage,
  type FieldMessage,
  type FieldMessageInput,
} from "../messages/fieldMessage";
import {
  WARNINGS_IDLE,
  warningReducer,
  type WarningAction,
  type WarningCheck,
} from "./warningCheck";

/**
 * What a warning rule reads besides the value. `S` is the abort signal's
 * type: forms-core has no `AbortSignal`, so whoever makes the store hands
 * it an `AbortFactory`.
 */
export interface WarningContext<Values = unknown, S = unknown> {
  /** The field's name. */
  readonly name: string;
  /** The form's values: a form library's, or `undefined` without one. */
  readonly values: Values;
  /** Aborted when a newer run of the field's rules starts, or the field goes. */
  readonly signal: S;
}

/** What a warning rule answers: a message, or none. */
type WarningAnswer = FieldMessageInput | null | undefined;

/**
 * A warning for a field's value, or none, at once or later. A message
 * without a severity, or with `"error"`, shows as a `"warning"`: a warning
 * never blocks.
 */
export type WarningRule<V, Values = unknown, S = unknown> = (
  value: V | null,
  context: WarningContext<Values, S>,
) => WarningAnswer | Promise<WarningAnswer>;

/** One field's rules, and how to read what they check. */
export interface WarningField<V, Values = unknown, S = unknown> {
  /** Read at each run, so a field may swap its rules between runs. */
  readonly rules: readonly WarningRule<V, Values, S>[];
  /** The field's value and the form's values, now. */
  readonly read: () => { readonly value: V | null; readonly values: Values };
}

/** The warnings one field shows. */
export interface FieldWarnings {
  readonly name: string;
  readonly messages: readonly FieldMessage[];
}

/**
 * The warnings of a form's fields, run apart from its validation: a
 * warning never blocks a commit or a submit.
 */
export interface WarningStore<S = unknown> {
  /**
   * Adds a field's rules under `name`, in place of a field registered
   * under the same name, and returns what removes it again, with its
   * warnings.
   */
  readonly register: <V, Values>(
    name: string,
    field: WarningField<V, Values, S>,
  ) => () => void;
  /** Runs one field's rules now; a run still going for it is aborted and its answer ignored. */
  readonly run: (name: string) => void;
  /**
   * Runs every field's rules and resolves with the warnings once all have
   * answered: the read for a submit, which also catches a value never
   * committed, such as a default.
   */
  readonly check: () => Promise<readonly FieldWarnings[]>;
  /** The warnings `name` shows: the same array until they change. */
  readonly get: (name: string) => readonly FieldMessage[];
  /**
   * The fields showing a warning, in the order they registered: the same
   * array until something changes.
   */
  readonly list: () => readonly FieldWarnings[];
  /** Drops the warnings of `name`, or of every field, aborting their runs. */
  readonly clear: (name?: string) => void;
  /** Calls `listener` whenever the warnings shown change, and returns what stops it. */
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Aborts every run and forgets every field and listener. Silent, and the
   * store stays usable, so a second mount can use it again.
   */
  readonly destroy: () => void;
}

export interface WarningStoreOptions<S> {
  /** Makes each run's signal and the function that aborts it. */
  readonly abort: AbortFactory<S>;
  /** A rule threw or rejected; it counts as no warning either way. */
  readonly onError?: ((error: unknown, name: string) => void) | undefined;
}

interface Run {
  readonly attempt: number;
  readonly abort: () => void;
}

interface Entry<S> {
  /** Calls every rule with the field's value: each one's answer, or the promise of it. */
  readonly evaluate: (signal: S) => (WarningAnswer | Promise<WarningAnswer>)[];
  check: WarningCheck;
  run: Run | null;
  /** Whoever waits for the field's run to end: `check()`. */
  waiters: (() => void)[];
}

function isPromise(
  answer: WarningAnswer | Promise<WarningAnswer>,
): answer is Promise<WarningAnswer> {
  return answer instanceof Promise;
}

/** Whether every rule answered at once. */
function answeredAtOnce(
  answers: readonly (WarningAnswer | Promise<WarningAnswer>)[],
): answers is readonly WarningAnswer[] {
  return !answers.some(isPromise);
}

/** What rules answered, as the warnings a field shows. */
function toWarnings(answers: readonly WarningAnswer[]): FieldMessage[] {
  return answers.flatMap((answer) => {
    if (answer === null || answer === undefined) {
      return [];
    }
    const message = toFieldMessage(answer, "validate");
    return [
      message.severity === "error"
        ? { ...message, severity: "warning" as const }
        : message,
    ];
  });
}

/**
 * A store of warning rules for one form. Each run of a field's rules gets
 * its own signal and attempt number; a newer run, `clear`, removing the
 * field and `destroy` abort it, and its late answer is dropped.
 */
export function createWarningStore<S>(
  options: WarningStoreOptions<S>,
): WarningStore<S> {
  const { abort, onError } = options;
  const report = (error: unknown, name: string): void => {
    onError?.(error, name);
  };
  const entries = new Map<string, Entry<S>>();
  const listeners = new Set<() => void>();
  let lastAttempt = 0;
  let listed: readonly FieldWarnings[] | null = null;

  function changed(): void {
    listed = null;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function release(entry: Entry<S>): void {
    entry.run?.abort();
    entry.run = null;
    const waiters = entry.waiters;
    entry.waiters = [];
    for (const waiter of waiters) {
      waiter();
    }
  }

  function transition(entry: Entry<S>, action: WarningAction): void {
    const before = entry.check;
    entry.check = warningReducer(before, action);
    if (entry.check.kind === "idle") {
      release(entry);
    }
    if (entry.check.messages !== before.messages) {
      changed();
    }
  }

  function answer(
    entry: Entry<S>,
    attempt: number,
    answers: readonly WarningAnswer[],
  ): void {
    if (entry.run?.attempt !== attempt) {
      return;
    }
    entry.run = null;
    transition(entry, {
      type: "answer",
      attempt,
      messages: toWarnings(answers),
    });
  }

  function run(name: string): void {
    const entry = entries.get(name);
    if (entry === undefined) {
      return;
    }
    entry.run?.abort();
    lastAttempt += 1;
    const attempt = lastAttempt;
    const made = abort();
    entry.run = { attempt, abort: made.abort };
    transition(entry, { type: "start", attempt });

    const answers = entry.evaluate(made.signal);
    if (answeredAtOnce(answers)) {
      answer(entry, attempt, answers);
      return;
    }
    void Promise.all(
      answers.map((pending) =>
        Promise.resolve(pending).catch((error: unknown) => {
          // A rule of an abandoned run may reject because it was aborted.
          if (entry.run?.attempt === attempt) {
            report(error, name);
          }
          return null;
        }),
      ),
    ).then((settled) => {
      answer(entry, attempt, settled);
    });
  }

  function settled(name: string): Promise<void> {
    const entry = entries.get(name);
    if (entry === undefined || entry.check.kind === "idle") {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      entry.waiters.push(resolve);
    });
  }

  function list(): readonly FieldWarnings[] {
    listed ??= [...entries]
      .filter(([, entry]) => entry.check.messages.length > 0)
      .map(([name, entry]) => ({ name, messages: entry.check.messages }));
    return listed;
  }

  function remove(name: string, entry: Entry<S>): void {
    release(entry);
    entries.delete(name);
    if (entry.check.messages.length > 0) {
      changed();
    }
  }

  return {
    register(name, field) {
      const entry: Entry<S> = {
        evaluate: (signal) => {
          const { value, values } = field.read();
          const context = { name, values, signal };
          return field.rules.map((rule) => {
            try {
              return rule(value, context);
            } catch (error) {
              report(error, name);
              return null;
            }
          });
        },
        check: WARNINGS_IDLE,
        run: null,
        waiters: [],
      };
      const replaced = entries.get(name);
      if (replaced !== undefined) {
        remove(name, replaced);
      }
      entries.set(name, entry);
      return () => {
        if (entries.get(name) === entry) {
          remove(name, entry);
        }
      };
    },
    run,
    async check() {
      const names = [...entries.keys()];
      for (const name of names) {
        run(name);
      }
      await Promise.all(names.map(settled));
      return list();
    },
    get(name) {
      return entries.get(name)?.check.messages ?? WARNINGS_IDLE.messages;
    },
    list,
    clear(name) {
      const cleared =
        name === undefined ? [...entries.values()] : [entries.get(name)];
      for (const entry of cleared) {
        if (entry !== undefined) {
          transition(entry, { type: "clear" });
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy() {
      for (const entry of entries.values()) {
        release(entry);
      }
      entries.clear();
      listeners.clear();
      listed = null;
    },
  };
}
