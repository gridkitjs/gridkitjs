import {
  createLiveAnnouncer as createFormsLiveAnnouncer,
  type LiveAnnouncer,
} from "@gridkitjs/forms-dom";

/**
 * Creates the one live region a grid reports through — a reorder, a resize, a
 * bulk selection, anything no visual cue can carry to a screen reader — as
 * the last child of `container`.
 *
 * Polite rather than assertive, so an announcement waits for a pause instead
 * of cutting across what the user is already hearing. The element carries
 * `gridkit-sr-only`, which the theme clips to nothing while leaving it in the
 * accessibility tree. A message identical to the last is read again.
 */
export function createLiveAnnouncer(
  container: HTMLElement = document.body,
): LiveAnnouncer {
  return createFormsLiveAnnouncer(container, { className: "gridkit-sr-only" });
}
