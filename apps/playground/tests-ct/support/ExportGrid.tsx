import { useRef, useState } from "react";
import type { ColumnDefinition } from "@gridkitjs/core";
import { pdfWriter } from "@gridkitjs/export-pdf";
import { xlsxWriter } from "@gridkitjs/export-xlsx";
import {
  DataGrid,
  type DataGridApi,
  type DataGridProps,
  type ExportAbortSignal,
  type ExportWriter,
  type GridExportOptions,
} from "@gridkitjs/react";

interface Row {
  id: string;
  name: string;
  region: string;
  score: number;
  code: string;
  notes: string;
}

const rows: Row[] = [
  {
    id: "r1",
    name: "Alice",
    region: "West",
    score: 30,
    code: "A1",
    notes: "x",
  },
  { id: "r2", name: "Bravo", region: "East", score: 9, code: "B2", notes: "y" },
  {
    id: "r3",
    name: "Charlie",
    region: "West",
    score: 21,
    code: "C3",
    notes: "z",
  },
  {
    id: "r4",
    name: "Delta",
    region: "East",
    score: 14,
    code: "D4",
    notes: "w",
  },
];

const columns: readonly ColumnDefinition<Row>[] = [
  { field: "name", label: "Name", width: 120 },
  { field: "region", label: "Region", width: 100 },
  { field: "score", label: "Score", width: 80, type: "number" },
  { field: "code", label: "Code", width: 80, hidden: true },
  { field: "notes", label: "Notes", width: 80, exportable: false },
];

/** Writes every exported row's cells, space-separated, rows split by ` | `. */
const linesWriter: ExportWriter = {
  format: "lines",
  fileExtension: "txt",
  mimeType: "text/plain",
  write: (table) =>
    table.rows
      .map((row) => row.cells.map((cell) => cell.text).join(" "))
      .join(" | "),
};

/** A PDF writer that always fails, as one whose library would not load. */
const failingWriter: ExportWriter = {
  format: "pdf",
  fileExtension: "pdf",
  mimeType: "application/pdf",
  write: () => Promise.reject(new Error("the PDF library did not load")),
};

/** The real xlsx writer, made once as an app would. */
const realWriters: readonly ExportWriter[] = [
  xlsxWriter({ sheetName: "Players" }),
];

/** The real PDF writer, as an app without any options makes it. */
const realPdfWriters: readonly ExportWriter[] = [pdfWriter()];

/** `controller`'s signal, telling `onCount` how many listen to it. */
function countedSignal(
  { signal }: AbortController,
  onCount: (count: number) => void,
): ExportAbortSignal {
  let count = 0;
  return {
    get aborted() {
      return signal.aborted;
    },
    get reason() {
      return signal.reason as unknown;
    },
    addEventListener: (type, listener) => {
      signal.addEventListener(type, listener);
      count += 1;
      onCount(count);
    },
    removeEventListener: (type, listener) => {
      signal.removeEventListener(type, listener);
      count -= 1;
      onCount(count);
    },
  };
}

export interface ExportGridProps extends Omit<
  DataGridProps<Row>,
  "columns" | "dataSource" | "getRowId" | "exportWriters" | "ref"
> {
  /**
   * Registers two writers a spec cannot pass, being functions: an xlsx one
   * that writes the bytes of `rows: N` only once "Finish writing" is
   * pressed, counting in `xlsx-writes` each time it starts, and a PDF one
   * that always fails.
   */
  readonly withWriters?: boolean;
  /**
   * What `withWriters`' xlsx writer does as it starts, in place of waiting
   * to finish: cancels its own export and then writes, or throws.
   */
  readonly xlsxStart?: "cancels" | "throws";
  /**
   * Gives the grid's `export` option a signal that "Abort signal" aborts,
   * its listeners counted in `signal-listeners`.
   */
  readonly withSignal?: boolean;
  /** Registers the real xlsx writer, `@gridkitjs/export-xlsx`'s. */
  readonly withXlsxWriter?: boolean;
  /** Registers the real PDF writer, `@gridkitjs/export-pdf`'s, alone. */
  readonly withPdfWriter?: boolean;
  /** What "Export data" passes to `exportData`; `"csv"` when left out. */
  readonly dataFormat?: string;
  readonly dataOptions?: GridExportOptions;
}

/**
 * A grid of four rows — Name, Region, Score, a hidden Code and an
 * unexportable Notes column — whose ref a spec drives through buttons:
 * "Export data" calls `exportData(dataFormat, dataOptions)`, "Export lines"
 * `exportData` with a writer of the fixture's own. Either writes what the
 * `Blob` held — its type, whether its bytes begin with a UTF-8 byte order
 * mark, and its text — or the rejection's message to `result`. "Cancel
 * export" writes what `cancelExport()` returned to `cancelled`.
 */
export default function ExportGrid({
  withWriters = false,
  withXlsxWriter = false,
  withPdfWriter = false,
  xlsxStart,
  withSignal = false,
  dataFormat = "csv",
  dataOptions,
  ...props
}: ExportGridProps) {
  const gridRef = useRef<DataGridApi<Row>>(null);
  const finishRef = useRef<(() => void) | null>(null);
  const [result, setResult] = useState("");
  const [cancelled, setCancelled] = useState("");
  const [xlsxWrites, setXlsxWrites] = useState(0);
  const [signalListeners, setSignalListeners] = useState(0);
  const [controller] = useState(() => new AbortController());
  const [signal] = useState(() =>
    countedSignal(controller, setSignalListeners),
  );
  const [writers] = useState<readonly ExportWriter[]>(() => [
    {
      format: "xlsx",
      fileExtension: "xlsx",
      mimeType: "application/octet-stream",
      write: (table) => {
        setXlsxWrites((count) => count + 1);
        if (xlsxStart === "throws") {
          throw new Error("the xlsx writer did not start");
        }
        if (xlsxStart === "cancels") {
          gridRef.current?.cancelExport();
          return "cancelled";
        }
        return new Promise((resolve) => {
          finishRef.current = () => {
            resolve(
              new TextEncoder().encode(`rows: ${String(table.rows.length)}`),
            );
          };
        });
      },
    },
    failingWriter,
  ]);
  const registered = withWriters ? writers : undefined;
  const real = withXlsxWriter ? realWriters : undefined;

  async function show(blob: Promise<Blob> | undefined): Promise<void> {
    try {
      const resolved = await blob;
      if (resolved === undefined) return;
      const bytes = new Uint8Array(await resolved.arrayBuffer());
      setResult(
        JSON.stringify({
          type: resolved.type,
          bom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf,
          text: await resolved.text(),
        }),
      );
    } catch (error) {
      setResult(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <div>
      <DataGrid
        label="Export grid"
        {...props}
        export={withSignal ? { ...props.export, signal } : props.export}
        ref={gridRef}
        columns={columns}
        dataSource={rows}
        getRowId={(row) => row.id}
        exportWriters={withPdfWriter ? realPdfWriters : (real ?? registered)}
      />
      <button
        type="button"
        onClick={() => {
          void show(gridRef.current?.exportData(dataFormat, dataOptions));
        }}
      >
        Export data
      </button>
      <button
        type="button"
        onClick={() => {
          void show(gridRef.current?.exportData(linesWriter));
        }}
      >
        Export lines
      </button>
      <button
        type="button"
        onClick={() => {
          finishRef.current?.();
        }}
      >
        Finish writing
      </button>
      <button
        type="button"
        onClick={() => {
          setCancelled(String(gridRef.current?.cancelExport()));
        }}
      >
        Cancel export
      </button>
      <button
        type="button"
        onClick={() => {
          controller.abort(new Error("the app needs it no more"));
        }}
      >
        Abort signal
      </button>
      <output data-testid="cancelled">{cancelled}</output>
      <output data-testid="signal-listeners">{signalListeners}</output>
      <output data-testid="result">{result}</output>
      <output data-testid="xlsx-writes">{xlsxWrites}</output>
    </div>
  );
}
