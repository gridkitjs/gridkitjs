import { useForm, useSelector } from "@tanstack/react-form";
import { Form, Select } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupOption,
  type LookupSource,
} from "@gridkitjs/forms-lookup";
import { useFormsField } from "@gridkitjs/forms-tanstack-form";

interface City {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly country: string;
}

interface CityFilters {
  readonly country: string | null;
}

interface Address {
  readonly country: string | null;
  readonly city: number | null;
}

const countries = [
  { value: "MK", label: "North Macedonia" },
  { value: "RS", label: "Serbia" },
];

const allCities: City[] = [
  { id: 1, code: "SKP", name: "Skopje", country: "MK" },
  { id: 2, code: "BTL", name: "Bitola", country: "MK" },
  { id: 5, code: "BEG", name: "Belgrade", country: "RS" },
  { id: 6, code: "NSD", name: "Novi Sad", country: "RS" },
];

const toOption = (city: City): LookupOption<number, City> => ({
  value: city.id,
  label: city.code,
  description: city.name,
  data: city,
});

const inCountry = ({ country }: CityFilters) =>
  allCities.filter((city) => country === null || city.country === country);

// A stand-in for a server that answers within the country it is given.
const cities: LookupSource<LookupOption<number, City>, CityFilters> = {
  search: ({ text, filters }) =>
    Promise.resolve(
      inCountry(filters)
        .filter((city) =>
          city.code.toLowerCase().startsWith(text.trim().toLowerCase()),
        )
        .map(toOption),
    ),
  resolve: (keys, { filters }) =>
    Promise.resolve(
      inCountry(filters)
        .filter((city) => keys.includes(city.id))
        .map(toOption),
    ),
};

const startingAddress: Address = { country: "MK", city: 1 };

export function App() {
  const form = useForm({ defaultValues: startingAddress });
  const country = useFormsField({ form, name: "country" });
  const city = useFormsField({ form, name: "city" });
  const chosenCountry = useSelector(
    form.store,
    (state) => state.values.country,
  );

  return (
    <Form
      noValidate
      aria-label="Address"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Select label="Country" options={countries} {...country.props} />
      <Lookup
        label="City"
        source={cities}
        filters={{ country: chosenCountry }}
        clearOnFiltersChange
        {...city.props}
      />
      <button type="submit">Save</button>
    </Form>
  );
}
