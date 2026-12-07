import {
  addKeys,
  hasKey,
  valueKeys,
  type CodeAnswer,
  type CodeResolution,
  type CodeResolver,
  type CommitTrigger,
  type FieldController,
  type FormsMessages,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { ChoiceAnnouncer } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { ChoiceQuery } from "../choice/useChoiceQuery";
import type { LookupShape } from "./lookupModel";
import type { LookupField } from "./useLookupField";

/** What `useLookupQuery` reads, on every render. */
export interface LookupQueryProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> {
  readonly shape: LookupShape<K, R, V, D>;
  readonly controller: FieldController<V, D, Event>;
  readonly control: HTMLElement | null;
  readonly root: HTMLElement | null;
  readonly search: ChoiceQuery;
  readonly resolver: CodeResolver<LookupOption<K, R>, F, AbortSignal>;
  readonly resolveCode: LookupField<K, R, F, V, D>["resolveCode"];
  /** The most keys the value may hold, or `null`. */
  readonly limit: number | null;
  readonly strings: FormsMessages;
  readonly announcer: () => ChoiceAnnouncer | null;
}

/** What `useLookupQuery` gives the lookup. */
export interface LookupQuery {
  /** The query is being checked with the source. */
  readonly checking: boolean;
  /**
   * Enter and Tab in the code box, in React's capture phase, before the
   * combobox hears them. `listChooses`: the list has a row the keys or
   * the pointer moved to, which Enter chooses instead.
   */
  readonly keyDown: (event: ReactKeyboardEvent, listChooses: boolean) => void;
  /** The query was edited: an answer about the text before no longer stands. */
  readonly edited: () => void;
}

/** Whether `state` answered that no single record has the code: the query stays, flagged. */
function isProblem<O>(state: CodeResolution<O>): boolean {
  return (
    state.kind === "failed" ||
    (state.kind === "resolved" && state.match.kind !== "exact")
  );
}

/**
 * The query of a lookup with several values, read as a code: Enter, Tab
 * and leaving the box resolve it. One record with the code adds its key
 * and empties the query; with Enter it is committed then, with Tab or
 * leaving by the commit that leaving makes. An answer the source gives
 * after focus has gone adds the key as a commit of its own, with no
 * focus events. Any other answer keeps the query, which the field's
 * query rule flags until it is edited.
 *
 * The box's `blur` is heard in the capture phase, ahead of the
 * combobox's listener on the same element, so a key added on leaving is
 * in the value the leaving commits.
 */
export function useLookupQuery<K extends OptionKey, R, F, V, D extends object>({
  shape,
  controller,
  control,
  root,
  search,
  resolver,
  resolveCode,
  limit,
  strings,
  announcer,
}: LookupQueryProps<K, R, F, V, D>): LookupQuery {
  const { multiple } = shape;
  const checking = useSyncExternalStore(
    resolver.subscribe,
    () => multiple && resolver.getState().kind === "resolving",
    () => false,
  );

  /** Whether the resolver is answering, or has answered, the query as it is now. */
  function answering(text: string): boolean {
    const state = resolver.getState();
    return state.kind !== "idle" && state.code === text;
  }

  /** Adds `key` and empties the query; `commit` says how it is committed. */
  function add(
    key: K,
    commit: CommitTrigger | null,
    nativeEvent: Event | null,
  ): void {
    const held = shape.keys(controller.getState().value);
    const next = addKeys(held, [key], limit);
    if (next === held && !hasKey(held, key) && limit !== null) {
      announcer()?.announce(strings.maxChoicesReached(limit));
      return;
    }
    if (next !== held) {
      const value = shape.fromKeys(valueKeys(next));
      if (commit === null) {
        controller.change(value, {
          source: "typing",
          nativeEvent,
          input: null,
        });
      } else {
        controller.pick(value, "typing", commit, nativeEvent);
      }
    }
    search.setTyped("", "typing", nativeEvent);
  }

  /**
   * An answer: `trigger` is the key or the leaving that asked, or `null`
   * for an answer that came later, after Enter or once focus had gone.
   */
  function settle(
    answer: CodeAnswer<LookupOption<K, R>>,
    trigger: "enter" | "tab" | "blur" | null,
    nativeEvent: Event | null,
  ): void {
    const left = controller.getState().phase.kind === "idle";
    if (answer.kind === "resolved" && answer.match.kind === "exact") {
      const key = answer.match.option.value;
      if (trigger === null) {
        add(key, left ? "blur" : "enter", null);
      } else {
        add(key, trigger === "enter" ? "enter" : null, nativeEvent);
      }
      return;
    }
    controller.revalidate();
    // Enter is a commit attempt, which reveals the error as
    // `showMessages` says; leaving makes its own.
    if (trigger === "enter" || (trigger === null && !left)) {
      controller.commit("enter", nativeEvent);
    }
  }

  function resolveQuery(
    trigger: "enter" | "tab" | "blur",
    nativeEvent: Event,
  ): void {
    const text = search.current();
    if (text.trim() === "" || answering(text)) {
      return;
    }
    const answer = resolveCode(text);
    if (!(answer instanceof Promise)) {
      settle(answer, trigger, nativeEvent);
      return;
    }
    void answer.then((settled) => {
      if (settled !== null) {
        settle(settled, null, null);
      }
    });
  }

  const latestResolve = useRef(resolveQuery);
  useLayoutEffect(() => {
    latestResolve.current = resolveQuery;
  });
  useLayoutEffect(() => {
    if (!multiple || control === null) {
      return undefined;
    }
    const onBlur = (event: FocusEvent): void => {
      const to = event.relatedTarget;
      const toChips =
        to instanceof Element &&
        to.closest(".gridkit-forms-chips") !== null &&
        root?.contains(to) === true;
      if (!toChips) {
        latestResolve.current("blur", event);
      }
    };
    control.addEventListener("blur", onBlur, { capture: true });
    return () => {
      control.removeEventListener("blur", onBlur, { capture: true });
    };
  }, [multiple, control, root]);

  const keyDown = (event: ReactKeyboardEvent, listChooses: boolean): void => {
    const { nativeEvent } = event;
    if (
      !multiple ||
      nativeEvent.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      search.current().trim() === ""
    ) {
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !listChooses) {
      event.preventDefault();
      resolveQuery("enter", nativeEvent);
    } else if (event.key === "Tab") {
      resolveQuery("tab", nativeEvent);
    }
  };

  const edited = useCallback(() => {
    if (!multiple) {
      return;
    }
    const flagged = isProblem(resolver.getState());
    resolver.reset();
    if (flagged) {
      controller.revalidate();
    }
  }, [multiple, resolver, controller]);

  return { checking, keyDown, edited };
}
