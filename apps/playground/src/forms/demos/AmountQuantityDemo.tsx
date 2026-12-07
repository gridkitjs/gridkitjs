import {
  AmountInput,
  QuantityInput,
  type AmountInputProps,
  type ChoiceOption,
  type FieldMessageInput,
  type OptionSource,
  type QuantityInputProps,
  type UnitOption,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter, type ReportedEvent } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";

type PartEvent = ReportedEvent & { readonly changedPart?: string | null };

/** An event as the log takes it, with the part it is about after its source. */
function withPart(event: PartEvent): ReportedEvent {
  const { changedPart, source, trigger } = event;
  if (changedPart === undefined) {
    return event;
  }
  const part = `part: ${changedPart ?? "none"}`;
  return source !== undefined
    ? { ...event, source: `${source}, ${part}` }
    : { ...event, trigger: `${trigger ?? ""}, ${part}` };
}

/** Every handler of an amount or quantity input, reporting to the log under `component`. */
function usePartHandlers(component: string) {
  const reporter = useEventReporter(component);
  const report = (name: string) => (event: PartEvent) => {
    reporter(name)(withPart(event));
  };
  return {
    onFocus: report("onFocus"),
    onBeforeInput: report("onBeforeInput"),
    onInput: report("onInput"),
    onBeforeChange: report("onBeforeChange"),
    onChange: report("onChange"),
    onValidate: report("onValidate"),
    onBeforeCommit: report("onBeforeCommit"),
    onCommit: report("onCommit"),
    onBlur: report("onBlur"),
    onClear: (event: Omit<ReportedEvent, "value" | "text">) => {
      reporter("onClear")({ ...event, value: null, text: "" });
    },
  };
}

/** An `AmountInput` reporting all of its events to the log under `component`. */
function LoggedAmountInput({
  component,
  ...props
}: AmountInputProps & { readonly component: string }) {
  return <AmountInput {...usePartHandlers(component)} {...props} />;
}

/** A `QuantityInput` reporting all of its events to the log under `component`. */
function LoggedQuantityInput({
  component,
  ...props
}: QuantityInputProps & { readonly component: string }) {
  return <QuantityInput {...usePartHandlers(component)} {...props} />;
}

const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "JPY", "KWD"];

/** The currencies a server lists, each answer after 600 ms. */
const DELAYED_CURRENCIES: OptionSource<ChoiceOption<string>> = (() => {
  const options = [...CURRENCIES, "SEK", "NOK", "DKK", "PLN", "CZK"].map(
    (code) => ({ value: code, label: code }),
  );
  const wait = (signal: unknown) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 600);
      if (signal instanceof AbortSignal) {
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        });
      }
    });
  return {
    search: async ({ signal }) => {
      await wait(signal);
      return options;
    },
    resolve: async (keys, { signal }) => {
      await wait(signal);
      return options.filter((option) => keys.includes(option.value));
    },
  };
})();

const STOCK_UNITS: readonly (string | UnitOption)[] = [
  { value: "pcs", label: "pcs", maximumFractionDigits: 0 },
  { value: "kg", intlUnit: "kilogram", maximumFractionDigits: 3 },
  { value: "l", intlUnit: "liter", maximumFractionDigits: 2 },
  { value: "pallet", label: "pallets", maximumFractionDigits: 0 },
];

const SEVERITIES: readonly {
  readonly label: string;
  readonly message: FieldMessageInput;
}[] = [
  { label: "Error border", message: "Above the credit limit" },
  {
    label: "Warning border",
    message: { text: "Above the usual amount", severity: "warning" },
  },
  {
    label: "Info border",
    message: { text: "Converted at today's rate", severity: "info" },
  },
  {
    label: "Success border",
    message: { text: "Matches the invoice", severity: "success" },
  },
];

const DENSITIES = ["compact", "standard", "comfortable"] as const;

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/**
 * `AmountInput` in every state: a currency chosen from a list or a
 * delayed source, a fixed currency, the decimals of EUR, JPY and KWD,
 * stepping, limits, every severity's border, the modes and each density.
 * Numbers follow the page's locale; every input reports to the log, the
 * part each event is about after its source.
 */
export function AmountInputDemo() {
  return (
    <DemoSection
      title="AmountInput"
      description="An amount of money with its currency, one field under one label. The currency is fixed, its sign beside the number, or chosen in a compact picker inside the box. The decimals follow the currency (two for EUR, none for JPY, three for KWD), and choosing a currency with fewer rounds the amount at once. Tab moves from the amount to the picker; Alt+↓ opens it; the field commits once when focus leaves both."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Currencies">
          <DemoField
            label="Invoice line"
            description="Currencies from a server, 600 ms per answer"
          >
            <LoggedAmountInput
              component="AmountInput: Invoice line"
              currencySource={DELAYED_CURRENCIES}
              defaultValue={{ amount: 1250, currency: "EUR" }}
              clearable
            />
          </DemoField>
          <DemoField label="Unit price" description="A fixed currency, EUR">
            <LoggedAmountInput
              component="AmountInput: Unit price"
              currency="EUR"
              defaultValue={{ amount: 19.9, currency: "EUR" }}
            />
          </DemoField>
          <DemoField
            label="EUR to JPY"
            description="Choose JPY: 1,234.56 becomes 1,235"
          >
            <LoggedAmountInput
              component="AmountInput: EUR to JPY"
              currencies={CURRENCIES}
              defaultValue={{ amount: 1234.56, currency: "EUR" }}
            />
          </DemoField>
          <DemoField label="Kuwaiti dinars" description="Three decimals">
            <LoggedAmountInput
              component="AmountInput: KWD"
              currencies={CURRENCIES}
              defaultValue={{ amount: 12.345, currency: "KWD" }}
            />
          </DemoField>
          <DemoField
            label="New amount"
            description="No currency yet: choose one"
          >
            <LoggedAmountInput
              component="AmountInput: New amount"
              currencies={CURRENCIES}
            />
          </DemoField>
          <DemoField label="Fee" description="Currency names in display mode">
            <LoggedAmountInput
              component="AmountInput: Fee"
              currencies={CURRENCIES}
              currencyDisplay="name"
              defaultCurrency="USD"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Stepping and limits">
          <DemoField label="Stacked buttons" description="0 to 1,000">
            <LoggedAmountInput
              component="AmountInput: Stacked buttons"
              currencies={CURRENCIES}
              defaultCurrency="EUR"
              min={0}
              max={1000}
              stepper="end"
            />
          </DemoField>
          <DemoField label="Split buttons" description="Steps of 5">
            <LoggedAmountInput
              component="AmountInput: Split buttons"
              currency="CHF"
              step={5}
              stepper="split"
            />
          </DemoField>
          <DemoField label="Required amount" required>
            <LoggedAmountInput
              component="AmountInput: Required"
              currencies={CURRENCIES}
              defaultCurrency="EUR"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedAmountInput
                component={`AmountInput: ${label}`}
                currencies={CURRENCIES}
                defaultValue={{ amount: 12500, currency: "EUR" }}
                stepper="end"
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedAmountInput
              component="AmountInput: Shown as text"
              currencies={CURRENCIES}
              defaultValue={{ amount: -1234.5, currency: "EUR" }}
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedAmountInput
              component="AmountInput: Locked"
              currencies={CURRENCIES}
              defaultValue={{ amount: 42, currency: "USD" }}
              stepper="end"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedAmountInput
              component="AmountInput: Switched off"
              currencies={CURRENCIES}
              defaultValue={{ amount: 42, currency: "USD" }}
            />
          </DemoField>
          <DemoField label="Empty, shown as text" mode="display">
            <LoggedAmountInput
              component="AmountInput: Empty"
              currencies={CURRENCIES}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Each density">
          {DENSITIES.map((density) => (
            <DemoField
              key={density}
              label={`${capitalized(density)} box`}
              density={density}
              labelPosition="floating"
            >
              <LoggedAmountInput
                component={`AmountInput: ${density}`}
                currencies={CURRENCIES}
                defaultCurrency="EUR"
                stepper="end"
              />
            </DemoField>
          ))}
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

/**
 * `QuantityInput` in every state: a stock quantity in pieces, kilograms,
 * litres or pallets, each with its own decimals, a fixed unit, Intl's
 * long names, stepping, the modes and each density.
 */
export function QuantityInputDemo() {
  return (
    <DemoSection
      title="QuantityInput"
      description="A quantity with its unit of measure. The unit is fixed or chosen in a picker inside the box, an Intl unit named in the locale or one of the app's own (pallets). Each unit keeps its own decimals: pieces whole, kilograms three; choosing a unit with fewer rounds the quantity at once."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Units">
          <DemoField
            label="Stock"
            description="Pieces, kilograms, litres or pallets"
          >
            <LoggedQuantityInput
              component="QuantityInput: Stock"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 2.345, unit: "kg" }}
            />
          </DemoField>
          <DemoField label="Pallets" description="The app's own unit">
            <LoggedQuantityInput
              component="QuantityInput: Pallets"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 12, unit: "pallet" }}
            />
          </DemoField>
          <DemoField
            label="Parcel weight"
            description="A fixed unit, kilograms"
          >
            <LoggedQuantityInput
              component="QuantityInput: Parcel weight"
              unit="kilogram"
            />
          </DemoField>
          <DemoField label="Distance" description="Intl's long names">
            <LoggedQuantityInput
              component="QuantityInput: Distance"
              units={["kilometer", "mile", "meter"]}
              unitDisplay="long"
              defaultUnit="kilometer"
              fractionDigits={1}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Stepping">
          <DemoField label="Stacked buttons" description="0 to 500">
            <LoggedQuantityInput
              component="QuantityInput: Stacked buttons"
              units={STOCK_UNITS}
              defaultUnit="pcs"
              min={0}
              max={500}
              stepper="end"
            />
          </DemoField>
          <DemoField label="Split buttons" description="A fixed unit">
            <LoggedQuantityInput
              component="QuantityInput: Split buttons"
              unit={{ value: "box", label: "boxes", maximumFractionDigits: 0 }}
              stepper="split"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedQuantityInput
              component="QuantityInput: Shown as text"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 3, unit: "pallet" }}
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedQuantityInput
              component="QuantityInput: Locked"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 40, unit: "pcs" }}
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedQuantityInput
              component="QuantityInput: Switched off"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 1.5, unit: "l" }}
            />
          </DemoField>
          <DemoField label="Short of stock" message="Below the reorder level">
            <LoggedQuantityInput
              component="QuantityInput: Short of stock"
              units={STOCK_UNITS}
              defaultValue={{ quantity: 2, unit: "pcs" }}
              stepper="end"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Each density">
          {DENSITIES.map((density) => (
            <DemoField
              key={density}
              label={`${capitalized(density)} box`}
              density={density}
              labelPosition="floating"
            >
              <LoggedQuantityInput
                component={`QuantityInput: ${density}`}
                units={STOCK_UNITS}
                defaultUnit="kg"
              />
            </DemoField>
          ))}
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
