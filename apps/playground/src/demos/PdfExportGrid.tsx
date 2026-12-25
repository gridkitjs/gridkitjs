import { useRef, useState } from "react";
import bold from "@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url";
import regular from "@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url";
import { pdfWriter } from "@gridkitjs/export-pdf";
import {
  DataGrid,
  type ColumnDefinition,
  type DataGridApi,
  type ExportProgress,
} from "@gridkitjs/react";

interface Shipment {
  id: number;
  customer: string;
  city: string;
  weight: number;
  amount: number;
  sent: Date;
  notes: string;
  /** Not a column: it colours the row in the PDF. */
  overdue: boolean;
}

const customers = [
  "Јана Петровска",
  "Ѓорѓи Ќосев",
  "Đorđe Čović",
  "Łukasz Żółty",
  "Νίκος Γεωργίου",
];
const cities = ["Скопје", "Битола", "Охрид"];
const notes = [
  "Кревко, да се чува од удари и влага при целиот превоз.",
  "Да се остави на рецепција.",
  "",
];

const ROW_COUNT = 1500;

const rows: Shipment[] = Array.from({ length: ROW_COUNT }, (_, index) => ({
  id: index + 1,
  customer: customers[index % customers.length] ?? "",
  city: cities[index % cities.length] ?? "",
  weight: 1 + ((index * 7) % 40),
  amount: ((index * 53) % 1200) - 100,
  sent: new Date(2026, index % 12, 1 + (index % 28)),
  notes: notes[index % notes.length] ?? "",
  overdue: index % 11 === 3,
}));

/** Hidden in the grid, and in the file only with "Every column". */
const months: ColumnDefinition<Shipment>[] = Array.from(
  { length: 12 },
  (_, month) => ({
    field: "weight",
    id: `month${String(month + 1)}`,
    label: `Месец ${String(month + 1)}`,
    type: "number",
    width: 110,
    hidden: true,
  }),
);

const columns: ColumnDefinition<Shipment>[] = [
  { field: "customer", label: "Купувач", width: 170 },
  { field: "city", label: "Град", width: 110 },
  { field: "weight", label: "Тежина", type: "number", width: 100 },
  { field: "amount", label: "Износ", type: "number", width: 110 },
  { field: "sent", label: "Испратено", type: "date", width: 130 },
  { field: "notes", label: "Забелешка", width: 220 },
  ...months,
];

const writers = [
  pdfWriter<Shipment>({
    fonts: { regular, bold },
    page: { fitToWidth: false },
    subtitle: "Сите градови",
    timestamp: true,
    pageHeader: ({ page, title }) => (page === 1 ? undefined : title),
    pageFooter: ({ page, pageCount }) => ({
      right: `Страница ${String(page)} од ${String(pageCount)}`,
    }),
    columns: { notes: { width: "fill", maxLines: 2 } },
    styles: {
      header: { background: "#1f2937", color: "#ffffff" },
      stripe: "#f8fafc",
    },
    cellStyle: ({ column, cell, row }) => {
      if (row?.overdue) return { background: "#fdecea" };
      return column.id === "amount" && Number(cell.value) < 0
        ? { color: "#b00020" }
        : undefined;
    },
  }),
];

type ExportStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "writing"; readonly progress: ExportProgress }
  | { readonly kind: "done" }
  | { readonly kind: "cancelled" };

/**
 * "Export to PDF" of Macedonian, Croatian, Polish and Greek text, in a font
 * this app supplies: grouped by city, with totals, a dark header, red
 * negative amounts and overdue rows filled. "Every column" exports twelve
 * hidden columns too, which splits the table across pages with its first
 * column on each. "Cancel" ends an export under way.
 */
export function PdfExportGrid() {
  const gridRef = useRef<DataGridApi<Shipment>>(null);
  const [everyColumn, setEveryColumn] = useState(false);
  const [status, setStatus] = useState<ExportStatus>({ kind: "idle" });

  return (
    <div>
      <DataGrid
        ref={gridRef}
        columns={columns}
        dataSource={rows}
        getRowId={(row) => String(row.id)}
        label="Пратки"
        locale="mk"
        height={320}
        virtualized
        sortableColumns
        selectable={{ rows: "multiple" }}
        defaultGroupBy={[{ columnId: "city" }]}
        aggregates={[
          { columnId: "weight", fn: "sum" },
          { columnId: "amount", fn: "sum" },
        ]}
        toolbar={{ items: ["search", "spacer", "export"] }}
        exportWriters={writers}
        export={{
          fileName: "pratki",
          columns: everyColumn ? "all" : "visible",
          onProgress: (progress) => {
            setStatus(
              progress.done === progress.total
                ? { kind: "done" }
                : { kind: "writing", progress },
            );
          },
        }}
      />
      <div className="mt-2 flex items-center gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={everyColumn}
            onChange={(event) => {
              setEveryColumn(event.target.checked);
            }}
          />
          Every column
        </label>
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => {
            if (gridRef.current?.cancelExport()) {
              setStatus({ kind: "cancelled" });
            }
          }}
        >
          Cancel
        </button>
        {status.kind === "writing" && (
          <progress
            aria-label="PDF export"
            value={status.progress.done}
            max={status.progress.total}
          />
        )}
        {status.kind === "done" && <span>The PDF is ready.</span>}
        {status.kind === "cancelled" && <span>The export was cancelled.</span>}
      </div>
    </div>
  );
}
