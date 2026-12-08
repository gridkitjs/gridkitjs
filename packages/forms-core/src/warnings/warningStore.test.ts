import { describe, expect, test, vi } from "vitest";
import type { AbortFactory } from "../choice/source";
import {
  createWarningStore,
  type WarningField,
  type WarningRule,
} from "./warningStore";

interface Signal {
  aborted: boolean;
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

/** A promise and the functions that settle it, for a rule answering later. */
function later<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((settle, fail) => {
    resolve = settle;
    reject = fail;
  });
  return { promise, resolve, reject };
}

/** Lets every answer already settled reach the store. */
async function flush(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await Promise.resolve();
  }
}

function setup() {
  const { abort, made } = signals();
  const onError = vi.fn<(error: unknown, name: string) => void>();
  const store = createWarningStore<Signal>({ abort, onError });
  const changes = vi.fn<() => void>();
  store.subscribe(changes);
  return { store, made, onError, changes };
}

/** A field holding `value`, which the test may change, with `rules`. */
function field<V, Values = undefined>(
  value: V | null,
  rules: readonly WarningRule<V, Values, Signal>[],
  values?: Values,
) {
  const state = { value };
  const registered: WarningField<V, Values, Signal> = {
    rules,
    read: () => ({ value: state.value, values: values as Values }),
  };
  return { state, registered };
}

const overLimit: WarningRule<number> = (value) =>
  value !== null && value > 100 ? "Over the limit" : null;

describe("createWarningStore", () => {
  test("a sync rule's warning shows at once, as a warning", () => {
    const { store, changes } = setup();
    const amount = field<number>(150, [overLimit]);
    store.register("amount", amount.registered);
    expect(store.get("amount")).toEqual([]);

    store.run("amount");
    expect(store.get("amount")).toEqual([
      {
        severity: "warning",
        text: "Over the limit",
        code: null,
        source: "validate",
      },
    ]);
    expect(changes).toHaveBeenCalledTimes(1);
  });

  test("keeps a severity other than error, and the message's code", () => {
    const { store } = setup();
    const amount = field(1, [
      () => ({ text: "Rounded", severity: "info", code: "rounded" }),
      () => ({ text: "Odd", severity: "error" }),
    ]);
    store.register("amount", amount.registered);
    store.run("amount");
    expect(
      store.get("amount").map(({ severity, code }) => [severity, code]),
    ).toEqual([
      ["info", "rounded"],
      ["warning", null],
    ]);
  });

  test("a rule reads the field's name, the form's values and a signal", () => {
    const { store, made } = setup();
    const rule = vi.fn<WarningRule<number, { limit: number }, Signal>>(
      () => null,
    );
    store.register("amount", field(5, [rule], { limit: 3 }).registered);
    store.run("amount");
    expect(rule).toHaveBeenCalledWith(5, {
      name: "amount",
      values: { limit: 3 },
      signal: made[0],
    });
  });

  test("the warning goes when the value changes back", () => {
    const { store, changes } = setup();
    const amount = field<number>(150, [overLimit]);
    store.register("amount", amount.registered);
    store.run("amount");
    const shown = store.get("amount");

    store.run("amount");
    expect(store.get("amount")).toBe(shown);
    expect(changes).toHaveBeenCalledTimes(1);

    amount.state.value = 50;
    store.run("amount");
    expect(store.get("amount")).toEqual([]);
    expect(changes).toHaveBeenCalledTimes(2);
  });

  test("an async rule's warnings show once every rule answered, the last ones staying meanwhile", async () => {
    const { store } = setup();
    const answers = [later<string | null>(), later<string | null>()];
    let call = 0;
    const amount = field<number>(150, [
      overLimit,
      () => {
        const next = answers[call];
        call += 1;
        return next?.promise ?? null;
      },
    ]);
    store.register("amount", amount.registered);
    store.run("amount");
    expect(store.get("amount")).toEqual([]);

    answers[0]?.resolve("Not in stock");
    await flush();
    const shown = store.get("amount");
    expect(shown.map((message) => message.text)).toEqual([
      "Over the limit",
      "Not in stock",
    ]);

    amount.state.value = 50;
    store.run("amount");
    expect(store.get("amount")).toBe(shown);
    answers[1]?.resolve(null);
    await flush();
    expect(store.get("amount")).toEqual([]);
  });

  test("a newer run aborts the older, whose late answer is dropped", async () => {
    const { store, made } = setup();
    const answers = [later<string>(), later<string>()];
    let call = 0;
    store.register(
      "code",
      field("A", [
        () => {
          const next = answers[call];
          call += 1;
          return next?.promise ?? null;
        },
      ]).registered,
    );
    store.run("code");
    store.run("code");
    expect(made[0]?.aborted).toBe(true);
    expect(made[1]?.aborted).toBe(false);

    answers[1]?.resolve("Newer");
    answers[0]?.resolve("Stale");
    await flush();
    expect(store.get("code").map((message) => message.text)).toEqual(["Newer"]);
  });

  test("a rule that throws or rejects is reported and counts as no warning", async () => {
    const { store, onError } = setup();
    const thrown = new Error("thrown");
    const rejected = new Error("rejected");
    store.register(
      "amount",
      field(150, [
        () => {
          throw thrown;
        },
        () => Promise.reject(rejected),
        overLimit,
      ]).registered,
    );

    const found = await store.check();
    expect(onError).toHaveBeenCalledWith(thrown, "amount");
    expect(onError).toHaveBeenCalledWith(rejected, "amount");
    expect(found).toEqual([{ name: "amount", messages: store.get("amount") }]);
    expect(store.get("amount").map((message) => message.text)).toEqual([
      "Over the limit",
    ]);
  });

  test("a rule of an aborted run that rejects is not reported", async () => {
    const { store, onError } = setup();
    const answer = later<string>();
    store.register("code", field("A", [() => answer.promise]).registered);
    store.run("code");
    store.clear("code");
    answer.reject(new Error("aborted"));
    await flush();
    expect(onError).not.toHaveBeenCalled();
  });

  test("without onError, a rule that throws counts as no warning", () => {
    const { abort } = signals();
    const store = createWarningStore({ abort });
    store.register(
      "amount",
      field<number>(150, [
        () => {
          throw new Error("broken");
        },
        overLimit,
      ]).registered,
    );
    store.run("amount");
    expect(store.get("amount")).toHaveLength(1);
  });

  test("check() runs every field, also one never run, and resolves once all answered", async () => {
    const { store } = setup();
    const answer = later<string>();
    store.register("amount", field(150, [overLimit]).registered);
    store.register("note", field("x", [() => null]).registered);
    store.register("code", field("A", [() => answer.promise]).registered);

    const checked = store.check();
    answer.resolve("Unknown code");
    const found = await checked;
    expect(
      found.map(({ name, messages }) => [name, messages[0]?.text]),
    ).toEqual([
      ["amount", "Over the limit"],
      ["code", "Unknown code"],
    ]);
    expect(store.list()).toBe(found);
  });

  test("list() is the same array until a warning changes", () => {
    const { store } = setup();
    const amount = field<number>(150, [overLimit]);
    store.register("amount", amount.registered);
    const empty = store.list();
    expect(store.list()).toBe(empty);
    store.run("amount");
    const shown = store.list();
    expect(shown).not.toBe(empty);
    store.run("amount");
    expect(store.list()).toBe(shown);
  });

  test("clear(name) drops one field's warnings and aborts its run", async () => {
    const { store, made } = setup();
    const answer = later<string>();
    store.register("amount", field(150, [overLimit]).registered);
    store.register("code", field("A", [() => answer.promise]).registered);
    store.run("amount");
    store.run("code");

    store.clear("code");
    expect(made[1]?.aborted).toBe(true);
    answer.resolve("Late");
    await flush();
    expect(store.get("code")).toEqual([]);
    expect(store.get("amount")).toHaveLength(1);

    store.clear("amount");
    expect(store.get("amount")).toEqual([]);
  });

  test("clear() drops every field's warnings, as a reset does", () => {
    const { store, changes } = setup();
    store.register("a", field(150, [overLimit]).registered);
    store.register("b", field(200, [overLimit]).registered);
    store.run("a");
    store.run("b");
    changes.mockClear();

    store.clear();
    expect(store.list()).toEqual([]);
    expect(changes).toHaveBeenCalledTimes(2);
  });

  test("removing a field aborts its run and takes its warnings", async () => {
    const { store, made, changes } = setup();
    const answer = later<string>();
    const removeAmount = store.register(
      "amount",
      field(150, [overLimit]).registered,
    );
    const removeCode = store.register(
      "code",
      field("A", [() => answer.promise]).registered,
    );
    store.run("amount");
    store.run("code");
    const checked = store.check();

    removeCode();
    expect(made.at(-1)?.aborted).toBe(true);
    changes.mockClear();
    removeAmount();
    expect(changes).toHaveBeenCalledTimes(1);
    expect(store.list()).toEqual([]);
    expect(await checked).toEqual([]);
  });

  test("a field registered again under its name replaces the first, whose remover then does nothing", () => {
    const { store } = setup();
    const removeFirst = store.register(
      "amount",
      field(150, [overLimit]).registered,
    );
    store.run("amount");
    store.register("amount", field(50, [overLimit]).registered);
    expect(store.get("amount")).toEqual([]);

    store.run("amount");
    removeFirst();
    store.run("amount");
    expect(store.get("amount")).toEqual([]);
    expect(store.list()).toEqual([]);
  });

  test("running a name never registered does nothing", () => {
    const { store, changes } = setup();
    store.run("missing");
    expect(store.get("missing")).toEqual([]);
    expect(changes).not.toHaveBeenCalled();
  });

  test("destroy aborts every run, forgets fields and listeners, and the store stays usable", async () => {
    const { store, made, changes } = setup();
    const answer = later<string>();
    store.register("code", field("A", [() => answer.promise]).registered);
    store.run("code");

    store.destroy();
    expect(made[0]?.aborted).toBe(true);
    answer.resolve("Late");
    await answer.promise;
    expect(store.list()).toEqual([]);

    store.register("amount", field(150, [overLimit]).registered);
    store.run("amount");
    expect(store.get("amount")).toHaveLength(1);
    expect(changes).not.toHaveBeenCalled();
  });
});
