import { useRef } from "react";
import type {
  ExportAbortSignal,
  ExportFile,
  GridCommandHost,
  GridMessages,
} from "@gridkitjs/core";
import { downloadBlob } from "@gridkitjs/dom";
import { exportBlob } from "./exportApi";

interface UseSaveFileOptions {
  messages: GridMessages;
  announce: (text: string) => void;
}

/** One export: what cancels it, and how to stop following the app's signal. */
interface ExportRun {
  readonly controller: AbortController;
  readonly unfollow: () => void;
}

/**
 * The export under way, if any: `starting` while its command builds the
 * file, `writing` once `saveFile` has it. A writer's first steps run in
 * `starting`, so an export can be cancelled from there too.
 */
type SaveState =
  | { readonly kind: "idle" }
  | { readonly kind: "starting"; readonly run: ExportRun }
  | { readonly kind: "writing"; readonly run: ExportRun };

const IDLE: SaveState = { kind: "idle" };

/** A run that `given` cancels as well, when the app has a signal of its own. */
function createRun(given?: ExportAbortSignal): ExportRun {
  const controller = new AbortController();
  const follow = (): void => {
    controller.abort(given?.reason);
  };
  if (given?.aborted === true) {
    follow();
  } else {
    given?.addEventListener("abort", follow);
  }
  return {
    controller,
    unfollow: () => {
      given?.removeEventListener("abort", follow);
    },
  };
}

interface SaveFileApi extends Required<
  Pick<GridCommandHost, "canSave" | "exportSignal">
> {
  saveFile: (file: ExportFile | Promise<ExportFile>) => boolean;
  /** Cancels the export under way, and says whether there was one. */
  cancelExport: () => boolean;
}

/**
 * The host's `saveFile`, which downloads an export once its writer has
 * finished writing it, with the `canSave` and `exportSignal` an export
 * command asks first, and `cancelExport`.
 *
 * One at a time. An export asked for while a writer is still writing the
 * last is dropped and logged, and the export command that asked for it did
 * not run, so pressing a slow export twice saves one file, and reports one
 * command, rather than two. The export command asks `canSave` before it
 * builds its file, so a dropped export never runs its writer. A writer that
 * fails, or a download the browser refuses, is logged for the developer and
 * announced for the user, who asked for a file that will not come. A
 * cancelled export is announced as cancelled and is no failure: it ends at
 * once, whatever its writer goes on to do.
 *
 * Unmounting the grid cancels nothing: the user still gets the file they
 * asked for, and the app's signal still cancels it until it has ended.
 */
export default function useSaveFile({
  messages,
  announce,
}: UseSaveFileOptions): SaveFileApi {
  const state = useRef<SaveState>(IDLE);

  /** Every change of state, which lets go of the app's signal with its run. */
  function enter(next: SaveState): void {
    const { current } = state;
    if (
      current.kind !== "idle" &&
      (next.kind === "idle" || next.run !== current.run)
    ) {
      current.run.unfollow();
    }
    state.current = next;
  }

  /** Ends `run` with `outcome`, unless it has ended already. */
  function end(run: ExportRun, outcome: () => void): void {
    const { current } = state;
    if (current.kind === "idle" || current.run !== run) {
      return;
    }
    enter(IDLE);
    outcome();
  }

  /**
   * Whether a file asked for now would be saved. An export asks just before
   * it would build its file, so a refusal is that export dropped, and logged.
   */
  function canSave(): boolean {
    if (state.current.kind === "writing") {
      console.error(
        "DataGrid: an export is still being written, so this one was dropped.",
      );
      return false;
    }
    return true;
  }

  function exportSignal(
    given: ExportAbortSignal | undefined,
  ): ExportAbortSignal {
    // `saveFile` drops this one's file, so it must not replace the run that
    // `cancelExport` reaches.
    if (state.current.kind === "writing") {
      return given ?? new AbortController().signal;
    }
    const run = createRun(given);
    enter({ kind: "starting", run });
    // An export whose writer throws, or whose format has none, never reaches
    // `saveFile`.
    queueMicrotask(() => {
      if (state.current.kind === "starting") {
        end(run, () => {});
      }
    });
    return run.controller.signal;
  }

  function cancelExport(): boolean {
    const { current } = state;
    if (current.kind === "idle" || current.run.controller.signal.aborted) {
      return false;
    }
    current.run.controller.abort();
    return true;
  }

  function fail(reason: string, error: unknown): void {
    console.error(`DataGrid: ${reason}`, error);
    announce(messages.exportFailed);
  }

  function download(file: ExportFile): void {
    try {
      downloadBlob(exportBlob(file), file.fileName);
    } catch (error) {
      fail("the export could not be saved.", error);
    }
  }

  function saveFile(file: ExportFile | Promise<ExportFile>): boolean {
    if (!canSave()) {
      return false;
    }
    const { current } = state;
    const run = current.kind === "starting" ? current.run : createRun();
    enter({ kind: "writing", run });

    const { signal } = run.controller;
    const cancelled = (): void => {
      end(run, () => {
        announce(messages.exportCancelled);
      });
    };
    if (signal.aborted) {
      cancelled();
    } else {
      signal.addEventListener("abort", cancelled, { once: true });
    }

    const written = (contents: ExportFile): void => {
      end(run, () => {
        download(contents);
      });
    };
    if (file instanceof Promise) {
      file.then(written, (error: unknown) => {
        end(run, () => {
          fail("the export's writer failed.", error);
        });
      });
    } else {
      written(file);
    }
    return true;
  }

  return { saveFile, canSave, exportSignal, cancelExport };
}
