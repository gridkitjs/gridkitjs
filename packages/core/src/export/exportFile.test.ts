import { afterEach, describe, expect, test, vi } from "vitest";

import { createGridController } from "../controller/createGridController";
import type { GridControllerOptions } from "../controller/gridController";
import { defaultMessages } from "../messages";
import { exportFile, type ExportFileSource } from "./exportFile";
import {
  type ExportAbortSignal,
  type ExportProgress,
  type ExportWriteContext,
  type ExportWriter,
  resolveExportWriters,
} from "./writer";

/** The globals core's `lib` leaves out — see `util/report.ts`. */
declare const console: { error: (message: string) => void };
declare const AbortController: new () => {
  readonly signal: ExportAbortSignal;
  readonly abort: (reason?: unknown) => void;
};

interface Order {
  Id: number;
  Name: string;
}

function source(
  options: GridControllerOptions<Order> = {},
): ExportFileSource<Order> {
  const controller = createGridController<Order>({
    dataSource: [
      { Id: 1, Name: "Ana" },
      { Id: 2, Name: "Bo" },
    ],
    getRowId: (row) => String(row.Id),
    columns: [{ field: "Id", type: "number" }, { field: "Name" }],
    ...options,
  });
  return {
    view: controller.getView(),
    state: controller.getState(),
    options: controller.getOptions(),
    messages: defaultMessages,
  };
}

const writers = resolveExportWriters(undefined);

/** The byte order mark a CSV starts with, spelled out so it shows. */
const BOM = String.fromCharCode(0xfeff);

/** A writer recording what it was given, writing the column ids. */
function recordingWriter(overrides: Partial<ExportWriter> = {}) {
  const calls: ExportWriteContext[] = [];
  const writer: ExportWriter = {
    format: "ids",
    fileExtension: "txt",
    mimeType: "text/plain",
    write: (table, context) => {
      calls.push(context);
      return table.columns.map((column) => column.id).join(" ");
    },
    ...overrides,
  };
  return { writer, calls };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("exportFile", () => {
  test("writes the view with the format's writer, named export", () => {
    expect(exportFile(source(), "csv", {}, writers)).toEqual({
      fileName: "export.csv",
      mimeType: "text/csv;charset=utf-8",
      content: `${BOM}Id,Name\r\n1,Ana\r\n2,Bo`,
    });
  });

  test("narrows the table by the options", () => {
    const file = exportFile(
      source({ defaultRowSelection: ["2"] }),
      "json",
      { columns: ["Name"], scope: "selection" },
      writers,
    );

    expect(file).toMatchObject({ content: '[{"Name":"Bo"}]' });
  });

  test("passes the format its settings", () => {
    const file = exportFile(
      source(),
      "csv",
      { csv: { bom: false, delimiter: ";" } },
      writers,
    );

    expect(file).toMatchObject({ content: "Id;Name\r\n1;Ana\r\n2;Bo" });
  });

  test("gives the writer the grid's locale and messages, and the options", () => {
    const { writer, calls } = recordingWriter();
    const options = { fileName: "orders" };

    expect(
      exportFile(source({ locale: "mk" }), writer, options, writers),
    ).toMatchObject({ fileName: "orders.txt" });
    expect(calls).toEqual([
      {
        locale: "mk",
        messages: defaultMessages,
        columnIds: ["Id", "Name"],
        options,
      },
    ]);
  });

  test("gives the writer the grid's label, and every column's id, exported or not", () => {
    const { writer, calls } = recordingWriter();

    expect(
      exportFile(
        source({
          label: "Orders",
          columns: [
            { field: "Id", exportable: false },
            { field: "Name" },
            { field: "Notes", hidden: true },
          ],
        }),
        writer,
        {},
        writers,
      ),
    ).toMatchObject({ content: "Name" });
    expect(calls).toMatchObject([
      { label: "Orders", columnIds: ["Id", "Name", "Notes"] },
    ]);
  });

  test("takes a writer in place of a format", () => {
    const { writer } = recordingWriter();

    expect(exportFile(source(), writer, {}, writers)).toEqual({
      fileName: "export.txt",
      mimeType: "text/plain",
      content: "Id Name",
    });
  });

  test("uses a writer registered for the format", () => {
    const { writer } = recordingWriter();

    expect(
      exportFile(source(), "ids", {}, resolveExportWriters([writer])),
    ).toMatchObject({ content: "Id Name" });
  });

  test("keeps bytes a writer returns", () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const { writer } = recordingWriter({ write: () => bytes });

    expect(exportFile(source(), writer, {}, writers)).toMatchObject({
      content: bytes,
    });
  });

  test("gives a promise of the file for an asynchronous writer", async () => {
    const { writer } = recordingWriter({
      write: () => Promise.resolve("later"),
    });

    const file = exportFile(source(), writer, {}, writers);

    expect(file).toBeInstanceOf(Promise);
    await expect(file).resolves.toEqual({
      fileName: "export.txt",
      mimeType: "text/plain",
      content: "later",
    });
  });

  test("reports a format with no writer, and gives null", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(exportFile(source(), "xlsx", {}, writers)).toBeNull();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("no export writer for `xlsx`"),
    );
  });
});

describe("exportFile: cancelling", () => {
  /** A writer that never finishes unless told to, and how to tell it. */
  function pendingWriter() {
    const content = Promise.withResolvers<string>();
    const { writer, calls } = recordingWriter({ write: () => content.promise });
    return { writer, calls, ...content };
  }

  test("rejects with the signal's reason as soon as it aborts, whatever the writer does", async () => {
    const { writer, resolve } = pendingWriter();
    const controller = new AbortController();
    const reason = new Error("not wanted any more");

    const file = exportFile(
      source(),
      writer,
      { signal: controller.signal },
      writers,
    );
    controller.abort(reason);

    await expect(file).rejects.toBe(reason);
    resolve("too late");
    await expect(file).rejects.toBe(reason);
  });

  test("leaves no unhandled rejection when the writer fails after it", async () => {
    const { writer, reject } = pendingWriter();
    const controller = new AbortController();

    const file = exportFile(
      source(),
      writer,
      { signal: controller.signal },
      writers,
    );
    controller.abort("stopped");
    await expect(file).rejects.toBe("stopped");

    // Vitest fails the run on a rejection nothing handles.
    reject(new Error("the writer stopped"));
  });

  test("runs no writer once the signal has aborted", async () => {
    const write = vi.fn(() => "written");
    const { writer } = recordingWriter({ write });
    const controller = new AbortController();
    controller.abort("stopped");

    await expect(
      exportFile(source(), writer, { signal: controller.signal }, writers),
    ).rejects.toBe("stopped");
    expect(write).not.toHaveBeenCalled();
  });

  test("rejects when the signal aborts while the writer starts", async () => {
    const controller = new AbortController();
    const { writer } = recordingWriter({
      write: () => {
        controller.abort("stopped");
        return Promise.resolve("written");
      },
    });

    await expect(
      exportFile(source(), writer, { signal: controller.signal }, writers),
    ).rejects.toBe("stopped");
  });

  test("gives the file, or the writer's own error, while the signal does not abort", async () => {
    const { signal } = new AbortController();
    const error = new Error("the library did not load");
    const written = recordingWriter({ write: () => Promise.resolve("later") });
    const failed = recordingWriter({ write: () => Promise.reject(error) });

    await expect(
      exportFile(source(), written.writer, { signal }, writers),
    ).resolves.toMatchObject({ content: "later" });
    await expect(
      exportFile(source(), failed.writer, { signal }, writers),
    ).rejects.toBe(error);
  });

  test("stops listening to the signal once the export has ended", async () => {
    const listeners = new Set<() => void>();
    const signal: ExportAbortSignal = {
      aborted: false,
      reason: undefined,
      addEventListener: (_type, listener) => listeners.add(listener),
      removeEventListener: (_type, listener) => listeners.delete(listener),
    };
    const { writer, resolve } = pendingWriter();

    const file = exportFile(source(), writer, { signal }, writers);
    expect(listeners.size).toBe(1);
    resolve("written");
    await file;

    expect(listeners.size).toBe(0);
  });

  test("gives the file of a writer that is done at once", () => {
    const { signal } = new AbortController();

    expect(exportFile(source(), "json", { signal }, writers)).toMatchObject({
      fileName: "export.json",
    });
  });
});

describe("exportFile: progress", () => {
  test("hands the writer onProgress to report through", () => {
    const onProgress = vi.fn<(progress: ExportProgress) => void>();
    const { writer } = recordingWriter({
      write: (table, { options }) => {
        const total = table.rows.length;
        options.onProgress?.({ done: total, total });
        return "";
      },
    });

    void exportFile(source(), writer, { onProgress }, writers);

    expect(onProgress).toHaveBeenCalledExactlyOnceWith({ done: 2, total: 2 });
  });
});

describe("exportFile: the file's name", () => {
  function nameOf(fileName: string | ((format: string) => string)) {
    const file = exportFile(source(), "csv", { fileName }, writers);
    return file instanceof Promise ? null : file?.fileName;
  }

  test("adds the writer's extension to the name given", () => {
    expect(nameOf("orders")).toBe("orders.csv");
  });

  test("keeps a name already ending with the extension, in any case", () => {
    expect(nameOf("orders.csv")).toBe("orders.csv");
    expect(nameOf("ORDERS.CSV")).toBe("ORDERS.CSV");
  });

  test("asks a function with the format", () => {
    expect(nameOf((format) => `orders-${format}`)).toBe("orders-csv.csv");
  });
});
