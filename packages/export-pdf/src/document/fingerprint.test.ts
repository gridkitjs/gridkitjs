import { expect, test } from "vitest";

import { fingerprintOf } from "./fingerprint";

function countingSlicer() {
  const slicer = {
    pauses: 0,
    pause: () => {
      slicer.pauses += 1;
      return Promise.resolve();
    },
    close: () => undefined,
  };
  return slicer;
}

const BYTES = Uint8Array.from({ length: 300_000 }, (_, index) => index % 251);

test("depends on the bytes alone, not on the parts they come in", async () => {
  const slicer = countingSlicer();
  const whole = await fingerprintOf([BYTES], slicer);
  const parts = [BYTES.subarray(0, 7), BYTES.subarray(7)];
  const changed = BYTES.with(299_999, 9);

  expect(whole).toMatch(/^<[\dA-F]{32}>$/);
  expect(await fingerprintOf(parts, slicer)).toBe(whole);
  expect(await fingerprintOf([changed], slicer)).not.toBe(whole);
});

test("lets the page draw while it reads a large part", async () => {
  const slicer = countingSlicer();
  await fingerprintOf([BYTES], slicer);

  expect(slicer.pauses).toBeGreaterThanOrEqual(4);
});
