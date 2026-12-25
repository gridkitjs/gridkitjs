/**
 * Exports a grid to a PDF in plain Node, with no DOM, the way a server job
 * would: once in the font the app supplies, and once without one, which has
 * to fail by saying that a font is needed. Also checks that the package
 * brings no font, no test file and no dependency but `@gridkitjs/core`.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createGridController,
  defaultMessages,
  exportFile,
  resolveExportWriters,
} from "@gridkitjs/core";
import { PdfExportError, pdfWriter } from "@gridkitjs/export-pdf";

/** @param {string} message */
function fail(message) {
  console.error(message);
  process.exit(1);
}

if (typeof globalThis.document !== "undefined") {
  fail("A DOM is present, so this check would prove nothing.");
}

const controller = createGridController({
  label: "Нарачки",
  dataSource: [
    { id: 1, customer: "Јана Петровска", amount: 1250.5 },
    { id: 2, customer: "Đorđe Čović", amount: 80 },
  ],
  columns: [
    { field: "id", type: "number" },
    { field: "customer" },
    { field: "amount", type: "number" },
  ],
  locale: "mk",
});

/** @param {import("@gridkitjs/core").ExportWriter} writer */
async function exportWith(writer) {
  return exportFile(
    {
      view: controller.getView(),
      state: controller.getState(),
      options: controller.getOptions(),
      messages: defaultMessages,
    },
    writer,
    { fileName: "orders" },
    resolveExportWriters([writer]),
  );
}

const font = fileURLToPath(
  import.meta
    .resolve("@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf"),
);
const file = await exportWith(
  pdfWriter({ fonts: { regular: () => readFile(font) } }),
);
if (file === null || typeof file.content === "string") {
  fail("The writer did not return the document's bytes.");
}
const bytes = Buffer.from(file.content);
if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
  fail("The document does not start as a PDF does.");
}
if (!bytes.subarray(-6).equals(Buffer.from("%%EOF\n"))) {
  fail("The document does not end as a PDF does.");
}

try {
  await exportWith(pdfWriter());
  fail("Cyrillic without a font was exported.");
} catch (error) {
  if (!(error instanceof PdfExportError) || error.code !== "font-required") {
    throw error;
  }
}

const installed = path.join(
  import.meta.dirname,
  "node_modules/@gridkitjs/export-pdf",
);
const unexpected = readdirSync(installed, { recursive: true })
  .map(String)
  .filter((name) => /\.(ttf|otf|woff2?)$|\btests?\b/.test(name));
if (unexpected.length > 0) {
  fail(`The package brings ${unexpected.join(", ")}.`);
}
const { dependencies } = JSON.parse(
  readFileSync(path.join(installed, "package.json"), "utf8"),
);
if (Object.keys(dependencies).join() !== "@gridkitjs/core") {
  fail(`The package depends on ${Object.keys(dependencies).join(", ")}.`);
}

const out = path.join(import.meta.dirname, "out");
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, file.fileName), bytes);
console.log(`Wrote out/${file.fileName}, ${String(bytes.length)} bytes.`);
