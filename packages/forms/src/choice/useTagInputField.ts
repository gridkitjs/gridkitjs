import {
  hasError,
  isInvalidTag,
  tagMessages,
  type ChangeSource,
  type ChoiceOption,
  type FieldMessage,
  type LoadErrorEvent,
  type MatchMode,
  type OptionCache,
  type OptionMatcher,
  type QueryChangeEvent,
  type TagDetails,
  type Validator,
} from "@gridkitjs/forms-core";
import type { ChoiceAnnouncer } from "@gridkitjs/forms-dom";
import { useCallback, useMemo, useState, type Ref } from "react";
import { useInputRef } from "../refs";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { NO_OPTIONS } from "./selectModel";
import {
  tagKind,
  tagsValue,
  tagValidators,
  type InvalidTags,
} from "./tagInputModel";
import {
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
} from "./useChoiceField";
import { useChoiceOptions, type ChoiceOptions } from "./useChoiceOptions";
import {
  useChoiceQuery,
  useQueryText,
  type ChoiceQuery,
} from "./useChoiceQuery";
import type { OptionSource } from "./useOptionSource";

type Tags = readonly string[];

/** What `useTagInputField` reads, on every render. */
export interface TagInputFieldProps<T, F> {
  /** The props the field reads, but for its validators, notices and replies. */
  readonly field: Omit<
    ChoiceFieldProps<Tags, TagDetails>,
    "validators" | "notices" | "replies"
  >;
  readonly ref: Ref<HTMLInputElement> | undefined;
  readonly options: readonly ChoiceOption<string, T>[];
  readonly source: OptionSource<ChoiceOption<string, T>, F> | undefined;
  readonly filters: F | undefined;
  readonly cache: OptionCache<ChoiceOption<string, T>> | undefined;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<string, T>>;
  readonly matchFields: readonly string[];
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
  readonly separators: readonly string[];
  readonly allowDuplicates: boolean;
  readonly parseTag: (text: string) => string | null;
  readonly validateTag:
    Validator<string> | readonly Validator<string>[] | undefined;
  readonly invalidTags: InvalidTags;
  readonly maxCount: number | undefined;
  readonly validate: Validator<Tags> | readonly Validator<Tags>[] | undefined;
  readonly announcer: () => ChoiceAnnouncer | null;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The text in the box changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
}

/** What `useTagInputField` gives the tag input. */
export interface TagInputField<T, F> {
  readonly choice: ChoiceField<Tags, TagDetails>;
  readonly catalog: ChoiceOptions<string, T, F>;
  /** The text in the box, which is not the field's: it holds tags. */
  readonly search: ChoiceQuery;
  readonly locale: Intl.LocalesArgument;
  /** Whether a tag is kept but marked: `validateTag` refuses it. */
  readonly isInvalid: (tag: string) => boolean;
  /** The keys of the suggestions already added, which show ticked. */
  readonly chosenKeys: readonly string[];
  /**
   * Adds the tags `texts` read as, leaving the refused ones' text with
   * `rest` in the box, and announcing why they were refused.
   */
  readonly addTags: (
    texts: readonly string[],
    rest: string,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
  /** Removes the tag at `index`, with `source`. */
  readonly removeAt: (
    index: number,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
}

/**
 * A tag input bound to its field: the tags are the value, held through
 * `useChoiceField` with the box's text kept apart (`useChoiceQuery`), and
 * adding or removing a tag changes the value, which commits on Enter on
 * empty text or on leaving. A tag refused as it is added (a duplicate, an
 * invalid one with `invalidTags="refuse"`, one past `maxCount`) leaves its
 * text in the box and shows why, until the text is typed in again.
 */
export function useTagInputField<T, F>({
  field,
  ref,
  options,
  source,
  filters,
  cache,
  match,
  matchFields,
  onLoadError,
  separators,
  allowDuplicates,
  parseTag,
  validateTag,
  invalidTags,
  maxCount,
  validate,
  announcer,
  onQueryChange,
  onQuery,
}: TagInputFieldProps<T, F>): TagInputField<T, F> {
  const settings = useInputSettings(field);
  const { locale, messages } = settings;
  const needsValue =
    field.required === true || settings.field?.required === true;

  const catalog = useChoiceOptions<string, T, F>({
    options,
    valueOptions: NO_OPTIONS,
    source,
    filters,
    cache,
    match,
    matchFields,
    locale,
    onLoadError,
    resolves: false,
  });
  const typed = useQueryText();
  const tagChecks = useMemo(() => validatorsOf(validateTag), [validateTag]);
  const isInvalid = useCallback(
    (tag: string) =>
      invalidTags === "mark" &&
      isInvalidTag(tag, tagChecks, { locale, messages }),
    [invalidTags, tagChecks, locale, messages],
  );
  const kind = useMemo(
    () => tagKind(locale, isInvalid, typed.read),
    [locale, isInvalid, typed.read],
  );
  const validators = useMemo(
    () =>
      tagValidators({ needsValue, maxCount, tagChecks, invalidTags, validate }),
    [needsValue, maxCount, tagChecks, invalidTags, validate],
  );
  const [refusal, setRefusal] = useState<string | null>(null);
  const replies = useMemo(
    (): readonly FieldMessage[] =>
      refusal === null
        ? []
        : [
            {
              severity: "error",
              text: refusal,
              code: "tagRefused",
              source: "validate",
            },
          ],
    [refusal],
  );
  const inputRef = useInputRef(ref);
  const choice = useChoiceField(
    { ...field, validators, replies },
    kind,
    false,
    inputRef,
  );
  const { controller } = choice;
  const search = useChoiceQuery({
    searchable: true,
    searchText: false,
    keepsFreeText: false,
    controller,
    draft: "",
    typed,
    control: choice.control,
    onQueryChange,
    onQuery: (query, changeSource) => {
      if (changeSource === "typing" || changeSource === "paste") {
        setRefusal(null);
      }
      onQuery(query, changeSource);
    },
  });

  const refusalOf = (tag: string, held: Tags): string | null => {
    if (!allowDuplicates && held.includes(tag)) {
      return messages.duplicateTag(tag);
    }
    if (invalidTags === "refuse") {
      const found = tagMessages(tag, tagChecks, { locale, messages });
      if (hasError(found)) {
        return (
          found.find((message) => message.severity === "error")?.text ?? null
        );
      }
    }
    if (maxCount !== undefined && held.length >= maxCount) {
      return messages.maxChoicesReached(maxCount);
    }
    return null;
  };

  const addTags = (
    texts: readonly string[],
    rest: string,
    changeSource: ChangeSource,
    nativeEvent: Event | null,
  ): void => {
    const held = controller.getState().value ?? [];
    const next = [...held];
    const refused: string[] = [];
    let reason: string | null = null;
    for (const text of texts) {
      const tag = parseTag(text);
      if (tag === null) {
        if (text.trim() !== "") {
          refused.push(text.trim());
        }
        continue;
      }
      const refusedFor = refusalOf(tag, next);
      if (refusedFor === null) {
        next.push(tag);
      } else {
        refused.push(text.trim());
        reason ??= refusedFor;
      }
    }
    const left = [...refused, rest]
      .filter((text) => text !== "")
      .join(`${separators[0] ?? ","} `);
    search.setTyped(left, changeSource, nativeEvent);
    if (next.length > held.length) {
      controller.change(tagsValue(next), {
        source: changeSource,
        nativeEvent,
        input: null,
      });
    }
    setRefusal(reason);
    if (reason !== null) {
      announcer()?.announce(reason);
    }
  };

  const removeAt = (
    index: number,
    changeSource: ChangeSource,
    nativeEvent: Event | null,
  ): void => {
    const held = controller.getState().value ?? [];
    const tag = held[index];
    if (tag === undefined) {
      return;
    }
    controller.change(tagsValue(held.toSpliced(index, 1)), {
      source: changeSource,
      nativeEvent,
      input: null,
    });
    announcer()?.announce(messages.choiceRemoved(tag));
  };

  const tags = choice.state.value;
  const { listed } = catalog;
  const chosenKeys = useMemo(
    () =>
      listed
        .filter((option) => tags?.includes(option.label) === true)
        .map((option) => option.value),
    [listed, tags],
  );

  return {
    choice,
    catalog,
    search,
    locale,
    isInvalid,
    chosenKeys,
    addTags,
    removeAt,
  };
}
