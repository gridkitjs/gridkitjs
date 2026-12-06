import { useMemo, useState } from "react";
import {
  Autocomplete,
  type AutocompleteProps,
  type ChoiceOption,
  type OptionSource,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { wait } from "./SelectDemo";
import { Toggle } from "./TextInputDemo";

/** An `Autocomplete` reporting all of its events to the log under `component`. */
function LoggedAutocomplete(
  props: AutocompleteProps & { readonly component: string },
) {
  const { component, ...rest } = props;
  const reporter = useEventReporter(component);
  return (
    <Autocomplete
      onFocus={reporter("onFocus")}
      onInput={reporter("onInput")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={reporter("onChange")}
      onValidate={reporter("onValidate")}
      onBeforeCommit={reporter("onBeforeCommit")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      onClear={(event) => {
        reporter("onClear")({ ...event, value: null, text: "" });
      }}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      onQueryChange={(event) => {
        reporter("onQueryChange")({
          value: event.query,
          previousValue: event.previousQuery,
          source: event.source,
          nativeEvent: event.nativeEvent,
        });
      }}
      onHighlightChange={(event) => {
        reporter("onHighlightChange")({
          value: event.option?.value ?? null,
          text: event.option?.label ?? "",
          source: event.by,
        });
      }}
      onLoadError={(event) => {
        reporter("onLoadError")({
          value: event.query.text,
          text: String(event.error),
        });
      }}
      {...rest}
    />
  );
}

const CITY_ROWS: readonly (readonly [string, string])[] = [
  ["Amsterdam", "Netherlands"],
  ["Athens", "Greece"],
  ["Auckland", "New Zealand"],
  ["Barcelona", "Spain"],
  ["Berlin", "Germany"],
  ["Bern", "Switzerland"],
  ["Bratislava", "Slovakia"],
  ["Brussels", "Belgium"],
  ["Budapest", "Hungary"],
  ["Buenos Aires", "Argentina"],
  ["Cairo", "Egypt"],
  ["Copenhagen", "Denmark"],
  ["Dublin", "Ireland"],
  ["Helsinki", "Finland"],
  ["Istanbul", "Türkiye"],
  ["Lisbon", "Portugal"],
  ["Ljubljana", "Slovenia"],
  ["London", "United Kingdom"],
  ["Lyon", "France"],
  ["Madrid", "Spain"],
  ["Marseille", "France"],
  ["Melbourne", "Australia"],
  ["Milan", "Italy"],
  ["Montreal", "Canada"],
  ["Munich", "Germany"],
  ["Nairobi", "Kenya"],
  ["Oslo", "Norway"],
  ["Paris", "France"],
  ["Porto", "Portugal"],
  ["Prague", "Czechia"],
  ["Riga", "Latvia"],
  ["Rome", "Italy"],
  ["São Paulo", "Brazil"],
  ["Seoul", "South Korea"],
  ["Skopje", "North Macedonia"],
  ["Sofia", "Bulgaria"],
  ["Stockholm", "Sweden"],
  ["Sydney", "Australia"],
  ["Tokyo", "Japan"],
  ["Toronto", "Canada"],
  ["Vienna", "Austria"],
  ["Warsaw", "Poland"],
  ["Zagreb", "Croatia"],
  ["Zürich", "Switzerland"],
];

const CITIES: readonly ChoiceOption<string>[] = CITY_ROWS.map(
  ([city, country]) => ({ value: city, label: city, description: country }),
);

/** The cities by country, with the ones a carrier does not serve disabled. */
const SERVED_CITIES: readonly ChoiceOption<string>[] = CITY_ROWS.map(
  ([city, country]) => ({
    value: city,
    label: city,
    group: country,
    disabled: city === "Lyon" || city === "Porto",
  }),
).sort((a, b) => a.group.localeCompare(b.group));

const DEPARTMENTS: readonly ChoiceOption<string>[] = [
  "Accounting",
  "Customer service",
  "Engineering",
  "Facilities",
  "Finance",
  "Human resources",
  "Legal",
  "Logistics",
  "Marketing",
  "Purchasing",
  "Sales",
].map((name) => ({ value: name, label: name }));

/**
 * A fake city server: each search answers the cities whose name starts
 * with the text after `delay`, or fails; the input aborts one a newer
 * search replaces.
 */
function citySource(
  delay: number,
  fail: boolean,
): OptionSource<ChoiceOption<string>> {
  return {
    minQueryLength: 1,
    search: async ({ text, signal }) => {
      await wait(delay, signal);
      if (fail) {
        throw new Error("The cities could not be loaded");
      }
      const folded = text.trim().toLocaleLowerCase();
      return CITIES.filter((city) =>
        city.label.toLocaleLowerCase().startsWith(folded),
      );
    },
  };
}

/**
 * `Autocomplete` in every state: cities from a slow or failing fake
 * server, inline completion on and off, groups with disabled options,
 * free text that names no suggestion, and the field states. The page
 * controls apply as everywhere.
 */
export function AutocompleteDemo() {
  const [inlineComplete, setInlineComplete] = useState(true);
  const [clearable, setClearable] = useState(true);
  const [slow, setSlow] = useState(true);
  const [fail, setFail] = useState(false);
  const cities = useMemo(
    () => citySource(slow ? 1200 : 250, fail),
    [slow, fail],
  );

  return (
    <DemoSection
      title="Autocomplete"
      description="Free text with suggestions. Typing opens the list, ↓ or Alt+↓ opens it on its own; ↑ and ↓ move through it, Enter or a press takes a suggestion, Escape closes it and a second Escape restores the text. Any text is a value."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Inline completion"
              checked={inlineComplete}
              onChange={setInlineComplete}
            />
            <Toggle
              label="Clearable"
              checked={clearable}
              onChange={setClearable}
            />
            <Toggle label="Slow (1.2 s)" checked={slow} onChange={setSlow} />
            <Toggle label="Fail" checked={fail} onChange={setFail} />
          </div>
          <DemoField label="City" className="max-w-sm">
            <LoggedAutocomplete
              component="Autocomplete"
              name="city"
              source={cities}
              inlineComplete={inlineComplete}
              clearable={clearable}
              placeholder="Start typing a city"
            />
          </DemoField>
        </div>
        <DemoGroup title="Suggestions">
          <DemoField label="Destination">
            <LoggedAutocomplete
              component="Autocomplete: Destination"
              options={CITIES}
              inlineComplete
              placeholder="Completes as you type"
            />
          </DemoField>
          <DemoField label="Origin">
            <LoggedAutocomplete
              component="Autocomplete: Origin"
              options={CITIES}
              placeholder="Suggests, never completes"
            />
          </DemoField>
          <DemoField label="Delivery city">
            <LoggedAutocomplete
              component="Autocomplete: Delivery city"
              options={SERVED_CITIES}
              disabledOptions="focus"
              placeholder="Lyon and Porto are not served"
            />
          </DemoField>
          <DemoField
            label="Department"
            description="A name not on the list is kept"
          >
            <LoggedAutocomplete
              component="Autocomplete: Department"
              options={DEPARTMENTS}
              match="startsWith"
              inlineComplete
              clearable
              defaultValue="Research"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="States">
          <DemoField label="Billing city" required>
            <LoggedAutocomplete
              component="Autocomplete: Billing city"
              options={CITIES}
              placeholder="Required"
            />
          </DemoField>
          <DemoField
            label="Pickup city"
            message={{ text: "No depot in this city", severity: "warning" }}
          >
            <LoggedAutocomplete
              component="Autocomplete: Pickup city"
              options={CITIES}
              defaultValue="Nairobi"
            />
          </DemoField>
          <DemoField label="Home city" mode="display">
            <LoggedAutocomplete
              component="Autocomplete: Home city"
              options={CITIES}
              defaultValue="Skopje"
            />
          </DemoField>
          <DemoField label="Office" readOnly>
            <LoggedAutocomplete
              component="Autocomplete: Office"
              options={CITIES}
              defaultValue="Vienna"
            />
          </DemoField>
          <DemoField label="Former office" disabled>
            <LoggedAutocomplete
              component="Autocomplete: Former office"
              options={CITIES}
              defaultValue="Oslo"
            />
          </DemoField>
          <DemoField label="Stopover" labelPosition="floating">
            <LoggedAutocomplete
              component="Autocomplete: Stopover"
              options={CITIES}
              inlineComplete
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
