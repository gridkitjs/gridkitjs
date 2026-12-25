# @gridkitjs/export-pdf

A PDF export for GridKit grids: a writer that turns what the grid shows into a
PDF with selectable, searchable text, the column names and the page number on
every page, groups, totals, styles, links and images. It is written with no
third-party code: its one dependency is
[`@gridkitjs/core`](https://www.npmjs.com/package/@gridkitjs/core). It needs no
DOM, so it runs in the browser, in a worker or in Node.

> **Early development.** The package is at 0.x, where a minor version may
> break.

```bash
pnpm add @gridkitjs/export-pdf
```

> **GridKit ships no font.** For anything beyond Western European Latin
> (Croatian, Polish, Cyrillic, Greek and so on) your app must supply a TrueType
> (`.ttf`) file. Without one, an export of such text fails with an error that
> says so.

Put a font where your app serves files from, such as `public/fonts/`. Noto Sans
is free and covers Latin, Cyrillic and Greek. Then register the writer on the
grid, and its "Export to PDF" command appears in the toolbar's Export dropdown
and wherever export commands are listed:

```tsx
import { DataGrid, type ColumnDefinition } from "@gridkitjs/react";
import { pdfWriter } from "@gridkitjs/export-pdf";

interface Order {
  id: number;
  customer: string;
  amount: number;
}

const orders: Order[] = [
  { id: 1, customer: "Јана Петровска", amount: 1250.5 },
  { id: 2, customer: "Đorđe Čović", amount: 80 },
];

const columns: ColumnDefinition<Order>[] = [
  { field: "customer", label: "Customer" },
  { field: "amount", label: "Amount", type: "number" },
];

const writers = [
  pdfWriter({
    fonts: {
      regular: "/fonts/NotoSans-Regular.ttf",
      bold: "/fonts/NotoSans-Bold.ttf",
    },
  }),
];

export default function App() {
  return (
    <DataGrid
      label="Orders"
      columns={columns}
      dataSource={orders}
      getRowId={(order) => String(order.id)}
      toolbar={{ items: ["export"] }}
      exportWriters={writers}
    />
  );
}
```

For English and other Western European text, `pdfWriter()` alone is enough.

It can't lay out Arabic, Hebrew, Hindi, Thai and other scripts that run from
right to left or need shaping: print the grid and choose "Save as PDF" for
those. Files are tagged for screen readers, but none has been checked with one,
and they make no claim to conform to PDF/UA.

Options, fonts, styling and use on a server:
[gridkitjs.com/docs/export-pdf](https://gridkitjs.com/docs/export-pdf)

## License

MIT © Blagoja Blazhevski
