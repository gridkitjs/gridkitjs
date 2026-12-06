import { describe, expect, test } from "vitest";

import { abortSignals } from "./abortSignals";

describe("abortSignals", () => {
  test("makes a fresh signal each call, aborted by its own abort", () => {
    const first = abortSignals();
    const second = abortSignals();

    expect(first.signal).not.toBe(second.signal);
    expect(first.signal.aborted).toBe(false);

    first.abort();

    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(false);
  });

  test("aborting twice does nothing more", () => {
    const { signal, abort } = abortSignals();
    let aborts = 0;
    signal.addEventListener("abort", () => {
      aborts++;
    });

    abort();
    abort();

    expect(aborts).toBe(1);
  });
});
