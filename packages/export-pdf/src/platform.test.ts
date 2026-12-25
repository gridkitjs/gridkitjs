import { afterEach, describe, expect, test, vi } from "vitest";

import {
  createSlicer,
  createStopper,
  deflate,
  encodeUtf8,
  unlessAborted,
} from "./platform";

declare const DecompressionStream: new (format: "deflate") => unknown;
declare const Response: new (body: unknown) => {
  readonly body: { readonly pipeThrough: (transform: unknown) => unknown };
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
};

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const inflated = new Response(bytes).body.pipeThrough(
    new DecompressionStream("deflate"),
  );
  return new Uint8Array(await new Response(inflated).arrayBuffer());
}

/** A browser's channel, which counts what is opened, sent and closed. */
function stubMessageChannel() {
  const counts = { opened: 0, messages: 0, closedPorts: 0 };
  vi.stubGlobal("setImmediate", undefined);
  vi.stubGlobal(
    "MessageChannel",
    class {
      readonly port1 = {
        onmessage: null as (() => void) | null,
        close: () => (counts.closedPorts += 1),
      };
      readonly port2 = {
        postMessage: () => {
          counts.messages += 1;
          queueMicrotask(() => this.port1.onmessage?.());
        },
        close: () => (counts.closedPorts += 1),
      };
      constructor() {
        counts.opened += 1;
      }
    },
  );
  return counts;
}

declare const queueMicrotask: (callback: () => void) => void;
declare const setImmediate: (callback: () => void) => unknown;

function stubClock() {
  const clock = { now: 0 };
  vi.stubGlobal("performance", { now: () => clock.now });
  return clock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createSlicer", () => {
  test("lets the host run only once a slice is used up", async () => {
    const channel = stubMessageChannel();
    const clock = stubClock();
    const slicer = createSlicer(createStopper().signal);

    await slicer.pause();
    clock.now = 7;
    await slicer.pause();
    expect(channel.messages).toBe(0);

    clock.now = 8;
    await slicer.pause();
    expect(channel.messages).toBe(1);

    clock.now = 15;
    await slicer.pause();
    expect(channel.messages).toBe(1);
  });

  test("opens one channel and closes both its ports", async () => {
    const channel = stubMessageChannel();
    const clock = stubClock();
    const slicer = createSlicer(createStopper().signal);
    for (clock.now = 10; clock.now <= 50; clock.now += 10) {
      await slicer.pause();
    }
    slicer.close();

    expect(channel).toEqual({ opened: 1, messages: 5, closedPorts: 2 });
  });

  test("lets Node do all it has to, not only answer the message", async () => {
    const clock = stubClock();
    const slicer = createSlicer(createStopper().signal);
    let turns = 0;
    const count = () => {
      turns += 1;
      if (turns < 20) setImmediate(count);
    };
    setImmediate(count);

    for (clock.now = 10; clock.now <= 200; clock.now += 10) {
      await slicer.pause();
    }
    slicer.close();

    expect(turns).toBe(20);
  });

  test("waits on a timeout where there is no MessageChannel", async () => {
    vi.stubGlobal("setImmediate", undefined);
    vi.stubGlobal("MessageChannel", undefined);
    const clock = stubClock();
    const slicer = createSlicer(createStopper().signal);
    clock.now = 100;

    await expect(slicer.pause()).resolves.toBeUndefined();
    slicer.close();
  });
});

/** A signal that counts who listens to it. */
function countedSignal() {
  const listeners = new Set<() => void>();
  let reason: unknown;
  return {
    listeners,
    signal: {
      get aborted() {
        return reason !== undefined;
      },
      get reason() {
        return reason;
      },
      addEventListener: (_: "abort", listener: () => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_: "abort", listener: () => void) => {
        listeners.delete(listener);
      },
    },
    abort: (why: unknown) => {
      reason = why;
      for (const listener of listeners) listener();
    },
  };
}

describe("stopping", () => {
  const reason = new Error("The user left.");
  const never = () => new Promise<never>(() => undefined);

  test("follows another signal, and lets go of it at the end", async () => {
    const app = countedSignal();
    const stopper = createStopper(app.signal);
    expect(app.listeners.size).toBe(1);

    app.abort(reason);
    await expect(unlessAborted(never(), stopper.signal)).rejects.toBe(reason);
    stopper.stop();
    expect(app.listeners.size).toBe(0);
  });

  test("ends a wait, which leaves nothing behind either way", async () => {
    const app = countedSignal();
    await expect(unlessAborted(Promise.resolve(1), app.signal)).resolves.toBe(
      1,
    );
    expect(app.listeners.size).toBe(0);

    const wait = unlessAborted(never(), app.signal);
    app.abort(reason);
    await expect(wait).rejects.toBe(reason);
    expect(app.listeners.size).toBe(0);
  });

  test("ends sliced work at its next pause", async () => {
    const app = countedSignal();
    const slicer = createSlicer(app.signal);
    await slicer.pause();
    app.abort(reason);

    await expect(slicer.pause()).rejects.toBe(reason);
    await expect(deflate(new Uint8Array(200_000), slicer)).rejects.toBe(reason);
    slicer.close();
  });
});

describe("deflate", () => {
  test("round-trips through DecompressionStream", async () => {
    const slicer = createSlicer(createStopper().signal);
    const bytes = encodeUtf8("Скопје, Čakovec, Zürich. ".repeat(20));
    const compressed = await deflate(bytes, slicer);
    slicer.close();

    expect(compressed.length).toBeLessThan(bytes.length);
    expect(await inflate(compressed)).toEqual(bytes);
  });

  test("round-trips data longer than one piece, pausing between them", async () => {
    let pauses = 0;
    const slicer = {
      pause: () => {
        pauses += 1;
        return Promise.resolve();
      },
      close: () => undefined,
    };
    const bytes = Uint8Array.from({ length: 200_000 }, (_, i) => (i * i) % 251);

    expect(await inflate(await deflate(bytes, slicer))).toEqual(bytes);
    expect(pauses).toBeGreaterThanOrEqual(4);
  });

  test("round-trips no data at all", async () => {
    const slicer = createSlicer(createStopper().signal);
    const compressed = await deflate(new Uint8Array(0), slicer);
    slicer.close();

    expect(await inflate(compressed)).toHaveLength(0);
  });
});
