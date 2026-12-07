import { describe, expect, test } from "vitest";

import { createOptionCache } from "../choice/optionCache";
import type { ChoiceOption } from "../choice/options";
import type { AbortFactory, OptionPage, OptionSearch } from "../choice/source";
import {
  CODE_IDLE,
  codeResolutionReducer,
  createCodeResolver,
  type CodeResolverOptions,
} from "./codeResolver";
import type { CodeResolution, LookupSource } from "./types";

type Option = ChoiceOption<number>;
type Filters = { readonly country: string } | undefined;
interface Signal {
  aborted: boolean;
}

const ab12: Option = { value: 1, label: "AB12", description: "Acme" };
const ab120: Option = { value: 2, label: "AB120", description: "Acme North" };
const cd34: Option = { value: 3, label: "CD34", description: "Contoso" };

/** Lets every promise already settled run its callbacks. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
}

/** Signals that record whether they were aborted. */
function signals() {
  const made: Signal[] = [];
  const abort: AbortFactory<Signal> = () => {
    const signal = { aborted: false };
    made.push(signal);
    return {
      signal,
      abort: () => {
        signal.aborted = true;
      },
    };
  };
  return { abort, made };
}

interface Call {
  readonly kind: "search" | "matchCode";
  readonly text: string;
  readonly filters: Filters;
  readonly signal: Signal;
  readonly answer: PromiseWithResolvers<OptionPage<Option> | readonly Option[]>;
}

/** A source whose every call waits for the test to answer it. */
function fakeSource(
  shape: { matchCode?: boolean; filtering?: "source" | "local" } = {},
) {
  const calls: Call[] = [];
  const call = (
    kind: Call["kind"],
    text: string,
    filters: Filters,
    signal: Signal,
  ) => {
    const answer = Promise.withResolvers<
      OptionPage<Option> | readonly Option[]
    >();
    calls.push({ kind, text, filters, signal, answer });
    return answer.promise;
  };
  const source: LookupSource<Option, Filters, Signal> = {
    search: (request: OptionSearch<Filters, Signal>) =>
      call("search", request.text, request.filters, request.signal),
    filtering: shape.filtering,
    matchCode:
      shape.matchCode === true
        ? async (code, { filters, signal }) => {
            const answer = await call("matchCode", code, filters, signal);
            return "options" in answer ? answer.options : answer;
          }
        : undefined,
  };
  return { source, calls };
}

/** A resolver on `source` with a cache and clock the test holds. */
function resolverOn(
  source: LookupSource<Option, Filters, Signal> | undefined,
  extra: Partial<CodeResolverOptions<Option, Filters, Signal>> = {},
) {
  const clock = { now: 0 };
  const cache = createOptionCache<Option>({ now: () => clock.now });
  const { abort, made } = signals();
  const errors: unknown[] = [];
  const options: CodeResolverOptions<Option, Filters, Signal> = {
    source,
    filters: undefined,
    abort,
    cache,
    locale: "en",
    now: () => clock.now,
    onError: (error, query) => {
      errors.push({ error, query });
    },
    ...extra,
  };
  const resolver = createCodeResolver(options);
  const heard: CodeResolution<Option>["kind"][] = [];
  resolver.subscribe(() => {
    heard.push(resolver.getState().kind);
  });
  return { resolver, cache, clock, made, errors, heard, options };
}

describe("codeResolutionReducer", () => {
  const resolving: CodeResolution<Option> = {
    kind: "resolving",
    code: "ab12",
    request: 2,
  };

  test("decide resolves from any state", () => {
    expect(
      codeResolutionReducer(resolving, {
        type: "decide",
        code: "cd34",
        match: { kind: "none" },
      }),
    ).toEqual({ kind: "resolved", code: "cd34", match: { kind: "none" } });
  });

  test("start resolves with the request", () => {
    expect(
      codeResolutionReducer(CODE_IDLE, {
        type: "start",
        code: "ab12",
        request: 2,
      }),
    ).toEqual(resolving);
  });

  test("the request's answer resolves its code", () => {
    expect(
      codeResolutionReducer(resolving, {
        type: "answer",
        request: 2,
        match: { kind: "exact", option: ab12 },
      }),
    ).toEqual({
      kind: "resolved",
      code: "ab12",
      match: { kind: "exact", option: ab12 },
    });
  });

  test("the request's failure fails its code", () => {
    expect(
      codeResolutionReducer(resolving, {
        type: "fail",
        request: 2,
        error: "offline",
      }),
    ).toEqual({ kind: "failed", code: "ab12", error: "offline" });
  });

  test("an older request's answer or failure is ignored", () => {
    expect(
      codeResolutionReducer(resolving, {
        type: "answer",
        request: 1,
        match: { kind: "none" },
      }),
    ).toBe(resolving);
    expect(
      codeResolutionReducer(resolving, {
        type: "fail",
        request: 1,
        error: "offline",
      }),
    ).toBe(resolving);
  });

  test("an answer while not resolving is ignored", () => {
    expect(
      codeResolutionReducer(CODE_IDLE, {
        type: "answer",
        request: 2,
        match: { kind: "none" },
      }),
    ).toBe(CODE_IDLE);
  });

  test("reset goes idle, and keeps an idle state as it is", () => {
    expect(codeResolutionReducer(resolving, { type: "reset" })).toBe(CODE_IDLE);
    expect(codeResolutionReducer(CODE_IDLE, { type: "reset" })).toBe(CODE_IDLE);
  });
});

describe("createCodeResolver, without the source", () => {
  test("empty text is none", () => {
    const { source, calls } = fakeSource();
    const { resolver } = resolverOn(source);
    expect(resolver.resolve("  ", [])).toEqual({
      kind: "resolved",
      code: "  ",
      match: { kind: "none" },
    });
    expect(calls).toEqual([]);
  });

  test("the value held decides when the text is its code", () => {
    const { source, calls } = fakeSource();
    const { resolver, heard } = resolverOn(source);
    expect(resolver.resolve("ab12", [ab12])).toEqual({
      kind: "resolved",
      code: "ab12",
      match: { kind: "exact", option: ab12 },
    });
    expect(calls).toEqual([]);
    expect(heard).toEqual(["resolved"]);
  });

  test("a fresh first page loaded for the text decides on an exact match", () => {
    const { source, calls } = fakeSource();
    const { resolver, cache } = resolverOn(source);
    cache.storePage(
      { text: "ab12", filters: "undefined", cursor: null },
      { options: [ab12, ab120], next: "p2" },
    );
    expect(resolver.resolve("ab12", [])).toMatchObject({
      match: { kind: "exact", option: ab12 },
    });
    expect(calls).toEqual([]);
  });

  test("a complete page with no exact match decides partial, or none", () => {
    const { source, calls } = fakeSource();
    const { resolver, cache } = resolverOn(source);
    cache.storePage(
      { text: "ab1", filters: "undefined", cursor: null },
      { options: [ab12, ab120] },
    );
    cache.storePage(
      { text: "zz", filters: "undefined", cursor: null },
      { options: [] },
    );
    expect(resolver.resolve("ab1", [])).toMatchObject({
      match: { kind: "partial", options: [ab12, ab120] },
    });
    expect(resolver.resolve("zz", [])).toMatchObject({
      match: { kind: "none" },
    });
    expect(calls).toEqual([]);
  });

  test("a page with more to come and no exact match leaves it to the source", async () => {
    const { source, calls } = fakeSource();
    const { resolver, cache } = resolverOn(source);
    cache.storePage(
      { text: "ab1", filters: "undefined", cursor: null },
      { options: [ab12], next: "p2" },
    );
    expect(resolver.resolve("ab1", [])).toBeInstanceOf(Promise);
    await settle();
    expect(calls).toMatchObject([{ kind: "search", text: "ab1" }]);
  });

  test("a stale page is not read", async () => {
    const { source, calls } = fakeSource();
    const { resolver, cache, clock } = resolverOn(source);
    cache.storePage(
      { text: "ab12", filters: "undefined", cursor: null },
      { options: [ab12] },
    );
    clock.now = 300_001;
    expect(resolver.resolve("ab12", [])).toBeInstanceOf(Promise);
    await settle();
    expect(calls).toHaveLength(1);
  });

  test("a local source's whole list decides, matching a partial code on the description", () => {
    const { source, calls } = fakeSource({ filtering: "local" });
    const { resolver, cache } = resolverOn(source);
    cache.storePage(
      { text: "", filters: "undefined", cursor: null },
      { options: [ab12, ab120, cd34] },
    );
    expect(resolver.resolve("AB120", [])).toMatchObject({
      match: { kind: "exact", option: ab120 },
    });
    expect(resolver.resolve("north", [])).toMatchObject({
      match: { kind: "partial", options: [ab120] },
    });
    expect(resolver.resolve("zz", [])).toMatchObject({
      match: { kind: "none" },
    });
    expect(calls).toEqual([]);
  });

  test("with no source, the options are the whole list", () => {
    const { resolver } = resolverOn(undefined, {
      options: [ab12, ab120, cd34],
    });
    expect(resolver.resolve("cd34", [])).toMatchObject({
      match: { kind: "exact", option: cd34 },
    });
    expect(resolver.resolve("acme", [])).toMatchObject({
      match: { kind: "partial", options: [ab12, ab120] },
    });
  });
});

describe("createCodeResolver, asking the source", () => {
  test("search answers from the records it returns, stored for the suggestions", async () => {
    const { source, calls } = fakeSource();
    const { resolver, cache, heard } = resolverOn(source);
    const answer = resolver.resolve("ab12", []);
    expect(resolver.getState()).toEqual({
      kind: "resolving",
      code: "ab12",
      request: 1,
    });
    await settle();
    expect(calls).toMatchObject([
      { kind: "search", text: "ab12", filters: undefined },
    ]);

    calls[0]?.answer.resolve({ options: [ab12, ab120] });
    await expect(answer).resolves.toEqual({
      kind: "resolved",
      code: "ab12",
      match: { kind: "exact", option: ab12 },
    });
    expect(resolver.getState()).toMatchObject({ kind: "resolved" });
    expect(heard).toEqual(["resolving", "resolved"]);
    expect(
      cache.readPage({ text: "ab12", filters: "undefined", cursor: null }),
    ).toEqual({ options: [ab12, ab120] });
  });

  test("search with no exact match answers partial, or none", async () => {
    const { source, calls } = fakeSource();
    const { resolver } = resolverOn(source);
    const partial = resolver.resolve("ab1", []);
    await settle();
    calls[0]?.answer.resolve([ab12]);
    await expect(partial).resolves.toMatchObject({
      match: { kind: "partial", options: [ab12] },
    });

    const none = resolver.resolve("zz", []);
    await settle();
    calls[1]?.answer.resolve([]);
    await expect(none).resolves.toMatchObject({ match: { kind: "none" } });
  });

  test("a local source's list is searched once with empty text", async () => {
    const { source, calls } = fakeSource({ filtering: "local" });
    const { resolver, cache } = resolverOn(source);
    const answer = resolver.resolve("north", []);
    await settle();
    expect(calls).toMatchObject([{ kind: "search", text: "" }]);
    calls[0]?.answer.resolve([ab12, ab120]);
    await expect(answer).resolves.toMatchObject({
      match: { kind: "partial", options: [ab120] },
    });
    expect(
      cache.readPage({ text: "", filters: "undefined", cursor: null }),
    ).not.toBeNull();
    expect(resolver.resolve("ab12", [])).toMatchObject({
      match: { kind: "exact", option: ab12 },
    });
  });

  test.each([
    [[], { kind: "none" }],
    [[ab12], { kind: "exact", option: ab12 }],
    [[ab12, ab120], { kind: "several", options: [ab12, ab120] }],
  ])(
    "matchCode answering %j is %j, the records joining the cache",
    async (records, match) => {
      const { source, calls } = fakeSource({ matchCode: true });
      const { resolver, cache } = resolverOn(source);
      const answer = resolver.resolve(" ab12 ", []);
      await settle();
      expect(calls).toMatchObject([{ kind: "matchCode", text: "ab12" }]);
      calls[0]?.answer.resolve(records);
      await expect(answer).resolves.toMatchObject({ code: " ab12 ", match });
      for (const record of records) {
        expect(cache.lookup(record.value)).toEqual({
          kind: "known",
          option: record,
        });
      }
    },
  );

  test("an answer is remembered for the same code, folded, until it is old", async () => {
    const { source, calls } = fakeSource({ matchCode: true });
    const { resolver, clock } = resolverOn(source, { maxAge: 1000 });
    const first = resolver.resolve("ab12", []);
    await settle();
    calls[0]?.answer.resolve([ab12]);
    await first;

    expect(resolver.resolve("AB12", [])).toMatchObject({
      kind: "resolved",
      match: { kind: "exact", option: ab12 },
    });
    expect(calls).toHaveLength(1);

    clock.now = 1001;
    expect(resolver.resolve("AB12", [])).toBeInstanceOf(Promise);
    await settle();
    expect(calls).toHaveLength(2);
  });

  test("a newer request aborts the older, whose late answer is ignored", async () => {
    const { source, calls } = fakeSource();
    const { resolver, made } = resolverOn(source);
    const older = resolver.resolve("ab1", []);
    await settle();
    const newer = resolver.resolve("ab12", []);
    await settle();
    expect(made[0]?.aborted).toBe(true);
    expect(made[1]?.aborted).toBe(false);
    await expect(older).resolves.toBeNull();

    calls[1]?.answer.resolve([ab12]);
    await expect(newer).resolves.toMatchObject({ code: "ab12" });
    calls[0]?.answer.resolve([ab120]);
    await settle();
    expect(resolver.getState()).toEqual({
      kind: "resolved",
      code: "ab12",
      match: { kind: "exact", option: ab12 },
    });
  });

  test("a failure fails the code and reports it with the query", async () => {
    const { source, calls } = fakeSource();
    const { resolver, errors } = resolverOn(source, {
      filters: { country: "MK" },
    });
    const answer = resolver.resolve("ab12", []);
    await settle();
    calls[0]?.answer.reject(new Error("offline"));
    await expect(answer).resolves.toMatchObject({
      kind: "failed",
      code: "ab12",
    });
    expect(resolver.getState()).toMatchObject({ kind: "failed" });
    expect(errors).toEqual([
      {
        error: new Error("offline"),
        query: { text: "ab12", filters: { country: "MK" } },
      },
    ]);
  });

  test("a failure is not remembered", async () => {
    const { source, calls } = fakeSource({ matchCode: true });
    const { resolver } = resolverOn(source);
    const answer = resolver.resolve("ab12", []);
    await settle();
    calls[0]?.answer.reject(new Error("offline"));
    await answer;
    expect(resolver.resolve("ab12", [])).toBeInstanceOf(Promise);
  });

  test("reset aborts the request and goes idle", async () => {
    const { source, calls } = fakeSource();
    const { resolver, made, heard } = resolverOn(source);
    const answer = resolver.resolve("ab12", []);
    await settle();
    resolver.reset();
    expect(made[0]?.aborted).toBe(true);
    expect(resolver.getState()).toBe(CODE_IDLE);
    expect(heard).toEqual(["resolving", "idle"]);
    await expect(answer).resolves.toBeNull();

    calls[0]?.answer.resolve([ab12]);
    await settle();
    expect(resolver.getState()).toBe(CODE_IDLE);
  });

  test("new filters reset silently, abort, and forget the old filters' answers", async () => {
    const { source, calls } = fakeSource({ matchCode: true });
    const { resolver, made, heard, options } = resolverOn(source, {
      filters: { country: "MK" },
    });
    const remembered = resolver.resolve("ab12", []);
    await settle();
    calls[0]?.answer.resolve([ab12]);
    await remembered;

    const pending = resolver.resolve("cd34", []);
    await settle();
    resolver.setOptions({ ...options, filters: { country: "MK" } });
    expect(made[1]?.aborted).toBe(false);

    resolver.setOptions({ ...options, filters: { country: "RS" } });
    expect(made[1]?.aborted).toBe(true);
    expect(resolver.getState()).toBe(CODE_IDLE);
    expect(heard).toEqual(["resolving", "resolved", "resolving"]);
    await expect(pending).resolves.toBeNull();

    resolver.setOptions({ ...options, filters: { country: "MK" } });
    expect(resolver.resolve("ab12", [])).toBeInstanceOf(Promise);
    await settle();
    expect(calls.at(-1)).toMatchObject({
      text: "ab12",
      filters: { country: "MK" },
    });
  });

  test("destroy aborts silently and ignores the late answer", async () => {
    const { source, calls } = fakeSource();
    const { resolver, made, heard } = resolverOn(source);
    const answer = resolver.resolve("ab12", []);
    await settle();
    resolver.destroy();
    expect(made[0]?.aborted).toBe(true);
    expect(resolver.getState()).toBe(CODE_IDLE);
    expect(heard).toEqual(["resolving"]);
    await expect(answer).resolves.toBeNull();

    calls[0]?.answer.resolve([ab12]);
    await settle();
    expect(resolver.getState()).toBe(CODE_IDLE);
  });
});
