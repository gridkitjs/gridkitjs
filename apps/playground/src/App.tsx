import { AggregatedGrid } from "./demos/AggregatedGrid";
import { CellEditingGrid } from "./demos/CellEditingGrid";
import { ContextMenuGrid } from "./demos/ContextMenuGrid";
import { CustomPagerGrid } from "./demos/CustomPagerGrid";
import { FilteredGrid } from "./demos/FilteredGrid";
import { FilterMenuGrid } from "./demos/FilterMenuGrid";
import { FormBesideGrid } from "./demos/FormBesideGrid";
import { GroupedGrid } from "./demos/GroupedGrid";
import { InfiniteScrollGrid } from "./demos/InfiniteScrollGrid";
import { LiveMetricsGrid } from "./demos/LiveMetricsGrid";
import { PaginatedGrid } from "./demos/PaginatedGrid";
import { PdfExportGrid } from "./demos/PdfExportGrid";
import { PinnedColumnsGrid } from "./demos/PinnedColumnsGrid";
import { PropsTable } from "./demos/PropsTable";
import { ReactiveToolbarGrid } from "./demos/ReactiveToolbarGrid";
import { ResizableSelectableGrid } from "./demos/ResizableSelectableGrid";
import { ServerDataGrid } from "./demos/ServerDataGrid";
import { ToolbarGrid } from "./demos/ToolbarGrid";
import { VirtualizedGrid } from "./demos/VirtualizedGrid";
import { PresetSwitcher } from "./PresetSwitcher";

export default function App() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">GridKit Playground</h1>
      <PresetSwitcher />
      <p className="mt-2 text-sm">
        The forms components have a page of their own, without the grid:{" "}
        <a href="forms.html" className="text-blue-700 underline">
          forms playground
        </a>
        . The grid and the forms together, as an app would use them:{" "}
        <a href="app.html" className="text-blue-700 underline">
          orders back office
        </a>
        .
      </p>
      <p className="mt-2 text-sm text-gray-600">
        Import from <code>@gridkitjs/react</code> and render it here. Drag a
        column edge to resize, or double-click it to fit the content. Drag a
        header itself to reorder — or focus one and press{" "}
        <code>Ctrl+Arrow</code>. Click a header's sort toggle to cycle
        ascending, descending and off; <code>Shift+Click</code> a second toggle
        to stack it instead of replacing the sort — or focus a header and press{" "}
        <code>Alt+ArrowUp</code> / <code>Alt+Shift+ArrowUp</code>. Tab into the
        grid and the arrow keys move cell to cell; <code>Space</code> selects,{" "}
        <code>Shift+Click</code> takes a range, <code>Ctrl+A</code> takes every
        row and <code>Escape</code> lets them go.
      </p>
      <div className="mt-4">
        <ResizableSelectableGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">A form beside a grid</h2>
      <p className="mt-2 text-sm text-gray-600">
        Select an order to edit it in the form, then save it back to the row.
        The form and the grid share one palette, so switch the preset above to
        compare them under each.
      </p>
      <div className="mt-2">
        <FormBesideGrid />
      </div>
      <p className="mt-2 text-sm text-gray-600">
        The same columns and form fields built from one set of field
        definitions, each type drawn as its own input, are on a page of their
        own: <a href="?demo=shared-fields">?demo=shared-fields</a>.
      </p>
      <h2 className="mt-8 text-lg font-bold">
        <code>editable</code> columns, written back to state
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Focus a cell and press <code>Enter</code> or <code>F2</code>, type, or
        double-click to edit it; <code>Enter</code> commits, <code>Escape</code>{" "}
        cancels and <code>Tab</code> moves to the next editable cell. Customer
        refuses fewer than two letters and Crates anything but a whole number
        above 0; Value is editable only on insured rows. Each commit is written
        into the rows and logged below. Also on a page of its own:{" "}
        <a href="?demo=editing">?demo=editing</a>.
      </p>
      <div className="mt-2">
        <CellEditingGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        Same data, <code>defaultFilter</code>-seeded
      </h2>
      <div className="mt-2">
        <FilteredGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>excelFilter</code>, over 100,000 rows
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Click a header's filter button, or focus a header and press{" "}
        <code>Alt+Shift+ArrowDown</code>, to open its filter popup. The excel
        editor checks values off a searchable list with counts; the simple one
        takes one or two conditions. Switch between them and the filters stay.{" "}
        <code>Name</code> has 100,000 different values, and its list opens at
        once.
      </p>
      <div className="mt-2">
        <FilterMenuGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>groupableColumns</code>, grouped by Status
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Click a header's group icon, or focus a header and press{" "}
        <code>Alt+ArrowDown</code>, to add or remove it from the group-by stack.
        Click a group row, or focus it and press <code>Space</code>/
        <code>Enter</code>, to expand or collapse it.
      </p>
      <div className="mt-2">
        <GroupedGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>paginated</code>, grouped by Region
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        A page never splits a group — <code>pageSize</code> counts top-level
        groups here, not leaf rows, so pages hold a different number of rendered
        rows despite sharing one size. Change the page size, sort a column, or
        add/remove a group-by level to see the grid jump back to page 1.
      </p>
      <div className="mt-2">
        <PaginatedGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>pager.template</code>, a fully custom pager
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Replaces the built-in pager's markup entirely — this one is styled
        nothing like it, to show <code>paginated</code> row-windowing works the
        same either way.
      </p>
      <div className="mt-2">
        <CustomPagerGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>aggregates</code>, grouped by Region
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Every built-in aggregate at once — <code>sum</code>/<code>avg</code>/
        <code>min</code>/<code>max</code> of Amount, <code>min</code>/
        <code>max</code> of the Closed date, <code>count</code> of every row,
        <code>countDistinct</code> of Rep — plus a custom function computing the
        percent of rows still Open. Each region's results render inline or as
        their own summary row, per <code>groupAggregateDisplay</code>, computed
        over the full dataset regardless of what's currently rendered. A
        grand-total footer below the grid totals every row the same way,
        regardless of grouping or collapse state.
      </p>
      <div className="mt-2">
        <AggregatedGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>contextMenu</code>, shaped per place
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Right-click a row — or focus a cell and press <code>Shift+F10</code> —
        for its actions, logged below, ahead of the default items. A header's
        menu adds an <code>Aggregate</code> submenu of checkable Sum, Average,
        Min, Max and Count, applied to the column clicked or, when it is
        selected, every selected column; <code>Ctrl+Click</code> headers to
        select several first.
      </p>
      <div className="mt-2">
        <ContextMenuGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>toolbar</code>, the grid's own
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Type in the search box to filter every column; "Clear filters" empties
        it. "Choose columns" opens the column chooser: Id cannot be hidden, and
        Notes starts hidden. "By region" is a toggle that groups the rows,
        "Groups" and "Orders" are dropdowns — the second of the app's own
        actions, logged below — "Export" downloads the rows as CSV or JSON, or
        only the selected ones, and the count at the end is a custom entry. Tab
        to the toolbar and move with the arrow keys; narrow the window to see
        items move into "More".
      </p>
      <div className="mt-2">
        <ToolbarGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>exportWriters</code>, a PDF writer
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        "Export to PDF" in the Export dropdown writes the grid in a font this
        app supplies, with its groups, totals and colours. "Every column" adds
        twelve hidden columns, which splits the table across pages. Also on a
        page of its own: <a href="?demo=pdf">?demo=pdf</a>.
      </p>
      <div className="mt-2">
        <PdfExportGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>usePaginationState</code>/<code>useSelectionState</code>, an
        external toolbar
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        The pager and selection count above the grid live entirely outside{" "}
        <code>DataGrid</code>'s own tree — no <code>ref</code>-plus-
        <code>on*Change</code> wiring, just the reactive hooks reading the grid
        through its <code>ref</code>. Sort a column to see the toolbar follow
        the silent page reset too.
      </p>
      <div className="mt-2">
        <ReactiveToolbarGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>virtualized</code>, 5,000 rows
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Only the rows near the current scroll position are ever mounted — watch
        the DOM node count in devtools stay flat while scrolling instead of
        climbing with the dataset. <code>Notes</code> wraps on roughly one row
        in five, so heights are measured per row rather than assumed uniform.
      </p>
      <div className="mt-2">
        <VirtualizedGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>pinned</code>, columns at both edges
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Id and Name are pinned to the start and Amount to the end; scroll
        sideways and the rest pass under them, in the header, the rows and the
        footer. Right-click a header to pin or unpin it. Also on a page of its
        own: <a href="?demo=pinned">?demo=pinned</a>, and right to left with{" "}
        <a href="?demo=pinned&amp;dir=rtl">&amp;dir=rtl</a>.
      </p>
      <div className="mt-2">
        <PinnedColumnsGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>infiniteScroll</code>, paired with <code>virtualized</code>
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Starts with one 100-row chunk of the same 5,000-row dataset loaded;
        scrolling near the bottom loads the next chunk after a simulated 500ms
        request, showing a loading row while it's in flight. The sentinel
        disappears once every row has loaded.
      </p>
      <div className="mt-2">
        <InfiniteScrollGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        <code>dataMode="server"</code>, pages from a server
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        The grid holds the sort, the filter and the page, and a pretend server
        answers each change after 600ms with one page of 95 orders and the
        total, <code>rowCount</code>, which the pager counts its pages from. The
        overlay shows while a request is in flight; an answer a newer request
        replaced is dropped. Also on a page of its own:{" "}
        <a href="?demo=server">?demo=server</a>.
      </p>
      <div className="mt-2">
        <ServerDataGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">Fast-changing async data</h2>
      <p className="mt-2 text-sm text-gray-600">
        A mock metrics feed ticking every 700ms — each tick resolves a promise
        (standing in for a websocket/poll response) with a whole new row set,
        which just becomes the grid's next <code>dataSource</code>. Red/green
        marks a value that rose or fell since the previous tick.
      </p>
      <div className="mt-2">
        <LiveMetricsGrid />
      </div>
      <h2 className="mt-8 text-lg font-bold">
        PropsTable, in a 360px-wide panel
      </h2>
      <div className="mt-2 w-90 border border-dashed border-red-400 p-2">
        <PropsTable />
      </div>
    </main>
  );
}
