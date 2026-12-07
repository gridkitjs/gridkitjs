import {
  createCodeResolver,
  keyText,
  maxCountRule,
  parsed,
  requiredChoiceRule,
  sameKey,
  toKeyList,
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
  type ValidatorContext,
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
import { listFormat } from "../choice/selectModel";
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
import type { LookupSource } from "./lookupBaseProps";
import { codeProblem, lookupReading, type LookupShape } from "./lookupModel";

/** What `useLookupField` reads, on every render. */
export interface LookupFieldProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> {
  /** The props the field reads, but for its validators, notices and replies. */
  readonly field: Omit<
    ChoiceFieldProps<V, D>,
    "validators" | "notices" | "replies"
  >;
  readonly ref: Ref<HTMLInputElement> | undefined;
  readonly shape: LookupShape<K, R, V, D>;
  readonly options: readonly LookupOption<K, R>[];
  readonly valueOptions: readonly LookupOption<K, R>[];
  readonly source: LookupSource<LookupOption<K, R>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<LookupOption<K, R>> | undefined;
  readonly match: MatchMode | OptionMatcher<LookupOption<K, R>>;
  readonly matchFields: readonly string[];
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  /** The most keys the value may hold, with several values. */
  readonly maxCount: number | undefined;
  readonly validate: Validator<V> | readonly Validator<V>[] | undefined;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The typed text changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
  /**
   * A typed code was answered, or `null` for empty text committed. Called
   * before the field takes the reading.
   */
  readonly onAnswer: (answer: CodeAnswer<LookupOption<K, R>> | null) => void;
  /** Nodes outside the code box that focus may move to without ending the edit: the picker dialog. Stable. */
  readonly isInside: (node: Node) => boolean;
}

/** What `useLookupField` gives the lookup. */
export interface LookupField<K extends OptionKey, R, F, V, D extends object> {
  readonly choice: ChoiceField<V, D>;
  /** The keys of the value. */
  readonly chosenKeys: readonly K[];
  readonly catalog: ChoiceOptions<K, R, F>;
  /** The typed text: the field's draft with one value, a query of its own with several. */
  readonly search: ChoiceQuery;
  readonly resolver: CodeResolver<LookupOption<K, R>, F, AbortSignal>;
  /**
   * Answers a typed code against the value's records first, then what is
   * loaded, then the source (a promise, `null` when superseded), noting
   * how it matched for the events that follow.
   */
  readonly resolveCode: (
    text: string,
  ) =>
    | CodeAnswer<LookupOption<K, R>>
    | Promise<CodeAnswer<LookupOption<K, R>> | null>;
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

/**
 * The error of a typed query the resolver answered with no single
 * record, while the query is still the text it answered: several
 * values keep such a query out of the value and flag it.
 */
function queryRule<K extends OptionKey, R, F, V>(
  resolver: CodeResolver<LookupOption<K, R>, F, AbortSignal>,
  query: () => string,
): Validator<V> {
  return (_value, { messages }) => {
    const answer = resolver.getState();
    const text = query();
    return text !== "" &&
      (answer.kind === "resolved" || answer.kind === "failed") &&
      answer.code === text
      ? codeProblem(answer, messages)
      : null;
  };
}

/**
 * A lookup bound to its field: its records and their codes through
 * `useChoiceOptions`, and forms-core's code resolver, which answers a
 * typed code from what is loaded or asks the source.
 *
 * With one value the code box is the field's text, read only by a
 * commit (`readOn: "commit"`) with `resolveText`; the resolver's answer
 * lasts while the field holds the text it read, and any edit, revert,
 * pick or clear resets it, aborting a request. With several the box
 * holds a query of its own, which the lookup resolves itself
 * (`useLookupQuery`), and a query left unmatched is a validator's error.
 */
export function useLookupField<K extends OptionKey, R, F, V, D extends object>({
  field,
  ref,
  shape,
  options,
  valueOptions,
  source,
  filters,
  cache,
  match,
  matchFields,
  onLoadError,
  maxCount,
  validate,
  onQueryChange,
  onQuery,
  onAnswer,
  isInside,
}: LookupFieldProps<K, R, F, V, D>): LookupField<K, R, F, V, D> {
  const { multiple } = shape;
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

  // The field, for a code to be read against what it holds and to word
  // its errors; set once `useChoiceField` has made it.
  const fieldRef = useRef<{
    readonly controller: FieldController<V, D, Event>;
    readonly strings: FormsMessages;
  } | null>(null);
  const latestAnswer = useRef(onAnswer);
  useLayoutEffect(() => {
    latestAnswer.current = onAnswer;
  });
  // How the last code read matched, for the events that reading fires:
  // the resolver may have been reset by the time they are sent.
  const lastRead = useRef<LastRead<K> | null>(null);

  const resolveCode = useCallback(
    (
      text: string,
    ):
      | CodeAnswer<LookupOption<K, R>>
      | Promise<CodeAnswer<LookupOption<K, R>> | null> => {
      const held = fieldRef.current?.controller.getState().value ?? null;
      const heldOptions = shape
        .keys(held)
        .map(optionOf)
        .filter((option) => option !== null);
      const settle = (
        settled: CodeAnswer<LookupOption<K, R>>,
      ): CodeAnswer<LookupOption<K, R>> => {
        lastRead.current = readOf(text, settled);
        latestAnswer.current(settled);
        return settled;
      };
      const answer = resolver.resolve(text, heldOptions);
      return answer instanceof Promise
        ? answer.then((settled) => (settled === null ? null : settle(settled)))
        : settle(answer);
    },
    [optionOf, resolver, shape],
  );

  const resolveText = useCallback(
    function readCode(text: string): ParseResult<V> | Promise<ParseResult<V>> {
      const bound = fieldRef.current;
      if (text.trim() === "" || bound === null) {
        latestAnswer.current(null);
        return parsed(null);
      }
      const { controller, strings } = bound;
      const valueOf = (key: K): V | null => shape.fromKeys([key]);
      const answer = resolveCode(text);
      if (!(answer instanceof Promise)) {
        return lookupReading(answer, strings, valueOf);
      }
      return answer.then((settled) => {
        if (settled !== null) {
          return lookupReading(settled, strings, valueOf);
        }
        // New filters dropped the question while the commit still waits
        // on it: asked again under them. Otherwise the field moved on and
        // ignores this reading.
        return waitsOn(controller.getState(), text)
          ? readCode(text)
          : unreadable<V>(strings.lookupFailed);
      });
    },
    [resolveCode, shape],
  );

  // The query of several values, held apart from the field.
  const typed = useQueryText();
  const readQuery = typed.read;
  const kind = useMemo((): ChoiceKind<V, D> => {
    const matchOf = (
      current: FieldState<V>,
      cause: ChangeCause<Event>,
    ): CodeMatchKind | null => {
      const read = lastRead.current;
      if (cause.source !== "typing" || read === null) {
        return null;
      }
      if (current.draft.kind === "text") {
        return current.draft.text === read.text ? read.match : null;
      }
      const { key } = read;
      return key !== null &&
        shape.keys(current.value).some((held) => sameKey(held, key))
        ? read.match
        : null;
    };
    return {
      defaultFormat: (value, formatContext) => {
        const codes = shape
          .keys(value)
          .map((key) => optionOf(key)?.label ?? keyText(key));
        return multiple
          ? listFormat(formatContext.locale).format(codes)
          : (codes[0] ?? "");
      },
      // Only `read` asks the parser: a commit reads with `resolveText`,
      // and several values change only by their query's own resolving.
      defaultParse: (text, current) =>
        !multiple && text.trim() === "" ? parsed(null) : parsed(current),
      readOn: multiple ? undefined : "commit",
      resolveText: multiple ? undefined : resolveText,
      details: (current, previous, cause) =>
        shape.details(
          current.value,
          previous.value,
          optionOf,
          multiple ? readQuery() : queryOf(current),
          matchOf(current, cause),
        ),
      submitted: (value) => {
        const keys = shape.keys(value).map(keyText);
        return multiple ? keys : [keys[0] ?? ""];
      },
      equals: shape.equals,
      isInside: multiple ? undefined : isInside,
    };
  }, [shape, multiple, optionOf, resolveText, readQuery, isInside]);

  const validators = useMemo(
    (): readonly Validator<V>[] => [
      ...(needsValue ? [requiredChoiceRule<V>()] : []),
      ...(multiple && maxCount !== undefined
        ? [
            (value: V | null, ruleContext: ValidatorContext) =>
              maxCountRule<K>(maxCount)(
                toKeyList(shape.keys(value)),
                ruleContext,
              ),
          ]
        : []),
      ...(multiple ? [queryRule<K, R, F, V>(resolver, readQuery)] : []),
      ...validatorsOf(validate),
    ],
    [needsValue, multiple, maxCount, shape, resolver, readQuery, validate],
  );
  const notices = useCallback(
    (value: V | null, messages: FormsMessages) =>
      missingNotices(shape.keys(value), messages),
    [missingNotices, shape],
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
    !multiple,
    inputRef,
  );
  const { controller, strings } = choice;
  useLayoutEffect(() => {
    fieldRef.current = { controller, strings };
  }, [controller, strings]);
  // One value's answer lasts only while the field holds the text it read.
  useEffect(
    () =>
      multiple
        ? undefined
        : controller.subscribe(() => {
            if (!answersDraft(controller.getState())) {
              resolver.reset();
            }
          }),
    [multiple, controller, resolver],
  );

  const search = useChoiceQuery({
    searchable: true,
    searchText: !multiple,
    keepsFreeText: true,
    controller,
    draft: choice.query,
    typed,
    control: choice.control,
    onQueryChange,
    onQuery,
  });

  const { value } = choice.state;
  const chosenKeys = useMemo(() => shape.keys(value), [shape, value]);
  // The value's records, when nothing holds them yet, are asked of the source.
  const { resolveMissing } = catalog;
  useLayoutEffect(() => {
    resolveMissing(chosenKeys);
  }, [resolveMissing, chosenKeys]);

  return { choice, chosenKeys, catalog, search, resolver, resolveCode, locale };
}
