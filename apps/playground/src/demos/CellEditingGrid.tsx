import { useState } from "react";
import {
  DataGrid,
  type CellEditCommitEvent,
  type ColumnDefinition,
} from "@gridkitjs/react";

interface Shipment {
  id: string;
  customer: string;
  crates: number;
  value: number;
  due: Date;
  carrier: string;
  insured: boolean;
}

const initialShipments: readonly Shipment[] = [
  {
    id: "s1",
    customer: "Northwind",
    crates: 12,
    value: 4200,
    due: new Date(2026, 2, 2),
    carrier: "road",
    insured: true,
  },
  {
    id: "s2",
    customer: "Contoso",
    crates: 3,
    value: 860.5,
    due: new Date(2026, 2, 4),
    carrier: "air",
    insured: false,
  },
  {
    id: "s3",
    customer: "Fabrikam",
    crates: 40,
    value: 15990,
    due: new Date(2026, 2, 9),
    carrier: "sea",
    insured: true,
  },
  {
    id: "s4",
    customer: "Tailspin",
    crates: 7,
    value: 1275,
    due: new Date(2026, 2, 11),
    carrier: "road",
    insured: false,
  },
];

const columns: readonly ColumnDefinition<Shipment>[] = [
  { field: "id", label: "Id", width: 70 },
  {
    field: "customer",
    label: "Customer",
    editable: true,
    required: true,
    validate: (value) =>
      typeof value === "string" && value.trim().length < 2
        ? "Enter at least two letters"
        : null,
  },
  {
    field: "crates",
    label: "Crates",
    type: "number",
    editable: true,
    validate: (value) =>
      typeof value === "number" && Number.isInteger(value) && value > 0
        ? null
        : "Enter a whole number above 0",
  },
  {
    field: "value",
    label: "Value",
    type: "currency",
    format: { currency: "EUR" },
    editable: (shipment) => shipment.insured,
  },
  { field: "due", label: "Due", type: "date", editable: true },
  {
    field: "carrier",
    label: "Carrier",
    editable: true,
    options: [
      { value: "road", label: "Road" },
      { value: "air", label: "Air" },
      { value: "sea", label: "Sea" },
    ],
  },
  { field: "insured", label: "Insured", type: "boolean", editable: true },
];

function describe(value: unknown): string {
  return value instanceof Date ? value.toDateString() : JSON.stringify(value);
}

/**
 * Every built-in editor kind in one grid, each commit written back into
 * the rows the grid is given, as an app does. Value is editable only on
 * insured rows; Customer and Crates refuse some values.
 */
export function CellEditingGrid() {
  const [shipments, setShipments] = useState(initialShipments);
  const [commits, setCommits] = useState<readonly string[]>([]);

  function writeBack({
    rowId,
    field,
    value,
    previousValue,
  }: CellEditCommitEvent<Shipment>) {
    setShipments((current) =>
      current.map((shipment) =>
        shipment.id === rowId ? { ...shipment, [field]: value } : shipment,
      ),
    );
    setCommits((current) => [
      `${rowId}.${field}: ${describe(previousValue)} → ${describe(value)}`,
      ...current.slice(0, 4),
    ]);
  }

  return (
    <div>
      <DataGrid
        label="Shipments"
        columns={columns}
        dataSource={shipments}
        getRowId={(shipment) => shipment.id}
        locale="en-GB"
        contextMenu
        onCellEditCommit={writeBack}
      />
      <ol className="mt-2 font-mono text-xs text-gray-600">
        {commits.map((commit, index) => (
          <li key={`${String(index)}-${commit}`}>{commit}</li>
        ))}
      </ol>
    </div>
  );
}
