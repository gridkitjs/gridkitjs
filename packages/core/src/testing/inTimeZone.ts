/**
 * Node's environment, which core's `lib` leaves out. Node re-reads `TZ`
 * whenever it is assigned, so `Date` and `Intl` follow it at once.
 */
declare const process: { env: Record<string, string | undefined> };

function currentZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Runs `fn` with the process in `zone` (an IANA name such as
 * `"America/Los_Angeles"`), then puts the zone back. It first checks that
 * `Intl` reports `zone`, so a test runner that ignores `TZ` fails loudly
 * rather than passing in the zone it happened to start in.
 */
export function inTimeZone<Result>(zone: string, fn: () => Result): Result {
  const previous = process.env.TZ;
  const previousZone = currentZone();
  process.env.TZ = zone;
  try {
    const actual = currentZone();
    if (actual !== zone) {
      throw new Error(
        `inTimeZone: asked for ${zone}, but the process runs in ${actual}.`,
      );
    }
    return fn();
  } finally {
    // Deleting `TZ` leaves Node in the zone last assigned, so the zone the
    // process ran in is assigned first, and only then is `TZ` unset again.
    process.env.TZ = previousZone;
    if (previous === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previous;
    }
  }
}
