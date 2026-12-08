import type { ReactNode } from "react";
import { FormsProvider } from "@gridkitjs/forms";
import { EventLogPanel } from "../forms/EventLogPanel";
import { EventLogProvider } from "../forms/eventLog";
import { PageControls } from "../forms/PageControls";
import {
  PlaygroundSettingsProvider,
  usePlaygroundSettings,
} from "../forms/settings";
import { FieldArraysDemo } from "./FieldArraysDemo";
import { ReactHookFormDemo } from "./ReactHookFormDemo";
import { ServerErrorsDemo } from "./ServerErrorsDemo";
import { TanStackFormDemo } from "./TanStackFormDemo";

/**
 * Each form library's demo, then the recipes worth seeing work, by the
 * `?demo=` value that shows one alone.
 */
const DEMOS: readonly {
  readonly id: string;
  readonly Demo: () => ReactNode;
}[] = [
  { id: "react-hook-form", Demo: ReactHookFormDemo },
  { id: "tanstack-form", Demo: TanStackFormDemo },
  { id: "field-arrays", Demo: FieldArraysDemo },
  { id: "server-errors", Demo: ServerErrorsDemo },
];

/** The demos `?demo=` names, or every demo when it names none of them. */
function demosFromUrl() {
  const id = new URLSearchParams(window.location.search).get("demo");
  const chosen = DEMOS.filter((demo) => demo.id === id);
  return chosen.length > 0 ? chosen : DEMOS;
}

/** Gives every form on the page its locale, density and message timing. */
function PageFormsProvider({ children }: { readonly children: ReactNode }) {
  const { settings } = usePlaygroundSettings();
  return (
    <FormsProvider
      locale={settings.locale}
      density={settings.density}
      showMessages={settings.showMessages}
    >
      {children}
    </FormsProvider>
  );
}

/**
 * The form libraries playground: the forms page's controls and event log
 * around one order form per form library, each bound through its adapter.
 * It loads the grid as well as the forms, since the orders hold a lookup.
 */
export function FormLibrariesPlayground() {
  const demos = demosFromUrl();
  return (
    <PlaygroundSettingsProvider>
      <PageFormsProvider>
        <EventLogProvider>
          <div className="flex min-h-dvh flex-col lg:h-dvh">
            <header className="border-b border-gridkit-line px-6 py-4">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="text-xl font-bold">GridKit Form Libraries</h1>
                <p className="text-sm text-gridkit-fg-muted">
                  The forms inputs bound to form libraries.
                </p>
                <a
                  href="./forms.html"
                  className="ms-auto text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Forms playground
                </a>
                <a
                  href="./lookup.html"
                  className="text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Lookup playground
                </a>
                <a
                  href="./"
                  className="text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Grid playground
                </a>
              </div>
              <div className="mt-4">
                <PageControls />
              </div>
            </header>
            <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
              <main className="flex flex-1 flex-col gap-6 p-6 lg:overflow-y-auto">
                {demos.map(({ id, Demo }) => (
                  <Demo key={id} />
                ))}
              </main>
              <aside className="flex h-96 flex-col border-t border-gridkit-line lg:h-auto lg:w-1/2 lg:border-t-0 xl:w-[46rem] lg:border-s">
                <EventLogPanel />
              </aside>
            </div>
          </div>
        </EventLogProvider>
      </PageFormsProvider>
    </PlaygroundSettingsProvider>
  );
}
