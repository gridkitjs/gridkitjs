import {
  foldText,
  type ChoiceOption,
  type CreateEvent,
} from "@gridkitjs/forms-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { isThenable } from "./selectModel";

/** An option the user asked to create: answered at once, awaited, or refused. */
export type Creation =
  | { readonly kind: "idle" }
  | { readonly kind: "waiting"; readonly text: string }
  | { readonly kind: "failed"; readonly text: string };

const NOT_CREATING: Creation = { kind: "idle" };

/** An app's `onCreate`: the option made from the text, at once or awaited, or `null`. */
export type CreateHandler<O> = (
  event: CreateEvent<Event>,
) => O | null | Promise<O | null>;

/** What `useCreateOption` gives the input. */
export interface CreateOption {
  readonly creation: Creation;
  /** Asks `onCreate` for an option made from `text`; one at a time. */
  readonly create: (text: string, nativeEvent: Event) => void;
  /** Drops a creation still awaited, and a failure shown. */
  readonly cancel: () => void;
}

/**
 * Creating an option from search text through the app's `onCreate`. An
 * answer at once is adopted at once; an awaited one shows as `waiting`,
 * then is adopted or shows as `failed`. An answer that arrives after
 * `cancel` or unmount is ignored.
 */
export function useCreateOption<O>(
  onCreate: CreateHandler<O> | undefined,
  adopt: (option: O, nativeEvent: Event | null) => void,
): CreateOption {
  const [creation, setCreation] = useState<Creation>(NOT_CREATING);
  const pending = useRef<{ cancelled: boolean } | null>(null);
  useEffect(
    () => () => {
      if (pending.current !== null) {
        pending.current.cancelled = true;
      }
    },
    [],
  );

  const cancel = (): void => {
    if (pending.current !== null) {
      pending.current.cancelled = true;
      pending.current = null;
    }
    setCreation(NOT_CREATING);
  };

  const create = (text: string, nativeEvent: Event): void => {
    if (onCreate === undefined || creation.kind === "waiting") {
      return;
    }
    const answer = onCreate({ text, nativeEvent });
    if (!isThenable(answer)) {
      if (answer !== null) {
        adopt(answer, nativeEvent);
      }
      return;
    }
    if (pending.current !== null) {
      pending.current.cancelled = true;
    }
    const request = { cancelled: false };
    pending.current = request;
    setCreation({ kind: "waiting", text });
    answer.then(
      (option) => {
        if (request.cancelled) {
          return;
        }
        pending.current = null;
        setCreation(NOT_CREATING);
        if (option !== null) {
          adopt(option, null);
        }
      },
      () => {
        if (!request.cancelled) {
          pending.current = null;
          setCreation({ kind: "failed", text });
        }
      },
    );
  };

  return { creation, create, cancel };
}

/**
 * Options by their folded label, the first of each, for free text that
 * names one: built only when `wanted`.
 */
export function useOptionsByLabel<O extends ChoiceOption>(
  options: readonly O[],
  locale: Intl.LocalesArgument,
  wanted: boolean,
): ReadonlyMap<string, O> {
  return useMemo(() => {
    const found = new Map<string, O>();
    if (wanted) {
      for (const option of options) {
        const label = foldText(option.label, locale).text;
        if (!found.has(label)) {
          found.set(label, option);
        }
      }
    }
    return found;
  }, [options, locale, wanted]);
}
