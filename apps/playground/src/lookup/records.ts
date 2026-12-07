import { resolveGridView, type ColumnDefinition } from "@gridkitjs/core";
import type {
  LookupOption,
  LookupSource,
  PickerPage,
  PickerQuery,
} from "@gridkitjs/forms-lookup";

/** A customer record, as an app's server would send it. */
export interface Customer {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly city: string;
  readonly vat: string;
}

const FIRST = [
  "Acme",
  "Balkan",
  "Cedar",
  "Delta",
  "Elm",
  "Falcon",
  "Granite",
  "Harbor",
  "Iris",
  "Juniper",
  "Kestrel",
  "Lumen",
  "Maple",
  "Nova",
  "Ohrid",
  "Pine",
  "Quarry",
  "River",
  "Summit",
  "Tidal",
];
const SECOND = [
  "Trading",
  "Foods",
  "Logistics",
  "Textiles",
  "Systems",
  "Builders",
  "Pharma",
  "Motors",
  "Printing",
  "Farms",
];
const SUFFIX = ["Ltd", "LLC", "DOO", "GmbH", "SA"];
const CITIES = [
  "Skopje",
  "Bitola",
  "Ohrid",
  "Belgrade",
  "Sofia",
  "Thessaloniki",
  "Tirana",
  "Zagreb",
];

function customerAt(index: number): Customer {
  const id = index + 1;
  return {
    id,
    code: `C-${String(id).padStart(4, "0")}`,
    name: `${FIRST[index % FIRST.length] ?? "Acme"} ${SECOND[Math.floor(index / FIRST.length) % SECOND.length] ?? "Trading"} ${SUFFIX[index % SUFFIX.length] ?? "Ltd"}`,
    city: CITIES[(index * 7) % CITIES.length] ?? "Skopje",
    vat: `MK40${String(30_000_000 + id * 7919).slice(0, 9)}`,
  };
}

/**
 * 500 customers, `C-0001` to `C-0500`, then two whose codes differ only
 * in case (`X-100`, `x-100`), which a lookup that folds case finds
 * several of.
 */
export const customers: readonly Customer[] = [
  ...Array.from({ length: 500 }, (_unused, index) => customerAt(index)),
  {
    id: 501,
    code: "X-100",
    name: "Xenon Imports Ltd",
    city: "Skopje",
    vat: "",
  },
  { id: 502, code: "x-100", name: "Xylo Exports DOO", city: "Bitola", vat: "" },
];

/** A customer as a lookup's option: its id the key, its code the label. */
export function customerOption(
  customer: Customer,
): LookupOption<number, Customer> {
  return {
    value: customer.id,
    label: customer.code,
    description: customer.name,
    columns: { city: customer.city, vat: customer.vat },
    data: customer,
  };
}

/** How a record source answers; plain data, so a test can pass it as a prop. */
export interface RecordSourceConfig {
  /** Milliseconds each answer takes. Default 150. */
  readonly delay?: number;
  /** Gives the source a `matchCode`, which compares codes exactly but for case. Default true. */
  readonly matchCode?: boolean;
  readonly pageSize?: number;
  readonly debounce?: number;
}

/** What a harness changes on a record source while it runs. */
export interface RecordSourceControls {
  /** Whether this request fails: once after "Fail next request". */
  readonly takeFailure: () => boolean;
  readonly log: (line: string) => void;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/**
 * `result()` after `delay` milliseconds, logged as `answer <label>`;
 * `abort <label>` when `signal` aborts first, and `fail <label>` (with a
 * rejection) when the harness armed a failure.
 */
export async function answerAfter<T>(
  delay: number,
  controls: RecordSourceControls,
  label: string,
  signal: AbortSignal,
  result: () => T,
): Promise<T> {
  try {
    await wait(delay, signal);
  } catch (error) {
    controls.log(`abort ${label}`);
    throw error;
  }
  if (controls.takeFailure()) {
    controls.log(`fail ${label}`);
    throw new Error("The server did not answer");
  }
  controls.log(`answer ${label}`);
  return result();
}

/** The customers whose code starts with `text`, or whose name holds it. */
function matching(text: string): readonly Customer[] {
  const wanted = text.trim().toLowerCase();
  return wanted === ""
    ? customers
    : customers.filter(
        (customer) =>
          customer.code.toLowerCase().startsWith(wanted) ||
          customer.name.toLowerCase().includes(wanted),
      );
}

/**
 * A server over `customers` that answers after a delay and writes each
 * request to `controls.log`: `search "c-00" 0` then `answer "c-00" 0`,
 * `matchCode "C-0042"` then `answer "C-0042"`, `resolve 42`, or
 * `abort "…"` when the lookup drops it.
 */
export function createRecordSource(
  config: RecordSourceConfig,
  controls: RecordSourceControls,
): LookupSource<LookupOption<number, Customer>> {
  const answer = <T>(label: string, signal: AbortSignal, result: () => T) =>
    answerAfter(config.delay ?? 150, controls, label, signal, result);
  return {
    debounce: config.debounce ?? 100,
    pageSize: config.pageSize,
    search: async ({ text, cursor, pageSize, signal }) => {
      const start = typeof cursor === "number" ? cursor : 0;
      controls.log(`search "${text}" ${String(start)}`);
      return answer(`"${text}" ${String(start)}`, signal, () => {
        const found = matching(text);
        const end = start + pageSize;
        return {
          options: found.slice(start, end).map(customerOption),
          next: end < found.length ? end : null,
          total: found.length,
        };
      });
    },
    resolve: async (keys, { signal }) => {
      const label = keys.map(String).join(",");
      controls.log(`resolve ${label}`);
      return answer(label, signal, () =>
        customers
          .filter((customer) => keys.includes(customer.id))
          .map(customerOption),
      );
    },
    matchCode:
      config.matchCode === false
        ? undefined
        : async (code, { signal }) => {
            controls.log(`matchCode "${code}"`);
            return answer(`"${code}"`, signal, () =>
              customers
                .filter(
                  (customer) =>
                    customer.code.toLowerCase() === code.toLowerCase(),
                )
                .map(customerOption),
            );
          },
  };
}

/** A picker grid's columns for customers. */
export const customerColumns: readonly ColumnDefinition<Customer>[] = [
  { field: "code", header: "Code", width: 110 },
  { field: "name", header: "Name", width: 240 },
  { field: "city", header: "City", width: 140 },
  { field: "vat", header: "VAT", width: 150 },
];

/** Whether `customer` matches one search field: `text` as a suggestion search does, any other field by its own text. */
function matchesField(customer: Customer, id: string, text: string): boolean {
  const wanted = text.trim().toLowerCase();
  if (wanted === "") {
    return true;
  }
  if (id === "text") {
    return matching(wanted).includes(customer);
  }
  const value = id in customer ? customer[id as keyof Customer] : "";
  return String(value).toLowerCase().includes(wanted);
}

/** A query as a log line: its search, then its sort and page index. */
function queryLabel(query: PickerQuery<Customer>): string {
  const sort = query.sort
    .map((entry) => `${entry.columnId}:${entry.direction}`)
    .join(",");
  return `${JSON.stringify(query.search)} ${sort === "" ? "unsorted" : sort} ${String(query.page.pageIndex)}`;
}

/**
 * A picker's `load` over `customers`, answering after `delay` (default
 * 150) milliseconds and writing each query to `controls.log`:
 * `load {"text":"acm"} code:desc 0` then `answer …`, `abort …` when the
 * picker drops it, or `fail …`. It searches, then sorts, filters and
 * pages with `resolveGridView`, as a grid in client mode would.
 */
export function createCustomerLoad(
  config: { readonly delay?: number },
  controls: RecordSourceControls,
): (query: PickerQuery<Customer>) => Promise<PickerPage<Customer>> {
  return async (query) => {
    const label = queryLabel(query);
    controls.log(`load ${label}`);
    return answerAfter(
      config.delay ?? 150,
      controls,
      label,
      query.signal,
      () => {
        const found = customers.filter((customer) =>
          Object.entries(query.search).every(([id, text]) =>
            matchesField(customer, id, text),
          ),
        );
        const view = resolveGridView({
          rows: found,
          getRowId: (row) => String(row.id),
          columns: customerColumns,
          state: {
            columnSort: query.sort,
            filter: query.filter,
            pagination: query.page,
          },
          options: { paginated: true },
        });
        return {
          rows: view.displayDataRows.map(({ row }) => row),
          total: view.rows.length,
        };
      },
    );
  };
}
