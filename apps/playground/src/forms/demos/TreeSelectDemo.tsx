import { useMemo, useState } from "react";
import {
  TreeSelect,
  type MultipleTreeSelectProps,
  type SingleTreeSelectProps,
  type TreeOption,
  type TreeSource,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { wait } from "./SelectDemo";
import { Toggle } from "./TextInputDemo";

type Node = TreeOption<string>;

/** The handlers every tree select on the page reports, under `component`. */
function useTreeReporter(component: string) {
  const reporter = useEventReporter(component);
  return {
    onFocus: reporter("onFocus"),
    onBeforeChange: reporter("onBeforeChange"),
    onChange: reporter("onChange"),
    onValidate: reporter("onValidate"),
    onCommit: reporter("onCommit"),
    onBlur: reporter("onBlur"),
    onClear: (event: { readonly nativeEvent: Event | null }) => {
      reporter("onClear")({
        value: null,
        text: "",
        nativeEvent: event.nativeEvent,
      });
    },
    onOpenChange: (change: {
      readonly open: boolean;
      readonly reason: string;
    }) => {
      reporter("onOpenChange")({ value: change.open, source: change.reason });
    },
    onLoadError: (event: { readonly error: unknown }) => {
      reporter("onLoadError")({ value: null, text: String(event.error) });
    },
  };
}

/** A `TreeSelect` holding one key, reporting its events under `component`. */
function LoggedTreeSelect({
  component,
  ...props
}: SingleTreeSelectProps<string> & { readonly component: string }) {
  const handlers = useTreeReporter(component);
  return <TreeSelect<string> {...handlers} {...props} />;
}

/** A `TreeSelect` ticking several keys, reporting its events under `component`. */
function LoggedMultipleTreeSelect({
  component,
  ...props
}: MultipleTreeSelectProps<string> & { readonly component: string }) {
  const handlers = useTreeReporter(component);
  return <TreeSelect<string> {...handlers} {...props} />;
}

function node(value: string, label: string, children?: Node[]): Node {
  return children === undefined ? { value, label } : { value, label, children };
}

/** Departments three levels deep, with a disabled branch whose teams are not. */
const DEPARTMENTS: readonly Node[] = [
  node("sales", "Sales", [
    node("sales-emea", "EMEA sales", [
      node("sales-uk", "UK team"),
      node("sales-de", "Germany team"),
      node("sales-fr", "France team"),
    ]),
    node("sales-amer", "Americas sales", [
      node("sales-us", "US team"),
      node("sales-br", "Brazil team"),
    ]),
  ]),
  node("ops", "Operations", [
    node("ops-it", "IT", [
      node("ops-helpdesk", "Helpdesk"),
      node("ops-infra", "Infrastructure"),
      node("ops-security", "Security"),
    ]),
    {
      ...node("ops-legacy", "Legacy systems", [
        node("ops-mainframe", "Mainframe"),
        node("ops-archive", "Archive"),
      ]),
      disabled: true,
    },
  ]),
  node("finance", "Finance", [
    node("finance-ap", "Accounts payable"),
    node("finance-ar", "Accounts receivable"),
    node("finance-tax", "Tax"),
  ]),
  node("hr", "People"),
];

/** Product categories three levels deep, with a discontinued branch. */
const CATEGORIES: readonly Node[] = [
  node("electronics", "Electronics", [
    node("computers", "Computers", [
      node("laptops", "Laptops"),
      node("desktops", "Desktops"),
      node("tablets", "Tablets"),
    ]),
    node("audio", "Audio", [
      node("headphones", "Headphones"),
      node("speakers", "Speakers"),
    ]),
    {
      ...node("film", "Film cameras", [
        node("35mm", "35 mm"),
        node("instant", "Instant"),
      ]),
      disabled: true,
    },
  ]),
  node("home", "Home and garden", [
    node("kitchen", "Kitchen", [
      node("cookware", "Cookware"),
      node("cutlery", "Cutlery"),
    ]),
    node("garden", "Garden", [
      node("tools", "Tools"),
      node("plants", "Plants"),
    ]),
  ]),
  node("books", "Books", [
    node("fiction", "Fiction"),
    node("non-fiction", "Non-fiction"),
  ]),
];

/** `regions` regions of ten branches of a hundred cost centres. */
function costCentres(regions: number): Node[] {
  return Array.from({ length: regions }, (_, r) =>
    node(
      `r${String(r)}`,
      `Region ${String(r + 1)}`,
      Array.from({ length: 10 }, (_, b) =>
        node(
          `r${String(r)}-b${String(b)}`,
          `Branch ${String(r + 1)}.${String(b + 1)}`,
          Array.from({ length: 100 }, (_, c) =>
            node(
              `r${String(r)}-b${String(b)}-c${String(c)}`,
              `Cost centre ${String(r + 1)}.${String(b + 1)}.${String(c + 1)}`,
            ),
          ),
        ),
      ),
    ),
  );
}

function findNode(nodes: readonly Node[], key: string): Node | undefined {
  for (const each of nodes) {
    if (each.value === key) {
      return each;
    }
    const found = findNode(each.children ?? [], key);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/** A node as a server sends it: `hasChildren` in place of its children. */
function unloaded({ children, ...rest }: Node): Node {
  return children === undefined ? rest : { ...rest, hasChildren: true };
}

/** The matches of `text` with their ancestors, each match's children left to load. */
function pruned(nodes: readonly Node[], text: string): Node[] {
  return nodes.flatMap((each) => {
    if (each.label.toLowerCase().includes(text)) {
      return [unloaded(each)];
    }
    const kept = pruned(each.children ?? [], text);
    return kept.length === 0 ? [] : [{ ...each, children: kept }];
  });
}

/**
 * A fake server over `DEPARTMENTS`: the top level and searches answer
 * after `delay`, and each node's children after `delay` too, failing
 * while `fail` is on.
 */
function departmentSource(delay: number, fail: boolean): TreeSource<Node> {
  return {
    search: async ({ text, signal }) => {
      await wait(delay, signal);
      const folded = text.trim().toLowerCase();
      return folded === ""
        ? DEPARTMENTS.map(unloaded)
        : pruned(DEPARTMENTS, folded);
    },
    children: async (parent, { signal }) => {
      await wait(delay, signal);
      if (fail) {
        throw new Error("The departments could not be loaded");
      }
      return (findNode(DEPARTMENTS, parent)?.children ?? []).map(unloaded);
    },
  };
}

/**
 * `TreeSelect` in every state: one department and several categories,
 * each value mode, both settings of a disabled branch under cascade and
 * no cascade at all, children loaded on demand from a slow server that
 * can fail, twenty thousand cost centres open at once, and the required,
 * error, parent-only and display states. The page controls apply as
 * everywhere, `readOnly` and `disabled` included.
 */
export function TreeSelectDemo() {
  const [searchable, setSearchable] = useState(true);
  const [failing, setFailing] = useState(false);
  const source = useMemo(() => departmentSource(800, failing), [failing]);
  const [centres] = useState(() => costCentres(20));

  return (
    <DemoSection
      title="TreeSelect"
      description="A choice from a hierarchy: ↓ opens the tree, → opens a node or moves to its first child, ← closes it or moves to its parent, * opens every sibling, Enter chooses (or ticks with several values) and Space ticks. A press on the arrow opens a node."
    >
      <div className="flex flex-col gap-8">
        <div className="flex max-w-3xl flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Searchable"
              checked={searchable}
              onChange={setSearchable}
            />
          </div>
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <DemoField
              label="Department"
              description="Legacy systems is closed to new staff."
            >
              <LoggedTreeSelect
                component="TreeSelect"
                name="department"
                options={DEPARTMENTS}
                searchable={searchable}
                clearable
                placeholder="Choose a department"
              />
            </DemoField>
            <DemoField
              label="Categories"
              description="Ticking a category ticks everything in it."
            >
              <LoggedMultipleTreeSelect
                component="TreeSelect: Categories"
                name="categories"
                multiple
                options={CATEGORIES}
                searchable={searchable}
                clearable
                defaultValue={["laptops", "tablets"]}
                placeholder="Choose categories"
              />
            </DemoField>
          </div>
        </div>
        <DemoGroup title="Value modes, ticking Electronics">
          <DemoField label='valueMode "all"'>
            <LoggedMultipleTreeSelect
              component="TreeSelect: all"
              multiple
              valueMode="all"
              options={CATEGORIES}
              defaultExpanded={["electronics"]}
            />
          </DemoField>
          <DemoField label='valueMode "leaves"'>
            <LoggedMultipleTreeSelect
              component="TreeSelect: leaves"
              multiple
              valueMode="leaves"
              options={CATEGORIES}
              defaultExpanded={["electronics"]}
            />
          </DemoField>
          <DemoField label='valueMode "parent"'>
            <LoggedMultipleTreeSelect
              component="TreeSelect: parent"
              multiple
              valueMode="parent"
              options={CATEGORIES}
              defaultExpanded={["electronics"]}
            />
          </DemoField>
          <DemoField label="No cascade" description="Each tick is its own.">
            <LoggedMultipleTreeSelect
              component="TreeSelect: No cascade"
              multiple
              cascade={false}
              options={CATEGORIES}
              defaultExpanded="all"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="A disabled branch, ticking Operations">
          <DemoField
            label="Locks its subtree"
            description="Mainframe and Archive stay as they are."
          >
            <LoggedMultipleTreeSelect
              component="TreeSelect: Locking"
              multiple
              options={DEPARTMENTS}
              defaultExpanded={["ops", "ops-legacy"]}
            />
          </DemoField>
          <DemoField
            label="Ticks pass through"
            description="tickThroughDisabled ticks Mainframe and Archive too."
          >
            <LoggedMultipleTreeSelect
              component="TreeSelect: Through"
              multiple
              tickThroughDisabled
              options={DEPARTMENTS}
              defaultExpanded={["ops", "ops-legacy"]}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Children on demand">
          <div className="flex flex-col gap-3 sm:col-span-2">
            <Toggle
              label="Fail children loads"
              checked={failing}
              onChange={setFailing}
            />
          </div>
          <DemoField
            label="Department (server)"
            description="Each node's children load as it opens, after 800 ms."
          >
            <LoggedTreeSelect
              component="TreeSelect: Server"
              source={source}
              searchable={searchable}
            />
          </DemoField>
          <DemoField
            label="Departments (server)"
            description='valueMode "parent" ticks a node without loading it.'
          >
            <LoggedMultipleTreeSelect
              component="TreeSelect: Server, multiple"
              multiple
              valueMode="parent"
              source={source}
              searchable={searchable}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="States">
          <DemoField
            label="Cost centre"
            description="20,220 nodes, all open; only the rows in view are drawn."
          >
            <LoggedTreeSelect
              component="TreeSelect: Cost centres"
              options={centres}
              defaultExpanded="all"
              searchable
            />
          </DemoField>
          <DemoField
            label="Team"
            description="Only a team can be chosen; a department opens."
          >
            <LoggedTreeSelect
              component="TreeSelect: Teams"
              options={DEPARTMENTS}
              selectableParents={false}
            />
          </DemoField>
          <DemoField label="Approver's department" required>
            <LoggedTreeSelect
              component="TreeSelect: Required"
              options={DEPARTMENTS}
              message={{ text: "Choose a department.", severity: "error" }}
            />
          </DemoField>
          <DemoField label="Categories (display)" mode="display">
            <LoggedMultipleTreeSelect
              component="TreeSelect: Display"
              multiple
              options={CATEGORIES}
              defaultValue={["audio", "headphones", "speakers"]}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
