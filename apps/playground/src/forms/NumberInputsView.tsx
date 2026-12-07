import {
  AmountInput,
  Field,
  Form,
  FormLayout,
  MaskedInput,
  maskPresets,
  MessageSummary,
  NumberInput,
  NumberRangeInput,
  PercentInput,
  QuantityInput,
  type UnitOption,
} from "@gridkitjs/forms";
import { useEventReporter } from "./eventLog";
import { usePlaygroundSettings } from "./settings";

const COMPONENT = "Number inputs";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent";

const CURRENCIES = ["EUR", "USD", "GBP", "JPY", "KWD"];

const UNITS: readonly UnitOption[] = [
  { value: "pcs", label: "pcs", maximumFractionDigits: 0 },
  { value: "kg", intlUnit: "kilogram", maximumFractionDigits: 3 },
  { value: "pallet", label: "pallets", maximumFractionDigits: 0 },
];

/** A submit's form data as an object, for the log. */
function formValues(form: HTMLFormElement): Record<string, string[]> {
  const values: Record<string, string[]> = {};
  for (const [name, value] of new FormData(form).entries()) {
    (values[name] ??= []).push(typeof value === "string" ? value : value.name);
  }
  return values;
}

/**
 * Every number and mask input in one `Form` laid out with `FormLayout`, so
 * they can be compared side by side under the page's preset, colour
 * scheme, direction, locale, density, mode, `readOnly` and `disabled`.
 * Each input's events go to the log named with its label, and a submit the
 * form lets through logs its form data.
 */
export function NumberInputsView() {
  const { settings } = usePlaygroundSettings();
  const reporter = useEventReporter(COMPONENT);
  /** The handlers an input reports, each named with its label. */
  const logged = (label: string) => ({
    onFocus: reporter(`onFocus: ${label}`),
    onChange: reporter(`onChange: ${label}`),
    onCommit: reporter(`onCommit: ${label}`),
    onBlur: reporter(`onBlur: ${label}`),
  });

  return (
    <Form
      aria-label="Purchase order line"
      className="max-w-4xl"
      mode={settings.mode}
      necessityIndicator={settings.necessityIndicator}
      readOnly={settings.readOnly}
      disabled={settings.disabled}
      onSubmit={(event) => {
        event.preventDefault();
        reporter("onSubmit")({
          value: formValues(event.currentTarget),
          nativeEvent: event.nativeEvent,
        });
      }}
    >
      <MessageSummary />
      <FormLayout columns={2}>
        <Field label="Item count" required>
          <NumberInput
            name="count"
            valueType="number"
            fractionDigits={0}
            min={1}
            stepper="end"
            defaultValue={10}
            {...logged("Item count")}
          />
        </Field>
        <Field label="Discount">
          <PercentInput
            name="discount"
            fractionDigits={1}
            min={0}
            max={1}
            defaultValue={0.05}
            {...logged("Discount")}
          />
        </Field>
        <Field label="Unit price" required>
          <AmountInput
            name="price"
            currencies={CURRENCIES}
            defaultValue={{ amount: 24.9, currency: "EUR" }}
            min={0}
            {...logged("Unit price")}
          />
        </Field>
        <Field label="Shipping" description="Always in euros">
          <AmountInput
            name="shipping"
            currency="EUR"
            clearable
            {...logged("Shipping")}
          />
        </Field>
        <Field label="Stock" description="Pieces, kilograms or pallets">
          <QuantityInput
            name="stock"
            units={UNITS}
            defaultValue={{ quantity: 120, unit: "pcs" }}
            stepper="end"
            {...logged("Stock")}
          />
        </Field>
        <Field label="Gross weight">
          <QuantityInput
            name="weight"
            unit="kilogram"
            {...logged("Gross weight")}
          />
        </Field>
        <Field label="Price range" description="Either end may stay open">
          <NumberRangeInput
            name="range"
            currency="EUR"
            {...logged("Price range")}
          />
        </Field>
        <Field label="IBAN">
          <MaskedInput
            name="iban"
            mask={maskPresets.iban}
            monospace
            {...logged("IBAN")}
          />
        </Field>
        <Field label="Phone">
          <MaskedInput
            name="phone"
            mask="(000) 000-0000"
            {...logged("Phone")}
          />
        </Field>
      </FormLayout>
      <div className="mt-5 flex gap-3">
        <button type="submit" className={BUTTON_CLASS}>
          Save line
        </button>
        <button type="reset" className={BUTTON_CLASS}>
          Reset
        </button>
      </div>
    </Form>
  );
}
