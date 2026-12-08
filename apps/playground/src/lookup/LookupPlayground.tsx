import type { ReactNode } from "react";
import { FormsProvider } from "@gridkitjs/forms";
import { EventLogPanel } from "../forms/EventLogPanel";
import { EventLogProvider } from "../forms/eventLog";
import { PageControls } from "../forms/PageControls";
import {
  PlaygroundSettingsProvider,
  usePlaygroundSettings,
} from "../forms/settings";
import { CustomerActionsDemo } from "./demos/CustomerActionsDemo";
import { CustomerDropdownDemo } from "./demos/CustomerDropdownDemo";
import { CustomerLookupDemo } from "./demos/CustomerLookupDemo";
import { CustomerPickerDemo } from "./demos/CustomerPickerDemo";
import { PlacesLookupDemo } from "./demos/PlacesLookupDemo";

/** Gives every lookup on the page its locale, density and message timing. */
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
 * The lookup playground: the forms page's controls and event log around
 * the lookup demos, on a page that loads the grid as well as the forms.
 */
export function LookupPlayground() {
  return (
    <PlaygroundSettingsProvider>
      <PageFormsProvider>
        <EventLogProvider>
          <div className="flex min-h-dvh flex-col lg:h-dvh">
            <header className="border-b border-gridkit-line px-6 py-4">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="text-xl font-bold">GridKit Lookup</h1>
                <p className="text-sm text-gridkit-fg-muted">
                  The lookup input in every state.
                </p>
                <a
                  href="./forms.html"
                  className="ms-auto text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Forms playground
                </a>
                <a
                  href="./form-libraries.html"
                  className="text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Form libraries playground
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
                <CustomerLookupDemo />
                <CustomerPickerDemo />
                <CustomerDropdownDemo />
                <PlacesLookupDemo />
                <CustomerActionsDemo />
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
