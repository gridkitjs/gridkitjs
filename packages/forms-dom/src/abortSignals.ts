import type { AbortFactory } from "@gridkitjs/forms-core";

/**
 * The browser's `AbortController` as a forms-core `AbortFactory`: each call
 * makes a fresh signal and the function that aborts it, for an option
 * source controller to hand each request.
 */
export const abortSignals: AbortFactory<AbortSignal> = () => {
  const controller = new AbortController();
  return {
    signal: controller.signal,
    abort: () => {
      controller.abort();
    },
  };
};
