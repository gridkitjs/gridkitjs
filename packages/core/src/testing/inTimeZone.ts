/**
 * Node's environment, which core's `lib` leaves out. Node re-reads `TZ`
 * whenever it is assigned or deleted, so `Date` and `Intl` follow it at once.
 */
declare const process: { env: Record<string, string | undefined> };

/**
 * Runs `fn` with the process in `zone` (an IANA name such as
 * `"America/Los_Angeles"`), then puts the zone back. It first checks that
 * `Intl` reports `zone`, so a test runner that ignores `TZ` fails loudly
 * rather than passing in the zone it happened to start in.
 */
export function inTimeZone<Result>(zone: string, fn: () => Result): Result {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  try {
    const actual = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (actual !== zone) {
      throw new Error(
        `inTimeZone: asked for ${zone}, but the process runs in ${actual}.`,
      );
    }
    return fn();
  } finally {
    if (previous === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previous;
    }
  }
}
