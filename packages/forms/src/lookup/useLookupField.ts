import {
  createCodeResolver,
  keyText,
  parsed,
  requiredChoiceRule,
  unreadable,
  type ChangeCause,
  type ChangeSource,
  type CodeAnswer,
  type CodeMatchKind,
  type CodeResolver,
  type CodeResolverOptions,
  type FieldController,
  type FieldState,
  type FormsMessages,
  type LoadErrorEvent,
  type LookupOption,
  type MatchMode,
  type OptionCache,
  type OptionKey,
  type OptionMatcher,
  type ParseResult,
  type QueryChangeEvent,
  type Validator,
} from "@gridkitjs/forms-core";
import { abortSignals } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { useFieldContext } from "../field/fieldContext";
import { useInputRef } from "../refs";
import { useFormSettings } from "../settings";
import { validatorsOf } from "../useFieldInput";
import {
  queryOf,
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
  type ChoiceKind,
} from "../choice/useChoiceField";
import {
  useChoiceOptions,
  type ChoiceOptions,
} from "../choice/useChoiceOptions";
import {
  useChoiceQuery,
  useQueryText,
  type ChoiceQuery,
} from "../choice/useChoiceQuery";
import type { LookupSource, SingleLookupDetails } from "./lookupBaseProps";
import { lookupReading, singleLookupDetails } from "./lookupModel";

type Details<K extends OptionKey, R> = SingleLookupDetails<K, R>;

/** What `useLookupField` reads, on every render. */
export interface LookupFieldProps<K extends OptionKey, R, F> {
  /** The props the field reads, but for its validators, notices and replies. */
  readonly field: Omit<
    ChoiceFieldProps<K, Details<K, R>>,
    "validators" | "notices" | "replies"
  >;
  readonly ref: Ref<HTMLInputElement> | undefined;
  readonly options: readonly LookupOption<K, R>[];
  readonly valueOptions: readonly LookupOption<K, R>[];
  readonly source: LookupSource<LookupOption<K, R>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<LookupOption<K, R>> | undefined;
  readonly match: MatchMode | OptionMatcher<LookupOption<K, R>>;
  readonly matchFields: readonly string[];
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  readonly validate: Validator<K> | readonly Validator<K>[] | undefined;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The typed text changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
  /**
   * A commit read the typed code: its answer, or `null` for empty text.
   * Called before the field takes the reading.
   */
  readonly onAnswer: (answer: CodeAnswer<LookupOption<K, R>> | null) => void;
}

/** What `useLookupField` gives the lookup. */
export interface LookupField<K extends OptionKey, R, F> {
  readonly choice: ChoiceField<K, Details<K, R>>;
  /** The key of the value, or none. */
  readonly chosenKeys: readonly K[];
  readonly catalog: ChoiceOptions<K, R, F>;
  readonly search: ChoiceQuery;
  readonly resolver: CodeResolver<LookupOption<K, R>, F, AbortSignal>;
  readonly locale: Intl.LocalesArgument;
}

/**
 * forms-core's code resolver for one lookup, made once, handed the latest
 * options during render (silent, and render-safe) and destroyed on
 * unmount, so a request in flight never outlives the lookup.
 */
function useCodeResolver<K extends OptionKey, R, F>(
  options: CodeResolverOptions<LookupOption<K, R>, F, AbortSignal>,
): CodeResolver<LookupOption<K, R>, F, AbortSignal> {
  const [resolver] = useState(() => createCodeResolver(options));
  resolver.setOptions(options);
  useEffect(
    () => () => {
      resolver.destroy();
    },
    [resolver],
  );
  return resolver;
}

/** Whether `state` is still reading `text` with the resolver: a commit waits on it. */
function waitsOn<V>(state: FieldState<V>, text: string): boolean {
  const { draft } = state;
  return (
    draft.kind === "text" &&
    draft.reading.kind === "resolving" &&
    draft.text === text
  );
}

/** Whether the resolver's answer is about `state`'s text: typed text being or already read. */
function answersDraft<V>(state: FieldState<V>): boolean {
  const { draft } = state;
  return (
    draft.kind === "text" &&
    (draft.reading.kind === "resolving" || draft.reading.kind === "unreadable")
  );
}

/** A code read, and how it matched: `key` is the exact match's. */
interface LastRead<K> {
  readonly text: string;
  readonly match: CodeMatchKind | null;
  readonly key: K | null;
}

function readOf<K extends OptionKey, R>(
  text: string,
  answer: CodeAnswer<LookupOption<K, R>>,
): LastRead<K> {
  if (answer.kind === "failed") {
    return { text, match: null, key: null };
  }
  const { match } = answer;
  return {
    text,
    match: match.kind,
    key: match.kind === "exact" ? match.option.value : null,
  };
}

const NO_KEYS: readonly never[] = [];

/**
 * A lookup bound to its field: its records and their codes through
 * `useChoiceOptions`, its typed code read only by a commit
 * (`readOn: "commit"`) through forms-core's code resolver, which answers
 * from what is loaded or asks the source, and its query, the typed text,
 * which the suggestions search for. The resolver's answer lasts while
 * the field holds the text it read; any edit, revert, pick or clear
 * resets it, aborting a request.
 */
export function useLookupField<K extends OptionKey, R, F>({
  field,
  ref,
  options,
  valueOptions,
  source,
  filters,
  cache,
  match,
  matchFields,
  onLoadError,
  validate,
  onQueryChange,
  onQuery,
  onAnswer,
}: LookupFieldProps<K, R, F>): LookupField<K, R, F> {
  const settings = useFormSettings();
  const context = useFieldContext();
  const needsValue = field.required === true || context?.required === true;
  // The locale `useChoiceField` settles on, wanted before it is called.
  const locale = field.locale ?? (context?.settings ?? settings).locale;

  const catalog = useChoiceOptions<K, R, F>({
    options,
    valueOptions,
    source,
    filters,
    cache,
    match,
    matchFields,
    locale,
    onLoadError,
    resolves: true,
  });
  const { optionOf, missingNotices } = catalog;
  const resolver = useCodeResolver<K, R, F>({
    source,
    options: source === undefined ? options : undefined,
    // Without filters of the app's, `F` is `undefined`.
    filters: filters as F,
    abort: abortSignals,
    cache: catalog.controller.getCache(),
    locale,
    matchFields,
    onError: (error, query) => {
      onLoadError?.({ error, query });
    },
  });

  // The field, for the reading to ask what it holds and to word its
  // errors; set once `useChoiceField` has made it.
  const fieldRef = useRef<{
    readonly controller: FieldController<K, Details<K, R>, Event>;
    readonly strings: FormsMessages;
  } | null>(null);
  const latestAnswer = useRef(onAnswer);
  useLayoutEffect(() => {
    latestAnswer.current = onAnswer;
  });
  // How the last code read matched, for the events that reading fires:
  // the resolver may have been reset by the time they are sent.
  const lastRead = useRef<LastRead<K> | null>(null);

  const resolveText = useCallback(
    function resolveCode(
      text: string,
    ): ParseResult<K> | Promise<ParseResult<K>> {
      if (text.trim() === "") {
        latestAnswer.current(null);
        return parsed(null);
      }
      const bound = fieldRef.current;
      if (bound === null) {
        return parsed(null);
      }
      const { controller, strings } = bound;
      const held = controller.getState().value;
      const heldOption = held === null ? null : optionOf(held);
      const answer = resolver.resolve(
        text,
        heldOption === null ? [] : [heldOption],
      );
      const settle = (
        settled: CodeAnswer<LookupOption<K, R>>,
      ): ParseResult<K> => {
        lastRead.current = readOf(text, settled);
        latestAnswer.current(settled);
        return lookupReading(settled, strings);
      };
      if (!(answer instanceof Promise)) {
        return settle(answer);
      }
      return answer.then((settled) => {
        if (settled !== null) {
          return settle(settled);
        }
        // New filters dropped the question while the commit still waits
        // on it: asked again under them. Otherwise the field moved on and
        // ignores this reading.
        return waitsOn(controller.getState(), text)
          ? resolveCode(text)
          : unreadable<K>(strings.lookupFailed);
      });
    },
    [optionOf, resolver],
  );

  const kind = useMemo((): ChoiceKind<K, Details<K, R>> => {
    const matchOf = (
      current: FieldState<K>,
      cause: ChangeCause<Event>,
    ): CodeMatchKind | null => {
      const read = lastRead.current;
      if (cause.source !== "typing" || read === null) {
        return null;
      }
      if (current.draft.kind === "text") {
        return current.draft.text === read.text ? read.match : null;
      }
      return read.key !== null && current.value === read.key
        ? read.match
        : null;
    };
    return {
      defaultFormat: (value) =>
        value === null ? "" : (optionOf(value)?.label ?? keyText(value)),
      // Only `read` asks the parser: a commit reads with `resolveText`.
      defaultParse: (text, current) =>
        text.trim() === "" ? parsed(null) : parsed(current),
      readOn: "commit",
      resolveText,
      details: (current, previous, cause) =>
        singleLookupDetails(
          current.value,
          previous.value,
          optionOf,
          queryOf(current),
          matchOf(current, cause),
        ),
      submitted: (value) => [value === null ? "" : keyText(value)],
    };
  }, [optionOf, resolveText]);

  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredChoiceRule<K>()] : []),
      ...validatorsOf(validate),
    ],
    [needsValue, validate],
  );
  const notices = useCallback(
    (value: K | null, messages: FormsMessages) =>
      missingNotices(value === null ? NO_KEYS : [value], messages),
    [missingNotices],
  );
  const inputRef = useInputRef(ref);
  const choice = useChoiceField(
    {
      ...field,
      validators,
      notices,
      onInput: (event) => {
        field.onInput?.(event);
        search.report(event.source, event.nativeEvent);
      },
    },
    kind,
    true,
    inputRef,
  );
  const { controller, strings } = choice;
  useLayoutEffect(() => {
    fieldRef.current = { controller, strings };
  }, [controller, strings]);
  // An answer lasts only while the field holds the text it read.
  useEffect(
    () =>
      controller.subscribe(() => {
        if (!answersDraft(controller.getState())) {
          resolver.reset();
        }
      }),
    [controller, resolver],
  );

  const typed = useQueryText();
  const search = useChoiceQuery({
    searchable: true,
    searchText: true,
    keepsFreeText: true,
    controller,
    draft: choice.query,
    typed,
    control: choice.control,
    onQueryChange,
    onQuery,
  });

  const { value } = choice.state;
  const chosenKeys = useMemo(
    () => (value === null ? NO_KEYS : [value]),
    [value],
  );
  // The value's record, when nothing holds it yet, is asked of the source.
  const { resolveMissing } = catalog;
  useLayoutEffect(() => {
    resolveMissing(chosenKeys);
  }, [resolveMissing, chosenKeys]);

  return { choice, chosenKeys, catalog, search, resolver, locale };
}
