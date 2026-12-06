import { describe, expect, it, vi } from "vitest";
import type { Schedule } from "../schedule";
import { createOptionCache } from "./optionCache";
import type { ChoiceOption } from "./options";
import {
  filtersKey,
  sameFilters,
  SOURCE_IDLE,
  sourceReducer,
  type AbortFactory,
  type OptionPage,
  type OptionQuery,
  type OptionSearch,
  type OptionSource,
  type SourceState,
} from "./source";
import {
  createOptionSourceController,
  type OptionSourceOptions,
} from "./sourceController";

type City = ChoiceOption<number>;
interface Filters {
  readonly country: string | null;
}

const paris: City = { value: 75, label: "Paris" };
const lyon: City = { value: 69, label: "Lyon" };
const berlin: City = { value: 10, label: "Berlin" };
const bern: City = { value: 30, label: "Bern" };

async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
}

/** A promise and the means to settle it from the test. */
function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
} {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

interface FakeSignal {
  aborted: boolean;
}

/** A signal per request, and every signal made so far. */
function fakeAbort(): { abort: AbortFactory<FakeSignal>; made: FakeSignal[] } {
  const made: FakeSignal[] = [];
  return {
    made,
    abort: () => {
      const signal = { aborted: false };
      made.push(signal);
      return {
        signal,
        abort: () => {
          signal.aborted = true;
        },
      };
    },
  };
}

/** Timers that run when the test says. */
function fakeSchedule(): {
  schedule: Schedule;
  run: () => void;
  count: () => number;
} {
  let timers: (() => void)[] = [];
  return {
    schedule: (callback) => {
      timers.push(callback);
      return () => {
        timers = timers.filter((timer) => timer !== callback);
      };
    },
    run: () => {
      const due = timers;
      timers = [];
      for (const timer of due) {
        timer();
      }
    },
    count: () => timers.length,
  };
}

/** A source whose every search waits for the test to answer it. */
function fakeSource(
  extra: Partial<OptionSource<City, Filters, FakeSignal>> = {},
) {
  const searches: {
    request: OptionSearch<Filters, FakeSignal>;
    answer: ReturnType<typeof deferred<OptionPage<City> | readonly City[]>>;
  }[] = [];
  const source: OptionSource<City, Filters, FakeSignal> = {
    search: (request) => {
      const answer = deferred<OptionPage<City> | readonly City[]>();
      searches.push({ request, answer });
      return answer.promise;
    },
    ...extra,
  };
  return { source, searches };
}

function setup(
  extra: Partial<OptionSource<City, Filters, FakeSignal>> = {},
  overrides: Partial<OptionSourceOptions<City, Filters, FakeSignal>> = {},
) {
  const { source, searches } = fakeSource(extra);
  const signals = fakeAbort();
  const timers = fakeSchedule();
  const options: OptionSourceOptions<City, Filters, FakeSignal> = {
    source,
    filters: { country: "FR" },
    abort: signals.abort,
    schedule: timers.schedule,
    match: (option, text) =>
      option.label.toLowerCase().includes(text.toLowerCase()),
    ...overrides,
  };
  const controller = createOptionSourceController(options);
  const changes = vi.fn();
  controller.subscribe(changes);
  return { controller, searches, signals, timers, changes, options };
}

const query = (
  text: string,
  country: string | null = "FR",
): OptionQuery<Filters> => ({
  text,
  filters: { country },
});

describe("sourceReducer", () => {
  const loading: SourceState<City, Filters> = {
    kind: "loading",
    query: query("pa"),
    request: 2,
    shown: null,
    more: false,
  };

  it("waits, starts and loads a query", () => {
    const waiting = sourceReducer<City, Filters>(SOURCE_IDLE, {
      type: "wait",
      query: query("p"),
    });
    expect(waiting).toEqual({
      kind: "waiting",
      query: query("p"),
      shown: null,
    });
    const started = sourceReducer(waiting, {
      type: "start",
      query: query("p"),
      request: 1,
      more: false,
    });
    expect(started).toMatchObject({ kind: "loading", request: 1 });
    expect(
      sourceReducer(started, {
        type: "page",
        request: 1,
        page: { options: [paris], next: "c2", total: 9 },
      }),
    ).toEqual({
      kind: "loaded",
      query: query("p"),
      result: { options: [paris], next: "c2", total: 9 },
    });
  });

  it("ignores a page or a failure for a request that is not loading", () => {
    expect(
      sourceReducer(loading, {
        type: "page",
        request: 1,
        page: { options: [] },
      }),
    ).toBe(loading);
    expect(
      sourceReducer(loading, { type: "fail", request: 3, error: "x" }),
    ).toBe(loading);
    expect(
      sourceReducer<City, Filters>(SOURCE_IDLE, {
        type: "page",
        request: 1,
        page: { options: [] },
      }),
    ).toBe(SOURCE_IDLE);
  });

  it("keeps showing the last result while the next query waits and loads", () => {
    const loaded: SourceState<City, Filters> = {
      kind: "loaded",
      query: query("p"),
      result: { options: [paris], next: null, total: null },
    };
    const waiting = sourceReducer(loaded, { type: "wait", query: query("pa") });
    expect(waiting).toMatchObject({ shown: { options: [paris] } });
    const started = sourceReducer(waiting, {
      type: "start",
      query: query("pa"),
      request: 4,
      more: false,
    });
    expect(started).toMatchObject({ shown: { options: [paris] } });
  });

  it("appends a next page to the pages before it", () => {
    const more = sourceReducer<City, Filters>(
      {
        kind: "loaded",
        query: query(""),
        result: { options: [paris], next: 1, total: 3 },
      },
      { type: "start", query: query(""), request: 5, more: true },
    );
    expect(
      sourceReducer(more, {
        type: "page",
        request: 5,
        page: { options: [lyon], next: null },
      }),
    ).toEqual({
      kind: "loaded",
      query: query(""),
      result: { options: [paris, lyon], next: null, total: 3 },
    });
  });

  it("holds a failure's error, with what it showed", () => {
    const failed = sourceReducer(
      { ...loading, shown: { options: [paris], next: null, total: null } },
      { type: "fail", request: 2, error: new Error("offline") },
    );
    expect(failed).toEqual({
      kind: "failed",
      query: query("pa"),
      request: 2,
      error: new Error("offline"),
      shown: { options: [paris], next: null, total: null },
      more: false,
    });
  });

  it("shows a result known without a request, and resets to idle", () => {
    const shown = sourceReducer(loading, {
      type: "show",
      query: query("pa"),
      result: { options: [paris], next: null, total: 1 },
    });
    expect(shown).toMatchObject({ kind: "loaded" });
    expect(sourceReducer(shown, { type: "reset" })).toBe(SOURCE_IDLE);
    expect(sourceReducer(SOURCE_IDLE, { type: "reset" })).toBe(SOURCE_IDLE);
  });
});

describe("filters", () => {
  it("compares filter values by value", () => {
    expect(sameFilters({ a: 1, b: "x" }, { b: "x", a: 1 })).toBe(true);
    expect(sameFilters({ a: 1, gone: undefined }, { a: 1 })).toBe(true);
    expect(sameFilters({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
    expect(sameFilters({ id: 1n }, { id: 1n })).toBe(true);
    expect(sameFilters({ id: 1n }, { id: 1 })).toBe(false);
    expect(sameFilters({ on: new Date(5) }, { on: new Date(5) })).toBe(true);
    expect(sameFilters({ on: new Date(5) }, { on: new Date(6) })).toBe(false);
    expect(sameFilters(null, undefined)).toBe(false);
    expect(sameFilters("1", 1)).toBe(false);
    expect(filtersKey(undefined)).toBe("undefined");
  });
});

describe("createOptionSourceController", () => {
  it("debounces typing into one request", async () => {
    const { controller, searches, timers } = setup();
    controller.query("p");
    controller.query("pa");
    controller.query("par");
    expect(controller.getState()).toMatchObject({ kind: "waiting" });
    expect(timers.count()).toBe(1);
    timers.run();
    await settle();
    expect(searches.map(({ request }) => request.text)).toEqual(["par"]);
    expect(searches[0]?.request).toMatchObject({
      cursor: null,
      pageSize: 50,
      filters: { country: "FR" },
    });
    searches[0]?.answer.resolve([paris]);
    await settle();
    expect(controller.getState()).toEqual({
      kind: "loaded",
      query: query("par"),
      result: { options: [paris], next: null, total: null },
    });
  });

  it("gives each query its own signal and aborts the previous one when a new query starts", async () => {
    const { controller, searches, signals } = setup();
    controller.queryNow("pa");
    await settle();
    expect(signals.made).toHaveLength(1);
    expect(searches[0]?.request.signal).toBe(signals.made[0]);
    controller.query("par");
    expect(signals.made[0]?.aborted).toBe(true);
    controller.queryNow("par");
    await settle();
    expect(signals.made).toHaveLength(2);
    expect(searches[1]?.request.signal).toBe(signals.made[1]);
    expect(signals.made[1]?.aborted).toBe(false);
  });

  it("never lets a slow older answer replace a newer one, even when the source ignores the signal", async () => {
    const { controller, searches } = setup();
    controller.queryNow("pa");
    controller.queryNow("par");
    await settle();
    searches[1]?.answer.resolve([paris]);
    await settle();
    searches[0]?.answer.resolve([paris, lyon]);
    await settle();
    expect(controller.getState()).toMatchObject({
      kind: "loaded",
      query: { text: "par" },
      result: { options: [paris] },
    });
  });

  it("ignores an older failure too", async () => {
    const onError = vi.fn();
    const { controller, searches } = setup({}, { onError });
    controller.queryNow("pa");
    controller.queryNow("par");
    await settle();
    searches[0]?.answer.reject(new Error("aborted"));
    await settle();
    expect(controller.getState()).toMatchObject({ kind: "loading" });
    expect(onError).not.toHaveBeenCalled();
  });

  it("leaves a failed state with its error, and asks again on retry", async () => {
    const onError = vi.fn();
    const { controller, searches } = setup({}, { onError });
    controller.queryNow("par");
    await settle();
    const error = new Error("offline");
    searches[0]?.answer.reject(error);
    await settle();
    expect(controller.getState()).toMatchObject({ kind: "failed", error });
    expect(onError).toHaveBeenCalledWith(error, query("par"));
    controller.retry();
    await settle();
    expect(searches).toHaveLength(2);
    expect(searches[1]?.request.text).toBe("par");
  });

  it("starts a new query when a filter value changes and never serves the old filter's page", async () => {
    const { controller, searches, signals, options } = setup();
    controller.queryNow("ber");
    await settle();
    searches[0]?.answer.resolve([paris]);
    await settle();

    controller.setOptions({ ...options, filters: { country: "DE" } });
    expect(controller.getState()).toMatchObject({
      kind: "loading",
      query: query("ber", "DE"),
      shown: null,
    });
    await settle();
    expect(searches[1]?.request.filters).toEqual({ country: "DE" });
    searches[1]?.answer.resolve([berlin, bern]);
    await settle();
    expect(controller.getState()).toMatchObject({
      result: { options: [berlin, bern] },
    });

    // Back to France: France's page is served from the cache.
    controller.setOptions({ ...options, filters: { country: "FR" } });
    expect(controller.getState()).toMatchObject({
      kind: "loaded",
      result: { options: [paris] },
    });
    expect(searches).toHaveLength(2);
    expect(signals.made).toHaveLength(2);
  });

  it("aborts a request when its filters change and ignores its answer", async () => {
    const { controller, searches, signals, options } = setup();
    controller.queryNow("ber");
    await settle();
    controller.setOptions({ ...options, filters: { country: "DE" } });
    expect(signals.made[0]?.aborted).toBe(true);
    searches[0]?.answer.resolve([paris]);
    await settle();
    expect(controller.getState()).toMatchObject({ kind: "loading" });
  });

  it("treats a new filters object with the same values as no change", async () => {
    const { controller, options } = setup();
    controller.queryNow("p");
    await settle();
    const before = controller.getState();
    controller.setOptions({ ...options, filters: { country: "FR" } });
    expect(controller.getState()).toBe(before);
  });

  it("asks nothing when filters change while no list shows", () => {
    const { controller, searches, options } = setup();
    controller.setOptions({ ...options, filters: { country: "DE" } });
    expect(controller.getState()).toBe(SOURCE_IDLE);
    expect(searches).toHaveLength(0);
  });

  it("answers a repeated query from the cache at once", async () => {
    const { controller, searches, timers } = setup();
    controller.queryNow("pa");
    await settle();
    searches[0]?.answer.resolve({ options: [paris], total: 1 });
    await settle();
    controller.query("par");
    controller.query("pa");
    expect(timers.count()).toBe(0);
    expect(controller.getState()).toMatchObject({
      kind: "loaded",
      result: { options: [paris], total: 1 },
    });
    expect(searches).toHaveLength(1);
  });

  it("asks again once a cached page is stale", async () => {
    let clock = 0;
    const cache = createOptionCache<City>({ maxAge: 1000, now: () => clock });
    const { controller, searches } = setup({}, { cache });
    controller.queryNow("pa");
    await settle();
    searches[0]?.answer.resolve([paris]);
    await settle();
    clock = 1001;
    controller.queryNow("pa");
    expect(controller.getState()).toMatchObject({ kind: "loading" });
  });

  it("loads more pages and appends them", async () => {
    const { controller, searches } = setup();
    controller.queryNow("");
    await settle();
    searches[0]?.answer.resolve({
      options: [paris],
      next: "after-75",
      total: 2,
    });
    await settle();
    controller.loadMore();
    await settle();
    expect(searches[1]?.request.cursor).toBe("after-75");
    searches[1]?.answer.resolve({ options: [lyon], next: null });
    await settle();
    expect(controller.getState()).toMatchObject({
      result: { options: [paris, lyon], next: null, total: 2 },
    });
    controller.loadMore();
    expect(searches).toHaveLength(2);
  });

  it("retries a failed next page as a next page", async () => {
    const { controller, searches } = setup();
    controller.queryNow("");
    await settle();
    searches[0]?.answer.resolve({ options: [paris], next: 2 });
    await settle();
    controller.loadMore();
    await settle();
    searches[1]?.answer.reject(new Error("offline"));
    await settle();
    expect(controller.getState()).toMatchObject({
      kind: "failed",
      more: true,
      shown: { options: [paris] },
    });
    controller.retry();
    await settle();
    expect(searches[2]?.request.cursor).toBe(2);
  });

  it("matches a local source's whole list without asking again", async () => {
    const { controller, searches } = setup({ filtering: "local" });
    controller.query("l");
    await settle();
    expect(searches[0]?.request.text).toBe("");
    searches[0]?.answer.resolve([paris, lyon, berlin]);
    await settle();
    expect(controller.getState()).toMatchObject({
      result: { options: [lyon, berlin] },
    });
    controller.query("ly");
    expect(controller.getState()).toMatchObject({
      query: { text: "ly" },
      result: { options: [lyon], total: 1 },
    });
    expect(searches).toHaveLength(1);
  });

  it("asks nothing for text shorter than the minimum", async () => {
    const { controller, searches, timers } = setup({ minQueryLength: 2 });
    controller.query("p");
    expect(controller.getState()).toBe(SOURCE_IDLE);
    expect(timers.count()).toBe(0);
    controller.query("pa");
    timers.run();
    await settle();
    expect(searches).toHaveLength(1);
  });

  it("asks at once with no debounce", async () => {
    const { controller, searches } = setup({ debounce: 0 });
    controller.query("p");
    await settle();
    expect(searches).toHaveLength(1);
  });

  it("releases its timer and request on close and destroy", async () => {
    const { controller, signals, timers, searches } = setup();
    controller.query("p");
    controller.close();
    expect(timers.count()).toBe(0);
    expect(controller.getState()).toBe(SOURCE_IDLE);
    controller.queryNow("p");
    await settle();
    controller.destroy();
    expect(signals.made[0]?.aborted).toBe(true);
    searches[0]?.answer.resolve([paris]);
    await settle();
    expect(controller.getState()).toBe(SOURCE_IDLE);
    controller.queryNow("pa");
    expect(controller.getState()).toMatchObject({ kind: "loading" });
  });

  it("forgets cached pages and asks again on invalidate", async () => {
    const { controller, searches } = setup();
    controller.queryNow("p");
    await settle();
    searches[0]?.answer.resolve([paris]);
    await settle();
    controller.invalidate();
    await settle();
    expect(searches).toHaveLength(2);
  });

  it("tells its listeners about each change", async () => {
    const { controller, searches, changes } = setup();
    controller.queryNow("p");
    expect(changes).toHaveBeenCalledTimes(1);
    await settle();
    searches[0]?.answer.resolve([paris]);
    await settle();
    // The labels the page brought, then the loaded state.
    expect(changes).toHaveBeenCalledTimes(3);
    controller.loadMore();
    expect(changes).toHaveBeenCalledTimes(3);
  });
});

describe("labels", () => {
  function resolvingSource() {
    const calls: { keys: readonly number[]; filters: Filters }[] = [];
    const answers: ReturnType<typeof deferred<readonly City[]>>[] = [];
    const resolve: NonNullable<
      OptionSource<City, Filters, FakeSignal>["resolve"]
    > = (keys, { filters }) => {
      calls.push({ keys, filters });
      const answer = deferred<readonly City[]>();
      answers.push(answer);
      return answer.promise;
    };
    return { resolve, calls, answers };
  }

  it("calls resolve once for keys asked together, across inputs sharing a cache", async () => {
    const { resolve, calls, answers } = resolvingSource();
    const cache = createOptionCache<City>();
    const first = setup({ resolve }, { cache });
    const second = setup({ resolve }, { cache });
    first.controller.resolve([75, 69]);
    second.controller.resolve([69, 10]);
    expect(first.controller.lookup(75)).toEqual({ kind: "resolving" });
    await settle();
    expect(calls).toEqual([{ keys: [75, 69, 10], filters: { country: "FR" } }]);
    answers[0]?.resolve([paris, lyon]);
    await settle();
    expect(second.controller.lookup(69)).toEqual({
      kind: "known",
      option: lyon,
    });
    expect(first.controller.lookup(10)).toEqual({ kind: "missing" });
    expect(first.changes).toHaveBeenCalled();
    expect(cache.getVersion()).toBe(1);
    first.controller.resolve([75, 10]);
    await settle();
    expect(calls).toHaveLength(1);
  });

  it("asks again for keys whose resolve failed", async () => {
    const { resolve, calls, answers } = resolvingSource();
    const { controller } = setup({ resolve });
    controller.resolve([75]);
    await settle();
    answers[0]?.reject(new Error("offline"));
    await settle();
    expect(controller.lookup(75)).toEqual({ kind: "unresolved" });
    controller.resolve([75]);
    await settle();
    expect(calls).toHaveLength(2);
  });

  it("leaves keys unresolved without a resolve, and learns labels from pages", async () => {
    const { controller, searches } = setup();
    controller.resolve([75]);
    expect(controller.lookup(75)).toEqual({ kind: "unresolved" });
    controller.queryNow("p");
    await settle();
    searches[0]?.answer.resolve([paris]);
    await settle();
    expect(controller.lookup(75)).toEqual({ kind: "known", option: paris });
  });

  it("knows options added by hand", () => {
    const cache = createOptionCache<City>();
    cache.addOptions([paris]);
    expect(cache.lookup(75)).toEqual({ kind: "known", option: paris });
  });
});

describe("createOptionCache", () => {
  it("keeps the most recently used queries", () => {
    const cache = createOptionCache<City>({ maxQueries: 2 });
    const key = (text: string) => ({ text, filters: "f", cursor: null });
    cache.storePage(key("a"), { options: [paris] });
    cache.storePage(key("b"), { options: [lyon] });
    expect(cache.readPage(key("a"))).not.toBeNull();
    cache.storePage(key("c"), { options: [berlin] });
    expect(cache.readPage(key("b"))).toBeNull();
    expect(cache.readPage(key("a"))).not.toBeNull();
    expect(cache.readPage(key("c"))).not.toBeNull();
  });

  it("drops a query's later pages when its first page comes again", () => {
    const cache = createOptionCache<City>();
    cache.storePage(
      { text: "", filters: "f", cursor: null },
      { options: [paris], next: 1 },
    );
    cache.storePage({ text: "", filters: "f", cursor: 1 }, { options: [lyon] });
    expect(
      cache.readPage({ text: "", filters: "f", cursor: 1 }),
    ).not.toBeNull();
    cache.storePage(
      { text: "", filters: "f", cursor: null },
      { options: [paris] },
    );
    expect(cache.readPage({ text: "", filters: "f", cursor: 1 })).toBeNull();
  });

  it("tells subscribers when a page brings a new option", () => {
    const cache = createOptionCache<City>();
    const listener = vi.fn();
    const unsubscribe = cache.subscribe(listener);
    cache.storePage(
      { text: "", filters: "f", cursor: null },
      { options: [paris] },
    );
    cache.storePage(
      { text: "p", filters: "f", cursor: null },
      { options: [paris] },
    );
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    cache.storePage(
      { text: "", filters: "f", cursor: null },
      { options: [lyon] },
    );
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
