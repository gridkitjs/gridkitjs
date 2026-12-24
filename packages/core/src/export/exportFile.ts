import type { GridMessages } from "../messages";
import { reportError } from "../util/report";
import { buildExportTable, type ExportSource } from "./buildExportTable";
import type {
  ExportAbortSignal,
  ExportFile,
  ExportWriter,
  GridExportOptions,
} from "./writer";

/**
 * What `exportFile` exports from: an `ExportSource` whose messages are the
 * grid's whole set, since a writer may print any of them, and that may carry
 * the grid's `label`. A `GridCommandContext` is one as it stands.
 */
export interface ExportFileSource<Row> extends ExportSource<Row> {
  readonly messages: GridMessages;
  readonly options: ExportSource<Row>["options"] & {
    readonly label?: string | undefined;
  };
}

/**
 * `fileName` with `extension` after it, unless it already ends with it — so
 * `"orders"` and `"orders.csv"` both save as `orders.csv`.
 */
function withExtension(fileName: string, extension: string): string {
  const suffix = `.${extension}`;
  return fileName.toLowerCase().endsWith(suffix.toLowerCase())
    ? fileName
    : fileName + suffix;
}

/** `format` when it is a writer, else the one registered for it — reported when there is none. */
function writerFor(
  format: string | ExportWriter,
  writers: ReadonlyMap<string, ExportWriter>,
): ExportWriter | null {
  if (typeof format !== "string") {
    return format;
  }
  const writer = writers.get(format);
  if (writer === undefined) {
    reportError(
      `there is no export writer for \`${format}\` — register one through \`exportWriters\`.`,
    );
    return null;
  }
  return writer;
}

function fileNameFor(options: GridExportOptions, writer: ExportWriter): string {
  const { fileName = "export" } = options;
  const name =
    typeof fileName === "function" ? fileName(writer.format) : fileName;
  return withExtension(name, writer.fileExtension);
}

/**
 * Calls `listener` with `signal`'s reason once it aborts, at once when it
 * already has. Returns what stops listening for that.
 */
function onAbort(
  signal: ExportAbortSignal,
  listener: (reason: unknown) => void,
): () => void {
  const abort = (): void => {
    listener(signal.reason);
  };
  if (signal.aborted) {
    abort();
  } else {
    signal.addEventListener("abort", abort);
  }
  return () => {
    signal.removeEventListener("abort", abort);
  };
}

/**
 * What `content` resolves to, unless `signal` aborts first: then a
 * rejection with its reason, whatever becomes of `content` afterwards.
 */
async function unlessAborted<Content>(
  content: Promise<Content>,
  signal: ExportAbortSignal | undefined,
): Promise<Content> {
  if (signal === undefined) {
    return content;
  }
  let release = (): void => {};
  const aborted = new Promise<never>((_resolve, reject) => {
    release = onAbort(signal, reject);
  });
  try {
    return await Promise.race([aborted, content]);
  } finally {
    release();
  }
}

/**
 * The grid's view exported as a file of `format`: the table `options`
 * narrow, written by that format's writer among `writers` (see
 * `resolveExportWriters`) — or by `format` itself, when it is a writer —
 * and named. A writer that returns a promise gives a promise of the file.
 *
 * `options.signal` cancels it, for any writer: one that has already aborted
 * runs none, and one that aborts while a writer's promise is pending rejects
 * at once. Either way the promise rejects with the signal's reason.
 *
 * A format no writer is registered for is reported and gives `null`, so a
 * renderer saves nothing rather than failing.
 */
export function exportFile<Row>(
  source: ExportFileSource<Row>,
  format: string | ExportWriter,
  options: GridExportOptions,
  writers: ReadonlyMap<string, ExportWriter>,
): ExportFile | Promise<ExportFile> | null {
  const writer = writerFor(format, writers);
  if (writer === null) {
    return null;
  }
  const { signal } = options;
  if (signal?.aborted === true) {
    return new Promise((_resolve, reject) => {
      onAbort(signal, reject);
    });
  }
  const content = writer.write(buildExportTable(source, options), {
    locale: source.options.locale,
    messages: source.messages,
    label: source.options.label,
    columnIds: source.view.dataColumns.map(({ id }) => id),
    options,
  });
  const fileName = fileNameFor(options, writer);
  const { mimeType } = writer;
  return content instanceof Promise
    ? unlessAborted(content, signal).then((resolved) => ({
        fileName,
        mimeType,
        content: resolved,
      }))
    : { fileName, mimeType, content };
}
