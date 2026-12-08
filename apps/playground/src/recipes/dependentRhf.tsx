import { useForm, useWatch } from "react-hook-form";
import { Form, Select } from "@gridkitjs/forms";
import {
  Lookup,
  type LookupOption,
  type LookupSource,
} from "@gridkitjs/forms-lookup";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";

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

export function App() {
  const { control, handleSubmit } = useForm<Address>({
    defaultValues: { country: "MK", city: 1 },
  });
  const country = useFormsController({ control, name: "country" });
  const city = useFormsController({ control, name: "city" });
  const chosenCountry = useWatch({ control, name: "country" });

  return (
    <Form
      noValidate
      aria-label="Address"
      onSubmit={(event) => {
        void handleSubmit(() => undefined)(event);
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
