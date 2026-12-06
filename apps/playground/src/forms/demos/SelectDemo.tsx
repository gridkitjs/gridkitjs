import { useEffect, useMemo, useState } from "react";
import {
  Select,
  type ChoiceOption,
  type FieldMessageInput,
  type OptionColumn,
  type SelectProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `Select` reporting all of its events to the log under `component`. */
function LoggedSelect<T>({
  component,
  onChange,
  onQueryChange,
  ...props
}: SelectProps<string, T> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <Select<string, T>
      onFocus={reporter("onFocus")}
      onInput={reporter("onInput")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={(event) => {
        reporter("onChange")(event);
        onChange?.(event);
      }}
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
        onQueryChange?.(event);
      }}
      onHighlightChange={(event) => {
        reporter("onHighlightChange")({
          value: event.option?.value ?? null,
          text: event.option?.label ?? "",
          source: event.by,
        });
      }}
      {...props}
    />
  );
}

const COUNTRY_ROWS: readonly (readonly [string, string, string])[] = [
  ["ar", "Argentina", "Americas"],
  ["au", "Australia", "Oceania"],
  ["at", "Austria", "Europe"],
  ["be", "Belgium", "Europe"],
  ["br", "Brazil", "Americas"],
  ["ca", "Canada", "Americas"],
  ["cl", "Chile", "Americas"],
  ["cn", "China", "Asia"],
  ["hr", "Croatia", "Europe"],
  ["cz", "Czechia", "Europe"],
  ["dk", "Denmark", "Europe"],
  ["eg", "Egypt", "Africa"],
  ["fi", "Finland", "Europe"],
  ["fr", "France", "Europe"],
  ["de", "Germany", "Europe"],
  ["gr", "Greece", "Europe"],
  ["in", "India", "Asia"],
  ["id", "Indonesia", "Asia"],
  ["ie", "Ireland", "Europe"],
  ["it", "Italy", "Europe"],
  ["jp", "Japan", "Asia"],
  ["ke", "Kenya", "Africa"],
  ["mx", "Mexico", "Americas"],
  ["ma", "Morocco", "Africa"],
  ["nl", "Netherlands", "Europe"],
  ["nz", "New Zealand", "Oceania"],
  ["mk", "North Macedonia", "Europe"],
  ["no", "Norway", "Europe"],
  ["pl", "Poland", "Europe"],
  ["pt", "Portugal", "Europe"],
  ["kr", "South Korea", "Asia"],
  ["za", "South Africa", "Africa"],
  ["es", "Spain", "Europe"],
  ["se", "Sweden", "Europe"],
  ["ch", "Switzerland", "Europe"],
  ["tr", "Türkiye", "Asia"],
  ["gb", "United Kingdom", "Europe"],
  ["us", "United States", "Americas"],
];

const COUNTRIES: readonly ChoiceOption<string>[] = COUNTRY_ROWS.map(
  ([value, label, continent]) => ({
    value,
    label,
    description: continent,
    keywords: [value],
  }),
);

const GROUPED_COUNTRIES: readonly ChoiceOption<string>[] = [
  ...new Set(COUNTRY_ROWS.map(([, , continent]) => continent)),
]
  .sort()
  .flatMap((continent) =>
    COUNTRY_ROWS.filter((row) => row[2] === continent).map(
      ([value, label]) => ({ value, label, group: continent }),
    ),
  );

/** Shipping methods, two of them out of service. */
const SHIPPING: readonly ChoiceOption<string>[] = [
  { value: "standard", label: "Standard", description: "3 to 5 working days" },
  { value: "express", label: "Express", description: "Next working day" },
  {
    value: "same-day",
    label: "Same day",
    description: "Order before noon",
    disabled: true,
  },
  { value: "pickup", label: "Pick up in store" },
  { value: "freight", label: "Freight", disabled: true },
];

const ACCOUNT_COLUMNS: readonly OptionColumn[] = [
  { id: "code", header: "Code", width: "5rem" },
  { id: "label", header: "Account" },
  { id: "type", header: "Type", width: "7rem" },
  { id: "balance", header: "Balance", width: "7rem", align: "end" },
];

const ACCOUNTS: readonly ChoiceOption<string>[] = [
  ["1000", "Cash at bank", "Asset", "48,210.00"],
  ["1100", "Accounts receivable", "Asset", "12,940.50"],
  ["1200", "Inventory", "Asset", "31,005.75"],
  ["2000", "Accounts payable", "Liability", "9,870.20"],
  ["2100", "VAT payable", "Liability", "3,412.00"],
  ["3000", "Share capital", "Equity", "50,000.00"],
  ["4000", "Sales", "Income", "182,300.00"],
  ["5000", "Cost of goods sold", "Expense", "97,640.10"],
  ["6100", "Rent", "Expense", "18,000.00"],
  ["6200", "Salaries", "Expense", "64,250.00"],
].map(([code = "", label = "", type = "", balance = ""]) => ({
  value: code,
  label,
  group: type,
  columns: { code, type, balance },
  keywords: [code],
}));

interface Person {
  readonly email: string;
  readonly team: string;
}

const PEOPLE: readonly ChoiceOption<string, Person>[] = [
  ["ada", "Ada Lovelace", "ada@example.com", "Research"],
  ["grace", "Grace Hopper", "grace@example.com", "Compilers"],
  ["alan", "Alan Turing", "alan@example.com", "Research"],
  ["edsger", "Edsger Dijkstra", "edsger@example.com", "Algorithms"],
  ["barbara", "Barbara Liskov", "barbara@example.com", "Languages"],
].map(([value = "", label = "", email = "", team = ""]) => ({
  value,
  label,
  data: { email, team },
  keywords: [email],
}));

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("");
}

/** 100 000 generated part numbers, built once the section asks for them. */
function partNumbers(): ChoiceOption<string>[] {
  const families = ["Bolt", "Nut", "Washer", "Bracket", "Hinge", "Spring"];
  return Array.from({ length: 100_000 }, (_, index) => {
    const code = `P-${String(index + 1).padStart(6, "0")}`;
    const family = families[index % families.length] ?? "Part";
    return {
      value: code,
      label: `${code} ${family} ${String((index % 40) + 4)} mm`,
    };
  });
}

/** 2 000 customers the fake server searches. */
const CUSTOMERS: readonly ChoiceOption<string>[] = Array.from(
  { length: 2000 },
  (_, index) => {
    const names = ["Acme", "Globex", "Initech", "Umbrella", "Stark", "Wayne"];
    const kinds = ["Ltd", "GmbH", "Inc", "BV", "SA"];
    const name = names[index % names.length] ?? "Customer";
    const kind = kinds[index % kinds.length] ?? "";
    return {
      value: `c${String(index + 1)}`,
      label: `${name} ${String(Math.floor(index / names.length) + 1)} ${kind}`,
      description: `Customer ${String(10_000 + index)}`,
    };
  },
);

/** What the fake server last answered, and the request it answered. */
type CustomerAnswer =
  | {
      readonly request: string;
      readonly kind: "loaded";
      readonly options: readonly ChoiceOption<string>[];
    }
  | { readonly request: string; readonly kind: "failed" };

/**
 * A searchable `Select` whose options come from a fake server: each search
 * is answered after `delay`, or fails, and a newer search replaces an
 * older one still waiting. The chosen customer stays among the options, so
 * its label shows whatever the last search found.
 */
function CustomerSelect({
  delay,
  fail,
}: {
  readonly delay: number;
  readonly fail: boolean;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<ChoiceOption<string> | null>(null);
  const [answer, setAnswer] = useState<CustomerAnswer | null>(null);
  const request = `${query}|${String(delay)}|${String(fail)}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (fail) {
        setAnswer({ request, kind: "failed" });
        return;
      }
      const folded = query.trim().toLowerCase();
      setAnswer({
        request,
        kind: "loaded",
        options: CUSTOMERS.filter((customer) =>
          customer.label.toLowerCase().includes(folded),
        ).slice(0, 200),
      });
    }, delay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [request, query, delay, fail]);

  const loading = answer?.request !== request;
  const found = answer?.kind === "loaded" ? answer.options : [];
  const options =
    chosen === null || found.some((customer) => customer.value === chosen.value)
      ? found
      : [chosen, ...found];
  const message: FieldMessageInput | undefined =
    answer?.kind === "failed"
      ? { text: "The customers could not be loaded", severity: "error" }
      : undefined;

  return (
    <DemoField label="Customer" message={message} className="max-w-sm">
      <LoggedSelect
        component="Select: Customer"
        searchable
        clearable
        placeholder="Search customers"
        loading={loading}
        options={options}
        onChange={(event) => {
          setChosen(event.option);
        }}
        onQueryChange={(event) => {
          setQuery(event.query);
        }}
      />
    </DemoField>
  );
}

/**
 * `Select` in every state: select-only and searchable countries, groups,
 * descriptions with disabled options, accounts in columns, people drawn by
 * `renderOption`, 100 000 part numbers, and customers from a slow or
 * failing fake server. The page controls apply as everywhere.
 */
export function SelectDemo() {
  const [searchable, setSearchable] = useState(false);
  const [clearable, setClearable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showParts, setShowParts] = useState(false);
  const [slow, setSlow] = useState(true);
  const [fail, setFail] = useState(false);
  const parts = useMemo(() => (showParts ? partNumbers() : []), [showParts]);

  return (
    <DemoSection
      title="Select"
      description="A choice from a list. Select-only opens on a press, ↓, Alt+↓, F4, Enter, Space or a letter; searchable filters as you type. Enter or Tab chooses, Escape closes, Delete clears."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Searchable"
              checked={searchable}
              onChange={setSearchable}
            />
            <Toggle
              label="Clearable"
              checked={clearable}
              onChange={setClearable}
            />
            <Toggle label="Loading" checked={loading} onChange={setLoading} />
          </div>
          <DemoField label="Country" className="max-w-sm">
            <LoggedSelect
              component="Select"
              name="country"
              options={COUNTRIES}
              searchable={searchable}
              clearable={clearable}
              loading={loading}
              placeholder="Choose a country"
              defaultValue="mk"
            />
          </DemoField>
        </div>
        <DemoGroup title="Options">
          <DemoField label="Country by continent">
            <LoggedSelect
              component="Select: Country by continent"
              options={GROUPED_COUNTRIES}
              searchable
              placeholder="Search countries"
            />
          </DemoField>
          <DemoField label="Shipping">
            <LoggedSelect
              component="Select: Shipping"
              options={SHIPPING}
              defaultValue="standard"
            />
          </DemoField>
          <DemoField label="Ledger account">
            <LoggedSelect
              component="Select: Ledger account"
              options={ACCOUNTS}
              columns={ACCOUNT_COLUMNS}
              matchFields={["label", "keywords", "type"]}
              searchable
              clearable
              placeholder="Code or name"
            />
          </DemoField>
          <DemoField label="Reviewer">
            <LoggedSelect<Person>
              component="Select: Reviewer"
              options={PEOPLE}
              defaultValue="grace"
              renderValue={([person]) =>
                person === undefined
                  ? null
                  : `${person.label} (${person.data?.team ?? ""})`
              }
              renderOption={(person) => (
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-6 flex-none items-center justify-center rounded-full bg-gridkit-selected-strong text-xs font-semibold"
                  >
                    {initials(person.label)}
                  </span>
                  <span className="flex flex-col">
                    <span>{person.label}</span>
                    <span className="text-xs text-gridkit-fg-muted">
                      {person.data?.email}
                    </span>
                  </span>
                </span>
              )}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Large and remote lists">
          <div className="flex flex-col gap-2">
            <Toggle
              label="Build 100 000 part numbers"
              checked={showParts}
              onChange={setShowParts}
            />
            <DemoField label="Part">
              <LoggedSelect
                component="Select: Part"
                options={parts}
                searchable
                clearable
                placeholder={
                  showParts ? "Search parts" : "Build the list first"
                }
              />
            </DemoField>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex gap-4">
              <Toggle label="Slow (1.5 s)" checked={slow} onChange={setSlow} />
              <Toggle label="Fail" checked={fail} onChange={setFail} />
            </div>
            <CustomerSelect delay={slow ? 1500 : 300} fail={fail} />
          </div>
        </DemoGroup>
        <DemoGroup title="States">
          <DemoField label="Region" required>
            <LoggedSelect
              component="Select: Region"
              options={GROUPED_COUNTRIES}
              placeholder="Required"
            />
          </DemoField>
          <DemoField
            label="Warehouse"
            message={{ text: "This warehouse is closing", severity: "warning" }}
          >
            <LoggedSelect
              component="Select: Warehouse"
              options={COUNTRIES}
              defaultValue="nl"
            />
          </DemoField>
          <DemoField label="Origin" mode="display">
            <LoggedSelect
              component="Select: Origin"
              options={COUNTRIES}
              defaultValue="jp"
            />
          </DemoField>
          <DemoField label="Destination" readOnly>
            <LoggedSelect
              component="Select: Destination"
              options={COUNTRIES}
              defaultValue="br"
              searchable
            />
          </DemoField>
          <DemoField label="Carrier country" disabled>
            <LoggedSelect
              component="Select: Carrier country"
              options={COUNTRIES}
              defaultValue="de"
            />
          </DemoField>
          <DemoField label="Customs office" labelPosition="floating">
            <LoggedSelect
              component="Select: Customs office"
              options={COUNTRIES}
              searchable
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
