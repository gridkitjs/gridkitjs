import { describe, expect, it } from "vitest";
import { warningStoreFor } from "./warningStore";

describe("warningStoreFor", () => {
  it("gives one store per key, the same each time it is asked", () => {
    const form = {};
    const other = {};
    expect(warningStoreFor(form)).toBe(warningStoreFor(form));
    expect(warningStoreFor(other)).not.toBe(warningStoreFor(form));
  });

  it("makes a store whose rules get an AbortSignal", () => {
    const store = warningStoreFor({});
    let signal: unknown = null;
    store.register<number, undefined>("amount", {
      rules: [
        (_value, context) => {
          signal = context.signal;
          return null;
        },
      ],
      read: () => ({ value: 1, values: undefined }),
    });
    store.run("amount");
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
