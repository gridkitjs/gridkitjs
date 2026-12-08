import type { ReactNode } from "react";
import { FormsProvider } from "@gridkitjs/forms";
import {
  DateInputDemo,
  DateTimeInputDemo,
  TimeInputDemo,
} from "./demos/DateInputDemo";
import { AmountInputDemo, QuantityInputDemo } from "./demos/AmountQuantityDemo";
import { AutocompleteDemo } from "./demos/AutocompleteDemo";
import { CalendarDemo, RangeCalendarDemo } from "./demos/CalendarDemo";
import {
  DateRangeInputDemo,
  DateTimeRangeInputDemo,
} from "./demos/DateRangeInputDemo";
import { ChoiceGroupDemo } from "./demos/ChoiceGroupDemo";
import { DurationInputDemo, PeriodInputDemo } from "./demos/PeriodDurationDemo";
import { FieldDemo } from "./demos/FieldDemo";
import { FileInputDemo } from "./demos/FileInputDemo";
import { FormStructureDemo } from "./demos/FormStructureDemo";
import { ListBoxDemo } from "./demos/ListBoxDemo";
import { MaskedInputDemo } from "./demos/MaskedInputDemo";
import { NumberInputDemo, PercentInputDemo } from "./demos/NumberInputDemo";
import { NumberRangeInputDemo } from "./demos/NumberRangeInputDemo";
import { SearchInputDemo } from "./demos/SearchInputDemo";
import { SelectDemo } from "./demos/SelectDemo";
import { TagInputDemo } from "./demos/TagInputDemo";
import { TextInputDemo } from "./demos/TextInputDemo";
import { TimeRangeInputDemo } from "./demos/TimeRangeInputDemo";
import { CheckboxDemo, SwitchDemo } from "./demos/ToggleDemo";
import { ToggleGroupDemo } from "./demos/ToggleGroupDemo";
import { TransferListDemo } from "./demos/TransferListDemo";
import { TreeSelectDemo } from "./demos/TreeSelectDemo";
import { ChoiceInputsView } from "./ChoiceInputsView";
import { DatesView } from "./DatesView";
import { EventLogPanel } from "./EventLogPanel";
import { NumberInputsView } from "./NumberInputsView";
import { EventLogProvider } from "./eventLog";
import { PageControls } from "./PageControls";
import { PlaygroundSettingsProvider, usePlaygroundSettings } from "./settings";

/** Gives every forms component on the page its locale, density and message timing. */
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
 * The forms playground: every forms component in its own section, drawn
 * from the page controls and reporting to the event log beside them.
 */
export function FormsPlayground() {
  return (
    <PlaygroundSettingsProvider>
      <PageFormsProvider>
        <EventLogProvider>
          <div className="flex min-h-dvh flex-col lg:h-dvh">
            <header className="border-b border-gridkit-line px-6 py-4">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="text-xl font-bold">GridKit Forms</h1>
                <p className="text-sm text-gridkit-fg-muted">
                  Every forms component in every state, without the grid.
                </p>
                <a
                  href="./lookup.html"
                  className="ms-auto text-sm text-gridkit-accent underline underline-offset-2"
                >
                  Lookup playground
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
                <PageContent />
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

/** What the page's view shows: a section per component, or every choice, number or date input in one form. */
function PageContent() {
  const { settings } = usePlaygroundSettings();
  if (settings.view === "choices") {
    return <ChoiceInputsView />;
  }
  if (settings.view === "numbers") {
    return <NumberInputsView />;
  }
  if (settings.view === "dates") {
    return <DatesView />;
  }
  return (
    <>
      <TextInputDemo />
      <SearchInputDemo />
      <NumberInputDemo />
      <PercentInputDemo />
      <NumberRangeInputDemo />
      <AmountInputDemo />
      <QuantityInputDemo />
      <MaskedInputDemo />
      <DateInputDemo />
      <TimeInputDemo />
      <DateTimeInputDemo />
      <CalendarDemo />
      <RangeCalendarDemo />
      <DateRangeInputDemo />
      <DateTimeRangeInputDemo />
      <TimeRangeInputDemo />
      <PeriodInputDemo />
      <DurationInputDemo />
      <SelectDemo />
      <AutocompleteDemo />
      <TagInputDemo />
      <TreeSelectDemo />
      <ChoiceGroupDemo />
      <ListBoxDemo />
      <TransferListDemo />
      <ToggleGroupDemo />
      <FileInputDemo />
      <CheckboxDemo />
      <SwitchDemo />
      <FieldDemo />
      <FormStructureDemo />
    </>
  );
}
