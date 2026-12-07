import { useState } from "react";
import { Field, Form } from "@gridkitjs/forms";
import { Lookup, type LookupPicker } from "@gridkitjs/forms-lookup";
import {
  cities,
  cityColumns,
  cityOption,
  countryOptions,
  createCityLoad,
  createCitySource,
  type City,
  type CityFilters,
} from "../../../src/lookup/places";
import { EventList, useEventRecorder } from "./EventLog";
import { keepFocus, SourceControls, useRequestLog } from "./SelectHarness";

export interface LookupFiltersHarnessProps {
  /** New filters clear the city rather than flag it. */
  readonly clearOnFiltersChange?: boolean;
  /** Milliseconds each city request takes. Default 0. */
  readonly delay?: number;
}

/**
 * A "Country" lookup over four countries and a "City" lookup filtered by
 * it (`filters={{ country }}`), both controlled, in a `Form` with a
 * Submit button. The city's source and its picker's `load` log every
 * request with the country it was asked under in "Requests". "Load
 * Belgrade" sets the country to RS and the city to Belgrade in one
 * render, as a form loading a record does. The city's events are logged
 * in "Events"; a submit the browser allows writes the form's `FormData`
 * to "submitted".
 */
export default function LookupFiltersHarness({
  clearOnFiltersChange,
  delay = 0,
}: LookupFiltersHarnessProps) {
  const { events, record } = useEventRecorder();
  const { requests, controls, failNext } = useRequestLog();
  const [country, setCountry] = useState<string | null>("MK");
  const [city, setCity] = useState<number | null>(1);
  const [submitted, setSubmitted] = useState("");
  const [source] = useState(() => createCitySource({ delay }, controls));
  const [picker] = useState<LookupPicker<number, City, CityFilters>>(() => ({
    load: createCityLoad({ delay }, controls),
    columns: cityColumns,
    toOption: cityOption,
  }));
  const skopje = cities.filter((known) => known.id === 1).map(cityOption);
  return (
    <div>
      <p data-testid="submitted">{submitted}</p>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          setCountry("RS");
          setCity(5);
        }}
      >
        Load Belgrade
      </button>
      <SourceControls
        requests={requests}
        failNext={failNext}
        onReload={() => undefined}
      />
      <Form
        aria-label="Address"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <Field label="Country">
          <Lookup
            name="country"
            options={countryOptions}
            value={country}
            onChange={(event) => {
              setCountry(event.value);
            }}
          />
        </Field>
        <Field label="City">
          <Lookup<number, City, CityFilters>
            name="city"
            source={source}
            valueOptions={skopje}
            filters={{ country }}
            clearOnFiltersChange={clearOnFiltersChange}
            picker={picker}
            value={city}
            onChange={(event) => {
              record("onChange")(event);
              setCity(event.value);
            }}
            onValidate={record("onValidate")}
            onCommit={record("onCommit")}
          />
        </Field>
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
      </Form>
      <EventList events={events} />
    </div>
  );
}
