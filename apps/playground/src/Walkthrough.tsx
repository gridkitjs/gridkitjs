import { useEffect, type ReactNode } from "react";
import { CellEditingGrid } from "./demos/CellEditingGrid";
import { PdfExportGrid } from "./demos/PdfExportGrid";
import { PinnedColumnsGrid } from "./demos/PinnedColumnsGrid";
import { ServerDataGrid } from "./demos/ServerDataGrid";
import { SharedFieldsDemo } from "./demos/SharedFieldsDemo";
import { WalkthroughGrid } from "./demos/WalkthroughGrid";
import { WalkthroughGroupedGrid } from "./demos/WalkthroughGroupedGrid";

const DEMO_PARAM = "demo";
const DIRECTION_PARAM = "dir";

interface WalkthroughDemo {
  readonly title: string;
  readonly render: () => ReactNode;
}

/**
 * One grid at a time, each on a page of its own so a screen reader meets
 * nothing but a heading and the grid, with the form that edits it where
 * the demo has one. Opened as `/?demo=<id>`.
 */
const demos: Readonly<Record<string, WalkthroughDemo>> = {
  tour: {
    title: "Orders grid",
    render: () => <WalkthroughGrid />,
  },
  grouped: {
    title: "Grouped orders grid",
    render: () => <WalkthroughGroupedGrid />,
  },
  pinned: {
    title: "Pinned columns",
    render: () => <PinnedColumnsGrid />,
  },
  server: {
    title: "Orders from a server",
    render: () => <ServerDataGrid />,
  },
  editing: {
    title: "Editing cells",
    render: () => <CellEditingGrid />,
  },
  pdf: {
    title: "PDF export",
    render: () => <PdfExportGrid />,
  },
  "shared-fields": {
    title: "One definition for a grid and a form",
    render: () => <SharedFieldsDemo />,
  },
};

/** The demo the URL names, or `undefined` for the full playground page. */
export function walkthroughDemoFromUrl(): WalkthroughDemo | undefined {
  const id = new URLSearchParams(window.location.search).get(DEMO_PARAM);
  return id === null ? undefined : demos[id];
}

/** The demo's page. `&dir=rtl` lays it out right to left. */
export function Walkthrough({ demo }: { readonly demo: WalkthroughDemo }) {
  const rtl =
    new URLSearchParams(window.location.search).get(DIRECTION_PARAM) === "rtl";

  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.title = demo.title;
  }, [demo, rtl]);

  return (
    <main className="p-4">
      <h1 className="mb-4 text-xl font-bold">{demo.title}</h1>
      {demo.render()}
    </main>
  );
}
