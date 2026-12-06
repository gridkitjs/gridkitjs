import type { FormsMessages } from "@gridkitjs/forms-core";
import { createLiveAnnouncer } from "../announcer";
import { scheduleTimeout } from "../scheduleTimeout";

export interface ChoiceAnnouncerOptions {
  /** Where `resultCount`, `noMatches` and `selectedCount` come from. */
  readonly messages: Pick<
    FormsMessages,
    "resultCount" | "noMatches" | "selectedCount"
  >;
  /**
   * Milliseconds the results must stay unchanged before they are read,
   * so typing hears one count when it pauses, not one per key. Default 500.
   */
  readonly settleDelay?: number | undefined;
  /** The live region's class, `"gridkit-forms-sr-only"` by default. */
  readonly className?: string | undefined;
}

export interface ChoiceAnnouncer {
  /**
   * The list shows `count` options for `query`: read as `resultCount` or
   * `noMatches` once it has stayed so for `settleDelay`, unless it is
   * what was read last for the same query.
   */
  readonly results: (query: string, count: number) => void;
  /** An option was ticked or unticked: `selectedCount`, read at once. */
  readonly selected: (count: number) => void;
  /** Any other text, read at once. */
  readonly announce: (text: string) => void;
  /**
   * The list closed: drops results still settling, and forgets the last
   * read, so the next open reads its count again.
   */
  readonly cancel: () => void;
  /** Replaces the options, from the next call on. */
  readonly setOptions: (options: ChoiceAnnouncerOptions) => void;
  /** Drops what is settling and removes the live region. */
  readonly destroy: () => void;
}

/** What a choice list has read out, and what waits to be. */
type ResultAnnouncement =
  | { readonly kind: "quiet"; readonly last: string | null }
  | {
      readonly kind: "settling";
      readonly last: string | null;
      readonly cancel: () => void;
    }
  | { readonly kind: "destroyed" };

const DEFAULT_SETTLE_DELAY = 500;

/**
 * A polite live region in `container` for what a choice list says that no
 * visual cue carries to a screen reader: how many options a search found,
 * how many are ticked. The active option is not announced: the screen
 * reader reads it from `aria-activedescendant` or focus.
 */
export function createChoiceAnnouncer(
  container: HTMLElement,
  initialOptions: ChoiceAnnouncerOptions,
): ChoiceAnnouncer {
  let options = initialOptions;
  const region = createLiveAnnouncer(container, {
    className: options.className,
  });
  let state: ResultAnnouncement = { kind: "quiet", last: null };

  function settle(last: string | null): void {
    if (state.kind === "settling") {
      state.cancel();
    }
    state = { kind: "quiet", last };
  }

  return {
    results(query, count) {
      if (state.kind === "destroyed") {
        return;
      }
      const key = JSON.stringify([query, count]);
      const { last } = state;
      settle(last);
      if (key === last) {
        return;
      }
      const cancel = scheduleTimeout(() => {
        state = { kind: "quiet", last: key };
        const { messages } = options;
        region.announce(
          count === 0 ? messages.noMatches(query) : messages.resultCount(count),
        );
      }, options.settleDelay ?? DEFAULT_SETTLE_DELAY);
      state = { kind: "settling", last, cancel };
    },
    selected(count) {
      if (state.kind !== "destroyed") {
        region.announce(options.messages.selectedCount(count));
      }
    },
    announce(text) {
      if (state.kind !== "destroyed") {
        region.announce(text);
      }
    },
    cancel() {
      if (state.kind !== "destroyed") {
        settle(null);
      }
    },
    setOptions(next) {
      options = next;
    },
    destroy() {
      if (state.kind === "destroyed") {
        return;
      }
      settle(null);
      state = { kind: "destroyed" };
      region.destroy();
    },
  };
}
