import type { GridMessages } from "../messages";
import type { FormatLocale } from "../util/format";
import { type CsvOptions, toCsv } from "./csv";
import { type JsonOptions, toJson } from "./json";
import type { ExportOptions, ExportTable } from "./types";

/**
 * The part of an `AbortSignal` an export reads, so that a platform's own is
 * one as it stands.
 */
export interface ExportAbortSignal {
  readonly aborted: boolean;
  /** Why it aborted, which a cancelled export rejects with. */
  readonly reason: unknown;
  readonly addEventListener: (type: "abort", listener: () => void) => void;
  readonly removeEventListener: (type: "abort", listener: () => void) => void;
}

/**
 * How far a writer has come. The units are the writer's own, rows or pages
 * or steps, so read the two as a ratio.
 */
export interface ExportProgress {
  readonly done: number;
  readonly total: number;
}

/**
 * How a grid exports unless a call says otherwise: which rows and columns
 * (every `ExportOptions` field), what the file is called, each built-in
 * format's settings, and how to follow or cancel an export. The grid's
 * `export` option.
 */
export interface GridExportOptions extends ExportOptions {
  /**
   * The file's name, without its extension — the writer's is added unless
   * the name already ends with it. A function is asked per export with the
   * format, `"csv"` or `"xlsx"`. Defaults to `"export"`.
   */
  readonly fileName?: string | ((format: string) => string) | undefined;
  /**
   * How the CSV writer writes. Its `locale`, which `delimiter: "auto"`
   * reads, defaults to the grid's.
   */
  readonly csv?: CsvOptions | undefined;
  /** How the JSON writer writes. */
  readonly json?: JsonOptions | undefined;
  /**
   * Cancels the export when it aborts: the export rejects with the signal's
   * `reason` at once, whether or not its writer reads the signal. A writer
   * that returns its contents without a promise is done before anything can
   * cancel it. A signal that has aborted cancels every export it is given to.
   */
  readonly signal?: ExportAbortSignal | undefined;
  /**
   * Told how far the export has come by a writer that reports it, as often
   * as the writer chooses. The built-in writers finish in one step and
   * report nothing.
   */
  readonly onProgress?: ((progress: ExportProgress) => void) | undefined;
}

/** What a writer is given beside the table: the grid's language and the export's settings. */
export interface ExportWriteContext {
  /** The grid's `locale`. */
  readonly locale: FormatLocale;
  /** The grid's messages, over the defaults. */
  readonly messages: GridMessages;
  /**
   * The grid's `label`, as a title for a document that has none of its own.
   * `undefined` when the grid has none.
   */
  readonly label?: string | undefined;
  /**
   * The id of every data column of the grid, those the table leaves out
   * included, so that a writer with settings by column can tell a column
   * that is hidden from one that does not exist. `exportFile` always sets
   * it; a context built by hand may leave it out.
   */
  readonly columnIds?: readonly string[] | undefined;
  /**
   * The export's options, where a writer finds its own settings: the CSV
   * writer reads `csv`, the JSON writer `json`. A writer of the app's own
   * takes its settings when it is made instead, as a closure. A writer that
   * takes a while calls `onProgress`, and stops once `signal` aborts.
   */
  readonly options: GridExportOptions;
}

/**
 * One export format: how to write an `ExportTable` as a file of it, and what
 * the file is. CSV and JSON ship with the grid; any other — xlsx from
 * `@gridkitjs/export-xlsx`, or one of the app's own — is registered through
 * the grid's `exportWriters`.
 *
 * `write` returns the file's contents, not a file: text, bytes, or a promise
 * of either for a writer that loads a library first. Making a `Blob` of it
 * is the renderer's job.
 */
export interface ExportWriter {
  /** The id the grid knows it by — `"csv"`, `"xlsx"`; one per grid. */
  readonly format: string;
  /** Without the dot: `"csv"`. */
  readonly fileExtension: string;
  /** The file's media type, the `Blob`'s `type`. */
  readonly mimeType: string;
  readonly write: (
    table: ExportTable,
    context: ExportWriteContext,
  ) => string | Uint8Array | Promise<string | Uint8Array>;
}

/** An export ready to save: what `exportFile` hands a renderer to download. */
export interface ExportFile {
  /** With its extension: `"export.csv"`. */
  readonly fileName: string;
  readonly mimeType: string;
  readonly content: string | Uint8Array;
}

/** CSV through `toCsv`, its delimiter read for the grid's locale unless `csv.locale` says otherwise. */
export const csvWriter: ExportWriter = {
  format: "csv",
  fileExtension: "csv",
  mimeType: "text/csv;charset=utf-8",
  write: (table, { locale, options }) =>
    toCsv(table, { locale, ...options.csv }),
};

/** The data rows as JSON, through `toJson`. */
export const jsonWriter: ExportWriter = {
  format: "json",
  fileExtension: "json",
  mimeType: "application/json",
  write: (table, { options }) => toJson(table, options.json),
};

/**
 * Every writer a grid can export with, by format: CSV and JSON, then
 * `writers` — one with a built-in's format replacing it, as an app command
 * replaces a built-in of the same id.
 */
export function resolveExportWriters(
  writers: readonly ExportWriter[] | undefined,
): ReadonlyMap<string, ExportWriter> {
  return new Map(
    [csvWriter, jsonWriter, ...(writers ?? [])].map((writer) => [
      writer.format,
      writer,
    ]),
  );
}
