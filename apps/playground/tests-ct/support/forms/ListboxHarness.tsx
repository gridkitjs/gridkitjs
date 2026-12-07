import {
  createFieldController,
  defaultFormsMessages,
  foldText,
  formatText,
  isLandingRow,
  textParser,
  type DisabledOptions,
  type FieldController,
  type NoDetails,
  type PopupCloseReason,
  type PopupOpenReason,
  type VisibleRange,
} from "@gridkitjs/forms-core";
import {
  attachCombobox,
  attachListbox,
  createChoiceAnnouncer,
  createRowVirtualizer,
  type AttachedCombobox,
  type AttachedListbox,
  type ChoiceAnnouncer,
  type ListboxActivation,
  type ListboxChoice,
  type ListboxRow,
  type RowVirtualizer,
} from "@gridkitjs/forms-dom";
import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

export interface ListboxHarnessProps {
  /** A combobox with a popup list (`aria-activedescendant`), or a visible list (roving focus). */
  readonly mode: "popup" | "visible";
  readonly multiple?: boolean;
  /** Popup only: a search box that filters, in place of a select-only button. */
  readonly editable?: boolean;
  /** "Option 1" to "Option {size}" with no groups, in place of the fruit list. */
  readonly size?: number;
  readonly disabledOptions?: DisabledOptions;
  readonly selectionFollowsFocus?: boolean;
  /** Popup only: Tab chooses the active row. */
  readonly tabChooses?: boolean;
  /** Popup only: nothing opens the list. */
  readonly readOnly?: boolean;
  /** Popup only: F4 opens and closes the list. */
  readonly openOnF4?: boolean;
  readonly dir?: "ltr" | "rtl";
}

type Settings = Required<Omit<ListboxHarnessProps, "size">> & {
  readonly size: number | undefined;
};

interface HarnessRow {
  readonly kind: "header" | "option";
  readonly key: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly group: string | null;
}

/** What the harness draws; replaced whole on every change. */
interface Snapshot {
  readonly query: string;
  readonly rows: readonly HarnessRow[];
  readonly open: boolean;
  readonly range: VisibleRange;
  readonly active: number | null;
  readonly chosen: readonly string[];
  readonly calls: readonly string[];
  readonly nearEnd: number;
  readonly submitted: number;
}

/** Eight rows show whole in the list. */
const ROW_HEIGHT = 24;
const LIST_ID = "harness-list";
const listStyle: CSSProperties = {
  height: ROW_HEIGHT * 8,
  width: 240,
  overflow: "auto",
  padding: 0,
  border: 0,
};
const rowStyle: CSSProperties = {
  height: ROW_HEIGHT,
  lineHeight: `${String(ROW_HEIGHT)}px`,
  boxSizing: "border-box",
  whiteSpace: "nowrap",
};
const activeStyle: CSSProperties = {
  ...rowStyle,
  outline: "2px solid currentColor",
  outlineOffset: -2,
};

const NO_RANGE: VisibleRange = {
  startIndex: 0,
  endIndex: -1,
  offsetBefore: 0,
  offsetAfter: 0,
};

const FRUIT: Readonly<Record<string, readonly string[]>> = {
  "Stone fruit": ["Apricot", "Cherry", "Peach", "Plum"],
  Berries: ["Blackberry", "Blueberry", "Cranberry", "Raspberry", "Strawberry"],
};
const DISABLED = new Set(["Peach"]);

function fruitRows(): HarnessRow[] {
  return Object.entries(FRUIT).flatMap(([group, labels]) => [
    {
      kind: "header" as const,
      key: `group:${group}`,
      label: group,
      disabled: false,
      group,
    },
    ...labels.map((label): HarnessRow => ({
      kind: "option",
      key: label,
      label,
      disabled: DISABLED.has(label),
      group,
    })),
  ]);
}

function numberedRows(size: number): HarnessRow[] {
  return Array.from({ length: size }, (_, index): HarnessRow => {
    const label = `Option ${String(index + 1)}`;
    return { kind: "option", key: label, label, disabled: false, group: null };
  });
}

/** The rows whose label contains `query`, folded, with their groups' headers. */
function filterRows(
  all: readonly HarnessRow[],
  query: string,
): readonly HarnessRow[] {
  const folded = foldText(query, "en").text;
  if (folded === "") {
    return all;
  }
  const matching = new Set(
    all.filter(
      (row) =>
        row.kind === "option" &&
        foldText(row.label, "en").text.includes(folded),
    ),
  );
  const groups = new Set([...matching].map((row) => row.group));
  return all.filter((row) =>
    row.kind === "header" ? groups.has(row.group) : matching.has(row),
  );
}

function describeRows(rows: readonly HarnessRow[]): ListboxRow[] {
  return rows.map((row) => ({
    kind: row.kind,
    key: row.key,
    disabled: row.disabled,
    typeahead: foldText(row.label, "en").text,
  }));
}

/**
 * The harness's state and the behaviours attached to its markup. The
 * behaviours' callbacks read and change it directly; React draws its
 * snapshot.
 */
class ListboxModel {
  readonly settings: Settings;
  private readonly allRows: readonly HarnessRow[];
  private snapshot: Snapshot;
  private readonly listeners = new Set<() => void>();
  private openedBy: { reason: PopupOpenReason; key: string | null } = {
    reason: "button",
    key: null,
  };
  virtualizer: RowVirtualizer | null = null;
  private listbox: AttachedListbox | null = null;
  private combobox: AttachedCombobox | null = null;
  private control: HTMLElement | null = null;
  private announcer: ChoiceAnnouncer | null = null;
  readonly controller: FieldController<string, NoDetails, Event>;

  constructor(settings: Settings) {
    this.settings = settings;
    this.allRows =
      settings.size === undefined ? fruitRows() : numberedRows(settings.size);
    this.snapshot = {
      query: "",
      rows: this.allRows,
      open: settings.mode === "visible",
      range: NO_RANGE,
      active: null,
      chosen: [],
      calls: [],
      nearEnd: 0,
      submitted: 0,
    };
    this.controller = createFieldController<string, NoDetails, Event>({
      defaultParse: textParser(),
      defaultFormat: formatText,
      messages: defaultFormsMessages,
      onFocus: () => {
        this.log("onFocus");
      },
      onCommit: (event) => {
        this.log(`onCommit ${event.trigger}`);
      },
      onBlur: () => {
        this.log("onBlur");
      },
    });
  }

  readonly getSnapshot = (): Snapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  readonly log = (text: string): void => {
    this.update({ calls: [...this.snapshot.calls, text] });
  };

  readonly clearCalls = (): void => {
    this.update({ calls: [] });
  };

  readonly submit = (): void => {
    this.update({ submitted: this.snapshot.submitted + 1 });
  };

  labelOf(key: string): string {
    return this.allRows.find((row) => row.key === key)?.label ?? key;
  }

  /** The first or last row the active row can land on. */
  private landing(from: "first" | "last"): number | null {
    const { rows } = this.snapshot;
    const { disabledOptions } = this.settings;
    const step = from === "first" ? 1 : -1;
    for (
      let index = from === "first" ? 0 : rows.length - 1;
      index >= 0 && index < rows.length;
      index += step
    ) {
      const row = rows[index];
      if (row !== undefined && isLandingRow(row, disabledOptions)) {
        return index;
      }
    }
    return null;
  }

  attachAnnouncer(root: HTMLElement): () => void {
    const announcer = createChoiceAnnouncer(root, {
      messages: defaultFormsMessages,
    });
    this.announcer = announcer;
    return () => {
      this.announcer = null;
      announcer.destroy();
    };
  }

  attachControl(control: HTMLElement): () => void {
    const combobox = attachCombobox(control, this.controller, {
      ...this.comboboxOptions(),
      listbox: null,
      panel: null,
    });
    this.combobox = combobox;
    this.control = control;
    return () => {
      this.combobox = null;
      this.control = null;
      combobox.detach();
    };
  }

  attachList(list: HTMLElement): () => void {
    const { mode, editable } = this.settings;
    const virtualizer = createRowVirtualizer(list, {
      estimatedRowHeight: ROW_HEIGHT,
      overscan: 5,
      onRange: (range) => {
        this.update({ range });
      },
    });
    virtualizer.setRowCount(this.snapshot.rows.length);
    this.virtualizer = virtualizer;
    const listbox = attachListbox(list, {
      focus: mode === "popup" ? "active-descendant" : "roving",
      multiple: this.settings.multiple,
      typeahead: !editable,
      locale: "en",
      disabledOptions: this.settings.disabledOptions,
      selectionFollowsFocus: this.settings.selectionFollowsFocus,
      onActiveChange: this.onActiveChange,
      onChoose: this.choose,
      scrollToIndex: (index, align) => {
        virtualizer.scrollToIndex(index, { block: align });
      },
      onNearEnd: () => {
        this.update({ nearEnd: this.snapshot.nearEnd + 1 });
      },
    });
    listbox.setRows(describeRows(this.snapshot.rows));
    this.listbox = listbox;
    if (mode === "popup") {
      this.activateOnOpen(listbox);
      this.combobox?.setOptions({
        ...this.comboboxOptions(),
        listbox,
        panel: list.parentElement,
      });
    }
    return () => {
      this.listbox = null;
      this.virtualizer = null;
      listbox.detach();
      virtualizer.destroy();
      this.update({ range: NO_RANGE, active: null });
    };
  }

  private activateOnOpen(listbox: AttachedListbox): void {
    const { reason, key } = this.openedBy;
    const chosen = this.snapshot.chosen[0];
    const chosenIndex = this.snapshot.rows.findIndex(
      (row) => row.key === chosen,
    );
    if (reason === "typing") {
      // A select-only list waits for the type-ahead of the key that opened it.
      if (this.settings.editable) {
        listbox.activate(this.landing("first"), "typing");
      }
    } else if (chosenIndex !== -1) {
      listbox.activate(chosenIndex, "open");
    } else {
      listbox.activate(
        this.landing(key === "ArrowUp" ? "last" : "first"),
        "open",
      );
    }
  }

  private comboboxOptions() {
    const { editable, multiple, tabChooses, readOnly, openOnF4 } =
      this.settings;
    return {
      listbox: this.listbox,
      panel: this.listbox?.element.parentElement ?? null,
      editable,
      multiple,
      tabChooses,
      readOnly,
      openOnF4,
      onOpenRequest: this.open,
      onCloseRequest: this.close,
      onChipKey: (key: string) => {
        this.log(`chip ${key}`);
      },
    };
  }

  private readonly open = (reason: PopupOpenReason, event: Event): void => {
    this.openedBy = {
      reason,
      key: event instanceof KeyboardEvent ? event.key : null,
    };
    this.log(`open ${reason}`);
    this.update({ open: true });
  };

  private readonly close = (reason: PopupCloseReason): void => {
    this.log(`close ${reason}`);
    this.announcer?.cancel();
    this.listbox = null;
    this.combobox?.setOptions(this.comboboxOptions());
    if (this.control instanceof HTMLInputElement) {
      this.control.value = "";
    }
    this.update({
      open: false,
      ...(this.settings.editable ? this.filtered("") : {}),
    });
  };

  private filtered(query: string): Pick<Snapshot, "query" | "rows"> {
    return { query, rows: filterRows(this.allRows, query) };
  }

  readonly search = (query: string): void => {
    const next = this.filtered(query);
    this.update(next);
    this.virtualizer?.setRowCount(next.rows.length);
    this.listbox?.setRows(describeRows(next.rows));
    if (query === "") {
      return;
    }
    this.listbox?.activate(this.landing("first"), "typing");
    this.announcer?.results(
      query,
      next.rows.filter((row) => row.kind === "option").length,
    );
  };

  private readonly onActiveChange = (
    index: number | null,
    by: ListboxActivation,
  ): void => {
    const label =
      index === null ? "none" : (this.snapshot.rows[index]?.label ?? "?");
    this.log(`active ${label} ${by}`);
    this.update({ active: index });
  };

  private readonly choose = (
    index: number,
    choice: ListboxChoice,
    event: Event,
  ): void => {
    const { rows, chosen } = this.snapshot;
    const row = rows[index];
    if (row === undefined) {
      return;
    }
    const from =
      choice.kind === "range"
        ? ` from ${rows[choice.anchor]?.label ?? "?"}`
        : "";
    this.log(`choose ${row.label} ${choice.kind}${from}`);
    if (!this.settings.multiple) {
      this.update({ chosen: [row.key] });
      if (this.settings.mode === "popup") {
        this.controller.pick(row.label, "picker", "picker", event);
        this.close("picker");
      }
      return;
    }
    const enabled = rows.filter(
      (candidate) => candidate.kind === "option" && !candidate.disabled,
    );
    let next: readonly string[];
    switch (choice.kind) {
      case "one":
        next = [row.key];
        break;
      case "toggle":
        next = chosen.includes(row.key)
          ? chosen.filter((key) => key !== row.key)
          : [...chosen, row.key];
        break;
      case "range": {
        const low = Math.min(choice.anchor, index);
        const high = Math.max(choice.anchor, index);
        next = rows
          .slice(low, high + 1)
          .filter((candidate) => enabled.includes(candidate))
          .map((candidate) => candidate.key);
        break;
      }
      case "all":
        next =
          chosen.length === enabled.length
            ? []
            : enabled.map((candidate) => candidate.key);
        break;
    }
    this.update({ chosen: next });
    this.announcer?.selected(next.length);
  };
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/** Attaches with `attach` while `element` is in the page. */
function useAttached(
  element: HTMLElement | null,
  attach: (element: HTMLElement) => () => void,
): void {
  useLayoutEffect(
    () => (element === null ? undefined : attach(element)),
    [element, attach],
  );
}

/**
 * forms-dom's `attachListbox`, `attachCombobox` and `createChoiceAnnouncer`
 * on plain markup, with no forms component. The rows are windowed by
 * `createRowVirtualizer`: a fruit list in two groups ("Stone fruit", with
 * a disabled "Peach", and "Berries"), or `size` numbered options.
 *
 * In `"popup"` mode a combobox (a select-only button "Fruit picker", or a
 * search box "Fruit search" that filters) opens the list below it; a
 * forms-core controller holds the label chosen through the button. In
 * `"visible"` mode the list stands alone in a form whose Enter submits it,
 * counted in "submitted". "Before" and "After" sit around it. The
 * combobox logs its chip keys ("chip previous", "chip remove-last").
 *
 * Every callback is logged in "Calls" ("open keyboard", "active Cherry
 * keyboard", "choose Cherry one", the controller's "onCommit picker");
 * "chosen" lists the chosen labels in order and "near end" counts
 * `onNearEnd`. "Clear calls" empties the log without taking focus.
 */
export default function ListboxHarness({
  mode,
  multiple = false,
  editable = false,
  size,
  disabledOptions = "skip",
  selectionFollowsFocus = false,
  tabChooses = false,
  readOnly = false,
  openOnF4 = true,
  dir = "ltr",
}: ListboxHarnessProps) {
  const [model] = useState(
    () =>
      new ListboxModel({
        mode,
        multiple,
        editable,
        size,
        disabledOptions,
        selectionFollowsFocus,
        tabChooses,
        readOnly,
        openOnF4,
        dir,
      }),
  );
  const snapshot = useSyncExternalStore(model.subscribe, model.getSnapshot);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [control, setControl] = useState<HTMLElement | null>(null);
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const [attachRoot] = useState(() => model.attachAnnouncer.bind(model));
  const [attachControl] = useState(() => model.attachControl.bind(model));
  const [attachList] = useState(() => model.attachList.bind(model));
  useAttached(root, attachRoot);
  useAttached(mode === "popup" ? control : null, attachControl);
  useAttached(list, attachList);

  const { rows, range, active, chosen } = snapshot;
  const chosenLabels = chosen.map((key) => model.labelOf(key)).join(", ");

  function renderRow(index: number, row: HarnessRow): ReactNode {
    const shared = {
      ref: model.virtualizer?.measureRow(index),
      id: `${LIST_ID}-row-${String(index)}`,
      "data-gridkit-forms-row": index,
      style: index === active ? activeStyle : rowStyle,
    };
    if (row.kind === "header") {
      return (
        <div key={row.key} {...shared} aria-hidden="true">
          {row.label}
        </div>
      );
    }
    const isChosen = chosen.includes(row.key);
    const selection = multiple
      ? { "aria-checked": isChosen }
      : { "aria-selected": mode === "popup" ? index === active : isChosen };
    return (
      <div
        key={row.key}
        {...shared}
        role="option"
        aria-disabled={row.disabled ? "true" : undefined}
        aria-setsize={size}
        aria-posinset={size === undefined ? undefined : index + 1}
        {...selection}
      >
        {row.label}
      </div>
    );
  }

  /** The mounted rows, each run of one group inside a labelled group. */
  function renderWindow(): ReactNode[] {
    const runs: { group: string | null; indexes: number[] }[] = [];
    for (let index = range.startIndex; index <= range.endIndex; index++) {
      const row = rows[index];
      if (row === undefined) {
        continue;
      }
      const last = runs.at(-1);
      if (last?.group === row.group) {
        last.indexes.push(index);
      } else {
        runs.push({ group: row.group, indexes: [index] });
      }
    }
    return runs.map((run) => {
      const drawn = run.indexes.map((index) => {
        const row = rows[index];
        return row === undefined ? null : renderRow(index, row);
      });
      return run.group === null ? (
        drawn
      ) : (
        <div
          key={`run:${run.group}:${String(run.indexes[0])}`}
          role="group"
          aria-label={run.group}
        >
          {drawn}
        </div>
      );
    });
  }

  const listMarkup = snapshot.open ? (
    <div
      ref={setList}
      id={LIST_ID}
      role="listbox"
      aria-label="Fruit"
      aria-multiselectable={multiple ? "true" : undefined}
      style={listStyle}
    >
      <div role="presentation" style={{ height: range.offsetBefore }} />
      {renderWindow()}
      <div role="presentation" style={{ height: range.offsetAfter }} />
    </div>
  ) : null;

  return (
    <div ref={setRoot} data-testid="harness" dir={dir}>
      <input aria-label="Before" />
      {mode === "popup" ? (
        <div>
          {editable ? (
            <input
              ref={setControl}
              role="combobox"
              aria-autocomplete="list"
              aria-label="Fruit search"
              // Uncontrolled: the combobox opens the list from its own
              // `input` listener, whose re-render comes before React's
              // `onChange` and would write the old query back.
              defaultValue=""
              onChange={(event) => {
                model.search(event.currentTarget.value);
              }}
            />
          ) : (
            <button
              ref={setControl}
              type="button"
              role="combobox"
              aria-haspopup="listbox"
              aria-label="Fruit picker"
              tabIndex={0}
            >
              {chosenLabels === "" ? "Choose" : chosenLabels}
            </button>
          )}
          {listMarkup === null ? null : <div>{listMarkup}</div>}
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            model.submit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.defaultPrevented) {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          {listMarkup}
        </form>
      )}
      <button type="button">After</button>
      <button type="button" onMouseDown={keepFocus} onClick={model.clearCalls}>
        Clear calls
      </button>
      <output data-testid="chosen">{chosenLabels}</output>
      <output data-testid="near-end">{snapshot.nearEnd}</output>
      <output data-testid="submitted">{snapshot.submitted}</output>
      <ol aria-label="Calls">
        {snapshot.calls.map((call, index) => (
          <li key={index}>{call}</li>
        ))}
      </ol>
    </div>
  );
}
