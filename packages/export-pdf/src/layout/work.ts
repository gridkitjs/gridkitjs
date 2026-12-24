/**
 * Long work, done in steps so that whoever runs it can let the page draw in
 * between: each `yield` is a place to pause, and the result comes last.
 */
export type Work<Result> = Generator<undefined, Result, undefined>;

/** How many rows or pages are done between two places to pause. */
const STEP = 8;

/** Calls `visit` on each item in order, with a place to pause every few. */
export function* visitAll<Item>(
  items: readonly Item[],
  visit: (item: Item, index: number) => void,
): Work<void> {
  for (const [index, item] of items.entries()) {
    if (index > 0 && index % STEP === 0) yield;
    visit(item, index);
  }
}
