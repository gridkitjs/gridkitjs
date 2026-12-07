import { useMemo, useState } from "react";
import { Form } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupDescription,
  type LookupPicker,
} from "@gridkitjs/forms-lookup";
import { DemoSection } from "../../forms/DemoSection";
import { DemoField, DemoGroup } from "../../forms/demos/DemoField";
import { Toggle } from "../../forms/demos/TextInputDemo";
import { useEventReporter } from "../../forms/eventLog";
import {
  cityColumns,
  cityOption,
  countryOptions,
  createCityLoad,
  createCitySource,
  type City,
  type CityFilters,
  type Country,
} from "../places";
import { useLookupLog } from "./lookupLog";

const COUNTRY_DESCRIPTIONS: readonly LookupDescription<string, Country>[] = [
  { id: "description", label: "Name" },
];
const CITY_DESCRIPTIONS: readonly LookupDescription<number, City>[] = [
  { id: "description", label: "Name" },
];

/**
 * A country lookup and a city lookup filtered by it, both remembering the
 * records chosen: changing the country checks the city again and flags
 * one the country does not have, or clears it with the toggle on. The
 * city server's requests, each with the country it was asked under, go
 * to the log.
 */
export function PlacesLookupDemo() {
  const [country, setCountry] = useState<string | null>("MK");
  const [city, setCity] = useState<number | null>(1);
  const [clearCity, setClearCity] = useState(false);
  const report = useEventReporter("city server");
  const [source, picker] = useMemo(() => {
    const controls = {
      takeFailure: () => false,
      log: (line: string) => {
        report("request")({ text: line });
      },
    };
    const load = createCityLoad({ delay: 300 }, controls);
    const cityPicker: LookupPicker<number, City, CityFilters> = {
      load,
      columns: cityColumns,
      toOption: cityOption,
    };
    return [createCitySource({ delay: 300 }, controls), cityPicker] as const;
  }, [report]);
  const countryLog = useLookupLog<string>("Lookup (country)");
  const cityLog = useLookupLog<number, CityFilters>("Lookup (city)");

  return (
    <DemoSection
      title="Dependent lookups and recent values"
      description="The city lookup takes the country as its filters: its suggestions, its code check and its picker ask only for that country's cities. Change the country and the city is checked again, flagged when the new country does not have it. Both remember what was chosen: open an empty lookup with ↓ to see them."
    >
      <div className="mb-4 flex flex-wrap gap-4">
        <Toggle
          label="Clear the city when the country changes (clearOnFiltersChange)"
          checked={clearCity}
          onChange={setClearCity}
        />
      </div>
      <Form
        aria-label="Address"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex flex-col gap-6"
      >
        <DemoGroup title="Address">
          <DemoField label="Country">
            <Lookup
              {...countryLog}
              options={countryOptions}
              value={country}
              descriptions={COUNTRY_DESCRIPTIONS}
              recentKey="playground-country"
              onChange={(event) => {
                countryLog.onChange(event);
                setCountry(event.value);
              }}
            />
          </DemoField>
          <DemoField
            label="City"
            description="Codes: SKP, BTL, OHD, KUM (MK), BEG, NSD, NIS (RS), SOF, PDV, VAR (BG), SKG, ATH (GR)."
          >
            <Lookup<number, City, CityFilters>
              {...cityLog}
              source={source}
              filters={{ country }}
              clearOnFiltersChange={clearCity}
              picker={picker}
              value={city}
              descriptions={CITY_DESCRIPTIONS}
              recentKey="playground-city"
              onChange={(event) => {
                cityLog.onChange(event);
                setCity(event.value);
              }}
            />
          </DemoField>
        </DemoGroup>
      </Form>
    </DemoSection>
  );
}
