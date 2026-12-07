/** How files reached the input: dropped on its target, or pasted in it. */
export type FileArrival = "drop" | "paste";

export interface FileDropOptions {
  /** Files dragged over the target, or no longer. */
  readonly onDragChange: (over: boolean) => void;
  /** Files dropped on the target, folders left out. */
  readonly onFiles: (
    files: readonly File[],
    how: FileArrival,
    nativeEvent: Event,
  ) => void;
  /** While true, a drag over the target is not taken and a drop opens nothing. */
  readonly disabled: boolean;
}

export interface AttachedFileDrop {
  /** Replaces the options, from the next event on; turning `disabled` on ends a drag. */
  readonly setOptions: (options: FileDropOptions) => void;
  /** Removes every listener, ending a drag under way. */
  readonly detach: () => void;
}

/**
 * Where a drag of files over the target is:
 *
 * - `idle`: none.
 * - `over`: files dragged over it, `depth` counting the `dragenter`s on
 *   it and its children not yet left, so moving onto a child does not
 *   end the drag.
 * - `detached`: every listener is gone.
 */
export type FileDragState =
  | { readonly kind: "idle" }
  | { readonly kind: "over"; readonly depth: number }
  | { readonly kind: "detached" };

type FileDragAction =
  | { readonly type: "enter" }
  | { readonly type: "leave" }
  | { readonly type: "end" }
  | { readonly type: "detach" };

const IDLE: FileDragState = { kind: "idle" };

function fileDragReducer(
  state: FileDragState,
  action: FileDragAction,
): FileDragState {
  if (state.kind === "detached") {
    return state;
  }
  switch (action.type) {
    case "enter":
      return {
        kind: "over",
        depth: state.kind === "over" ? state.depth + 1 : 1,
      };
    case "leave":
      return state.kind === "over" && state.depth > 1
        ? { kind: "over", depth: state.depth - 1 }
        : IDLE;
    case "end":
      return IDLE;
    case "detach":
      return { kind: "detached" };
  }
}

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes("Files") === true;
}

/** The files a drop carries, without the folders a drop can hold too. */
function droppedFiles(transfer: DataTransfer): File[] {
  if (transfer.items.length === 0) {
    return [...transfer.files];
  }
  const files: File[] = [];
  for (const item of transfer.items) {
    if (item.kind !== "file" || item.webkitGetAsEntry()?.isDirectory === true) {
      continue;
    }
    const file = item.getAsFile();
    if (file !== null) {
      files.push(file);
    }
  }
  return files;
}

/**
 * Takes files dragged over `target`, a file input's field or a larger area
 * around it: `onDragChange` says while files are over it, so the renderer
 * can say so, and a drop hands the files to `onFiles`, leaving folders
 * out. A drag of anything but files (text, a link) is left to the
 * browser.
 */
export function attachFileDrop(
  target: HTMLElement,
  initialOptions: FileDropOptions,
): AttachedFileDrop {
  let options = initialOptions;
  let state: FileDragState = IDLE;
  const events = new AbortController();
  const { signal } = events;

  function dispatch(action: FileDragAction): void {
    const wasOver = state.kind === "over";
    state = fileDragReducer(state, action);
    const isOver = state.kind === "over";
    if (wasOver !== isOver) {
      options.onDragChange(isOver);
    }
  }

  function takes(event: DragEvent): boolean {
    return !options.disabled && carriesFiles(event);
  }

  target.addEventListener(
    "dragenter",
    (event) => {
      if (takes(event)) {
        event.preventDefault();
        dispatch({ type: "enter" });
      }
    },
    { signal },
  );
  target.addEventListener(
    "dragover",
    (event) => {
      if (takes(event)) {
        event.preventDefault();
        if (event.dataTransfer !== null) {
          event.dataTransfer.dropEffect = "copy";
        }
      }
    },
    { signal },
  );
  target.addEventListener(
    "dragleave",
    (event) => {
      if (takes(event)) {
        dispatch({ type: "leave" });
      }
    },
    { signal },
  );
  target.addEventListener(
    "drop",
    (event) => {
      if (!takes(event) || event.dataTransfer === null) {
        return;
      }
      event.preventDefault();
      dispatch({ type: "end" });
      const files = droppedFiles(event.dataTransfer);
      if (files.length > 0) {
        options.onFiles(files, "drop", event);
      }
    },
    { signal },
  );

  return {
    setOptions(next) {
      options = next;
      if (next.disabled) {
        dispatch({ type: "end" });
      }
    },
    detach() {
      if (state.kind === "detached") {
        return;
      }
      events.abort();
      dispatch({ type: "detach" });
    },
  };
}

export interface FilePasteOptions {
  /** Files pasted while focus is inside the root. */
  readonly onFiles: (
    files: readonly File[],
    how: FileArrival,
    nativeEvent: Event,
  ) => void;
  readonly disabled: boolean;
}

export interface AttachedFilePaste {
  readonly setOptions: (options: FilePasteOptions) => void;
  /** Removes the listener. */
  readonly detach: () => void;
}

/**
 * Hands the files of a paste (<kbd>Ctrl</kbd>+<kbd>V</kbd> with files on
 * the clipboard, where the browser supports it) made while focus is
 * inside `root` to `onFiles`. A paste of text is left to the browser.
 */
export function attachFilePaste(
  root: HTMLElement,
  initialOptions: FilePasteOptions,
): AttachedFilePaste {
  let options = initialOptions;
  const events = new AbortController();
  root.addEventListener(
    "paste",
    (event) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (options.disabled || files.length === 0) {
        return;
      }
      event.preventDefault();
      options.onFiles(files, "paste", event);
    },
    { signal: events.signal },
  );
  return {
    setOptions(next) {
      options = next;
    },
    detach() {
      events.abort();
    },
  };
}

/**
 * Makes `input`, an `<input type="file">`, hold `files`, so a form
 * submits them whether they were chosen in its dialog, dropped or pasted.
 */
export function writeInputFiles(
  input: HTMLInputElement,
  files: readonly File[],
): void {
  const transfer = new DataTransfer();
  for (const file of files) {
    transfer.items.add(file);
  }
  input.files = transfer.files;
}
