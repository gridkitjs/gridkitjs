import { afterEach, describe, expect, test, vi } from "vitest";

import { createSlicer, deflate, encodeUtf8 } from "./platform";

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

/** A channel that counts what is opened, sent and closed. */
function stubMessageChannel() {
  const counts = { opened: 0, messages: 0, closedPorts: 0 };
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
    const slicer = createSlicer();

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
    const slicer = createSlicer();
    for (clock.now = 10; clock.now <= 50; clock.now += 10) {
      await slicer.pause();
    }
    slicer.close();

    expect(channel).toEqual({ opened: 1, messages: 5, closedPorts: 2 });
  });

  test("waits on a timeout where there is no MessageChannel", async () => {
    vi.stubGlobal("MessageChannel", undefined);
    const clock = stubClock();
    const slicer = createSlicer();
    clock.now = 100;

    await expect(slicer.pause()).resolves.toBeUndefined();
    slicer.close();
  });
});

describe("deflate", () => {
  test("round-trips through DecompressionStream", async () => {
    const slicer = createSlicer();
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
    const slicer = createSlicer();
    const compressed = await deflate(new Uint8Array(0), slicer);
    slicer.close();

    expect(await inflate(compressed)).toHaveLength(0);
  });
});
