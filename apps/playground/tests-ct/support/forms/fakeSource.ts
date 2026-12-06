import type { ChoiceOption, OptionSource } from "@gridkitjs/forms";

/** How a fake source answers; plain data, so a test can pass it as a prop. */
export interface FakeSourceConfig {
  /** Milliseconds each answer takes. Default 300. */
  readonly delay?: number;
  /** The first query with text answers this many milliseconds instead. */
  readonly firstTextDelay?: number;
  readonly debounce?: number;
  readonly pageSize?: number;
  readonly minQueryLength?: number;
  /** Answers how many match in all. */
  readonly total?: boolean;
  /** Gives the source a `resolve`, for labels of a value not loaded. */
  readonly resolve?: boolean;
  /** Gives the source an `allKeys`, for "select all" past the loaded pages. */
  readonly allKeys?: boolean;
}

/** What the harness changes on a fake source while it runs. */
export interface FakeSourceControls {
  /** Whether this request fails: once after "Fail next request". */
  readonly takeFailure: () => boolean;
  readonly log: (line: string) => void;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/**
 * A server over `options` that filters by label, answers after a delay
 * and writes each request to `controls.log`: `search "fr" 0`, then
 * `answer "fr" 0`, or `abort "fr"` when the input drops it.
 */
export function fakeSource<T>(
  options: readonly ChoiceOption<string, T>[],
  config: FakeSourceConfig,
  controls: FakeSourceControls,
): OptionSource<ChoiceOption<string, T>> {
  let firstText = true;
  const matching = (text: string): readonly ChoiceOption<string, T>[] => {
    const wanted = text.trim().toLowerCase();
    return wanted === ""
      ? options
      : options.filter((option) => option.label.toLowerCase().includes(wanted));
  };
  return {
    debounce: config.debounce ?? 100,
    pageSize: config.pageSize,
    minQueryLength: config.minQueryLength,
    search: async ({ text, cursor, pageSize, signal }) => {
      const start = typeof cursor === "number" ? cursor : 0;
      controls.log(`search "${text}" ${String(start)}`);
      let delay = config.delay ?? 300;
      if (text !== "" && firstText) {
        firstText = false;
        delay = config.firstTextDelay ?? delay;
      }
      try {
        await wait(delay, signal);
      } catch (error) {
        controls.log(`abort "${text}"`);
        throw error;
      }
      if (controls.takeFailure()) {
        controls.log(`fail "${text}"`);
        throw new Error("The server is down");
      }
      controls.log(`answer "${text}" ${String(start)}`);
      const found = matching(text);
      const end = start + pageSize;
      return {
        options: found.slice(start, end),
        next: end < found.length ? end : null,
        total: config.total === true ? found.length : undefined,
      };
    },
    resolve:
      config.resolve === true
        ? async (keys, { signal }) => {
            controls.log(`resolve ${keys.join(",")}`);
            await wait(config.delay ?? 300, signal);
            return options.filter((option) => keys.includes(option.value));
          }
        : undefined,
    allKeys:
      config.allKeys === true
        ? async ({ text }, signal) => {
            controls.log(`allKeys "${text}"`);
            await wait(config.delay ?? 300, signal);
            return matching(text).map((option) => option.value);
          }
        : undefined,
  };
}
