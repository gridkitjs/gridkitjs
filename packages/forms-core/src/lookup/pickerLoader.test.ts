import { describe, expect, test, vi } from "vitest";

import type { AbortFactory } from "../choice/source";
import type { Schedule } from "../schedule";
import {
  createPickerLoader,
  PICKER_LOAD_IDLE,
  pickerLoadReducer,
  toPickerPage,
  type PickerLoad,
  type PickerLoaderOptions,
  type PickerPage,
} from "./pickerLoader";

interface Query {
  readonly text: string;
  readonly page: number;
}
interface Row {
  readonly id: number;
}
interface Signal {
  aborted: boolean;
}

const rows: readonly Row[] = [{ id: 1 }, { id: 2 }];
const page: PickerPage<Row> = { rows, total: 40 };

/** Lets every promise already settled run its callbacks. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
}

/** Timers that run when the test says. */
function fakeSchedule() {
  let timers: { callback: () => void; delay: number }[] = [];
  const schedule: Schedule = (callback, delay) => {
    const timer = { callback, delay };
    timers.push(timer);
    return () => {
      timers = timers.filter((other) => other !== timer);
    };
  };
  return {
    schedule,
    delays: () => timers.map((timer) => timer.delay),
    run: () => {
      const due = timers;
      timers = [];
      for (const timer of due) {
        timer.callback();
      }
    },
  };
}

function setup(
  overrides: Partial<PickerLoaderOptions<Query, Row, Signal>> = {},
) {
  const calls: {
    query: Query;
    signal: Signal;
    answer: PromiseWithResolvers<PickerPage<Row> | readonly Row[]>;
  }[] = [];
  const timers = fakeSchedule();
  const abort: AbortFactory<Signal> = () => {
    const signal = { aborted: false };
    return {
      signal,
      abort: () => {
        signal.aborted = true;
      },
    };
  };
  const onError = vi.fn();
  const loader = createPickerLoader<Query, Row, Signal>({
    load: (query, signal) => {
      const answer = Promise.withResolvers<PickerPage<Row> | readonly Row[]>();
      calls.push({ query, signal, answer });
      return answer.promise;
    },
    abort,
    schedule: timers.schedule,
    onError,
    ...overrides,
  });
  const changes = vi.fn();
  loader.subscribe(changes);
  const call = (index: number) => {
    const found = calls[index];
    if (found === undefined) {
      throw new Error(`no call ${String(index)}`);
    }
    return found;
  };
  return { loader, calls, call, timers, changes, onError };
}

const acme: Query = { text: "acme", page: 0 };
const acm: Query = { text: "acm", page: 0 };

describe("pickerLoadReducer", () => {
  const loading: PickerLoad<Query, Row> = {
    kind: "loading",
    query: acme,
    request: 2,
    page: null,
  };

  test("wait and start keep the page shown", () => {
    const loaded: PickerLoad<Query, Row> = {
      kind: "loaded",
      query: acm,
      page,
    };
    expect(pickerLoadReducer(loaded, { type: "wait", query: acme })).toEqual({
      kind: "waiting",
      query: acme,
      page,
    });
    expect(
      pickerLoadReducer(loaded, { type: "start", query: acme, request: 3 }),
    ).toEqual({ kind: "loading", query: acme, request: 3, page });
    expect(
      pickerLoadReducer(PICKER_LOAD_IDLE, {
        type: "start",
        query: acme,
        request: 1,
      }),
    ).toEqual({ kind: "loading", query: acme, request: 1, page: null });
  });

  test("an answer or failure for another request is ignored", () => {
    expect(
      pickerLoadReducer(loading, { type: "answer", request: 1, page }),
    ).toBe(loading);
    expect(
      pickerLoadReducer(loading, { type: "fail", request: 1, error: "x" }),
    ).toBe(loading);
    expect(
      pickerLoadReducer(PICKER_LOAD_IDLE, { type: "answer", request: 1, page }),
    ).toBe(PICKER_LOAD_IDLE);
  });

  test("the answer of the request loading is loaded; its failure keeps the page", () => {
    expect(
      pickerLoadReducer(loading, { type: "answer", request: 2, page }),
    ).toEqual({ kind: "loaded", query: acme, page });
    expect(
      pickerLoadReducer(
        { ...loading, page },
        { type: "fail", request: 2, error: "down" },
      ),
    ).toEqual({ kind: "failed", query: acme, error: "down", page });
  });

  test("reset goes idle", () => {
    expect(pickerLoadReducer(loading, { type: "reset" })).toBe(
      PICKER_LOAD_IDLE,
    );
    expect(pickerLoadReducer(PICKER_LOAD_IDLE, { type: "reset" })).toBe(
      PICKER_LOAD_IDLE,
    );
  });
});

describe("toPickerPage", () => {
  test("a bare array is every row there is", () => {
    expect(toPickerPage(rows)).toEqual({ rows, total: 2 });
    expect(toPickerPage(page)).toBe(page);
  });
});

describe("createPickerLoader", () => {
  test("query waits for the debounce, then asks", async () => {
    const { loader, calls, call, timers } = setup();
    loader.query(acme);
    expect(loader.getState()).toEqual({
      kind: "waiting",
      query: acme,
      page: null,
    });
    expect(timers.delays()).toEqual([250]);
    expect(calls).toHaveLength(0);
    timers.run();
    expect(loader.getState()).toMatchObject({ kind: "loading", query: acme });
    call(0).answer.resolve(page);
    await settle();
    expect(call(0).query).toBe(acme);
    expect(loader.getState()).toEqual({ kind: "loaded", query: acme, page });
  });

  test("typing again restarts the debounce, so only the last query is asked", () => {
    const { loader, calls, call, timers } = setup({ debounce: 100 });
    loader.query(acm);
    loader.query(acme);
    expect(timers.delays()).toEqual([100]);
    timers.run();
    expect(calls).toHaveLength(1);
    expect(call(0).query).toBe(acme);
  });

  test("with no debounce, query asks at once", () => {
    const { loader, calls } = setup({ debounce: 0 });
    loader.query(acme);
    expect(calls).toHaveLength(1);
  });

  test("queryNow asks at once, cancelling a waiting query", () => {
    const { loader, calls, call, timers } = setup();
    loader.query(acm);
    loader.queryNow(acme);
    expect(timers.delays()).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(call(0).query).toBe(acme);
  });

  test("a newer query aborts the older request, whose late answer is ignored", async () => {
    const { loader, call, changes } = setup();
    loader.queryNow(acm);
    loader.queryNow(acme);
    expect(call(0).signal.aborted).toBe(true);
    expect(call(1).signal.aborted).toBe(false);
    call(1).answer.resolve(page);
    await settle();
    changes.mockClear();
    call(0).answer.resolve([{ id: 9 }]);
    await settle();
    expect(loader.getState()).toEqual({ kind: "loaded", query: acme, page });
    expect(changes).not.toHaveBeenCalled();
  });

  test("the page shown stays while a newer query loads", async () => {
    const { loader, call } = setup();
    loader.queryNow(acm);
    call(0).answer.resolve(page);
    await settle();
    loader.queryNow({ text: "acm", page: 1 });
    expect(loader.getState()).toMatchObject({ kind: "loading", page });
  });

  test("a failure is reported, and retry asks the same query again", async () => {
    const { loader, calls, call, onError } = setup();
    loader.queryNow(acme);
    call(0).answer.reject(new Error("down"));
    await settle();
    expect(loader.getState()).toMatchObject({ kind: "failed", query: acme });
    expect(onError).toHaveBeenCalledWith(new Error("down"), acme);
    loader.retry();
    expect(calls).toHaveLength(2);
    expect(call(1).query).toBe(acme);
    call(1).answer.resolve(rows);
    await settle();
    expect(loader.getState()).toEqual({
      kind: "loaded",
      query: acme,
      page: { rows, total: 2 },
    });
  });

  test("a load that throws fails as one that rejects", async () => {
    const { loader, onError } = setup({
      load: () => {
        throw new Error("bad query");
      },
    });
    loader.queryNow(acme);
    await settle();
    expect(loader.getState()).toMatchObject({ kind: "failed", query: acme });
    expect(onError).toHaveBeenCalledWith(new Error("bad query"), acme);
  });

  test("retry asks nothing unless the last request failed", () => {
    const { loader, calls } = setup();
    loader.retry();
    loader.queryNow(acme);
    loader.retry();
    expect(calls).toHaveLength(1);
  });

  test("a stale failure is ignored", async () => {
    const { loader, call, onError } = setup();
    loader.queryNow(acm);
    loader.queryNow(acme);
    call(0).answer.reject(new Error("late"));
    await settle();
    expect(loader.getState()).toMatchObject({ kind: "loading", query: acme });
    expect(onError).not.toHaveBeenCalled();
  });

  test("close aborts, cancels the debounce and goes idle", async () => {
    const { loader, call, timers, changes } = setup();
    loader.queryNow(acm);
    loader.query(acme);
    loader.close();
    expect(call(0).signal.aborted).toBe(true);
    expect(timers.delays()).toEqual([]);
    expect(loader.getState()).toBe(PICKER_LOAD_IDLE);
    expect(changes).toHaveBeenCalled();
    call(0).answer.resolve(page);
    await settle();
    expect(loader.getState()).toBe(PICKER_LOAD_IDLE);
  });

  test("destroy is silent and ignores later answers, and the loader can be used again", async () => {
    const { loader, calls, call, changes } = setup();
    loader.queryNow(acme);
    changes.mockClear();
    loader.destroy();
    expect(call(0).signal.aborted).toBe(true);
    expect(changes).not.toHaveBeenCalled();
    call(0).answer.resolve(page);
    await settle();
    expect(loader.getState()).toBe(PICKER_LOAD_IDLE);
    loader.queryNow(acm);
    expect(calls).toHaveLength(2);
  });

  test("setOptions serves the next request with the latest load", () => {
    const { loader, calls } = setup();
    const load = vi.fn(() => Promise.resolve(rows));
    loader.setOptions({
      load,
      abort: () => ({ signal: { aborted: false }, abort: () => undefined }),
      schedule: () => () => undefined,
    });
    loader.queryNow(acme);
    expect(calls).toHaveLength(0);
  });

  test("a listener unsubscribed hears nothing more", () => {
    const { loader } = setup();
    const listener = vi.fn();
    const unsubscribe = loader.subscribe(listener);
    unsubscribe();
    loader.queryNow(acme);
    expect(listener).not.toHaveBeenCalled();
  });
});
