import { useRef, useState } from "react";
import {
  Field,
  TextInput,
  TreeSelect,
  type ChoiceHandle,
  type DisabledOptions,
  type FieldMode,
  type TreeOption,
  type TreeSource,
  type TreeValueMode,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";
import type { FakeSourceControls } from "./fakeSource";
import { keepFocus, SourceControls, useRequestLog } from "./SelectHarness";

type Node = TreeOption<string>;

function node(value: string, label: string, children?: Node[]): Node {
  return children === undefined ? { value, label } : { value, label, children };
}

/**
 * Three levels of departments. "Legacy systems" is disabled, and its
 * children are not.
 */
export const departments: readonly Node[] = [
  node("sales", "Sales", [
    node("emea", "EMEA sales", [
      node("uk", "UK team"),
      node("de", "Germany team"),
    ]),
    node("amer", "Americas sales", [
      node("us", "US team"),
      node("br", "Brazil team"),
    ]),
  ]),
  node("ops", "Operations", [
    node("it", "IT", [
      node("helpdesk", "Helpdesk"),
      node("infra", "Infrastructure"),
    ]),
    {
      ...node("legacy", "Legacy systems", [
        node("mainframe", "Mainframe"),
        node("archive", "Archive"),
      ]),
      disabled: true,
    },
  ]),
  node("finance", "Finance"),
];

/** `roots` top-level nodes of ten children of a hundred leaves each. */
export function bigTree(roots: number): Node[] {
  return Array.from({ length: roots }, (_, r) =>
    node(
      `r${String(r)}`,
      `Region ${String(r)}`,
      Array.from({ length: 10 }, (_, b) =>
        node(
          `r${String(r)}-b${String(b)}`,
          `Branch ${String(r)}.${String(b)}`,
          Array.from({ length: 100 }, (_, l) =>
            node(
              `r${String(r)}-b${String(b)}-l${String(l)}`,
              `Leaf ${String(r)}.${String(b)}.${String(l)}`,
            ),
          ),
        ),
      ),
    ),
  );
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

function find(nodes: readonly Node[], key: string): Node | undefined {
  for (const each of nodes) {
    if (each.value === key) {
      return each;
    }
    const found = find(each.children ?? [], key);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/**
 * A server over `tree`: `search` gives the top-level nodes for no text
 * and the matches with their ancestors for some after `delay`
 * milliseconds, and `children` one node's children after
 * `childrenDelay`. Each request is logged: `children "ops"`, then
 * `answer children "ops"`, or `fail children "ops"` once after "Fail next
 * request".
 */
function fakeTreeSource(
  tree: readonly Node[],
  delay: number,
  childrenDelay: number,
  controls: FakeSourceControls,
): TreeSource<Node> {
  return {
    debounce: 100,
    search: async ({ text, signal }) => {
      controls.log(`search "${text}"`);
      await wait(delay, signal);
      controls.log(`answer "${text}"`);
      const wanted = text.trim().toLowerCase();
      return wanted === "" ? tree.map(unloaded) : pruned(tree, wanted);
    },
    children: async (parent, { signal }) => {
      controls.log(`children "${parent}"`);
      try {
        await wait(childrenDelay, signal);
      } catch (error) {
        controls.log(`abort children "${parent}"`);
        throw error;
      }
      if (controls.takeFailure()) {
        controls.log(`fail children "${parent}"`);
        throw new Error("The server is down");
      }
      controls.log(`answer children "${parent}"`);
      return (find(tree, parent)?.children ?? []).map(unloaded);
    },
  };
}

export interface TreeSelectHarnessProps {
  readonly multiple?: boolean;
  readonly valueMode?: TreeValueMode;
  readonly cascade?: boolean;
  readonly tickThroughDisabled?: boolean;
  readonly selectableParents?: boolean;
  readonly searchable?: boolean;
  readonly clearable?: boolean;
  readonly disabledOptions?: DisabledOptions;
  readonly defaultValue?: string | readonly string[] | null;
  readonly defaultExpanded?: readonly string[] | "all";
  readonly required?: boolean;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly maxChips?: number;
  readonly dir?: "ltr" | "rtl";
  /** This many regions of a thousand leaves each in place of the departments. */
  readonly many?: number;
  /** The departments come from a fake server answering after this many milliseconds. */
  readonly sourceDelay?: number;
  /** How long its children take instead, in milliseconds. */
  readonly childrenDelay?: number;
}

/**
 * A `TreeSelect` of departments in a `Field` labelled "Department", inside
 * a `<form>` between a "Before" and an "After" field, with "Submit" and
 * "Reset" buttons. Every handler call is logged in order in the "Events"
 * list, which "Clear events" empties without taking focus; a submit writes
 * the form's `FormData` to "submitted". With `sourceDelay`, "Fail next
 * request" and "Reload" sit above the form and the requests are listed.
 */
export default function TreeSelectHarness({
  multiple = false,
  valueMode,
  cascade,
  tickThroughDisabled,
  selectableParents,
  searchable,
  clearable,
  disabledOptions,
  defaultValue = null,
  defaultExpanded,
  required,
  mode,
  readOnly,
  disabled,
  maxChips,
  dir,
  many,
  sourceDelay,
  childrenDelay = sourceDelay,
}: TreeSelectHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const [tree] = useState(() =>
    many === undefined ? departments : bigTree(many),
  );
  const { requests, controls, failNext } = useRequestLog();
  const [server] = useState(() =>
    sourceDelay === undefined
      ? undefined
      : fakeTreeSource(
          tree,
          sourceDelay,
          childrenDelay ?? sourceDelay,
          controls,
        ),
  );
  const single = useRef<ChoiceHandle<string>>(null);
  const several = useRef<ChoiceHandle<readonly string[]>>(null);
  const handlers = {
    onFocus: record("onFocus"),
    onChange: record("onChange"),
    onCommit: record("onCommit"),
    onBlur: record("onBlur"),
    onClear: (event: { readonly nativeEvent: Event | null }) => {
      record("onClear")({
        value: null,
        text: "",
        nativeEvent: event.nativeEvent,
      });
    },
    onOpenChange: (change: {
      readonly open: boolean;
      readonly reason: string;
    }) => {
      record("onOpenChange")({
        value: change.open,
        text: "",
        source: change.reason,
        trigger: change.open ? "open" : "close",
        nativeEvent: null,
      });
    },
  };
  const shared = {
    name: "department",
    options: server === undefined ? tree : undefined,
    source: server,
    searchable,
    clearable,
    disabledOptions,
    defaultExpanded,
    mode,
    readOnly,
    disabled,
    ...handlers,
  };

  return (
    <div dir={dir}>
      <p data-testid="submitted">{submitted}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      {server !== undefined && (
        <SourceControls
          requests={requests}
          failNext={failNext}
          onReload={() => {
            single.current?.reload();
            several.current?.reload();
          }}
        />
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify([...data.entries()]));
        }}
      >
        <TextInput label="Before" />
        <Field label="Department" required={required}>
          {multiple ? (
            <TreeSelect<string>
              {...shared}
              multiple
              valueMode={valueMode}
              cascade={cascade}
              tickThroughDisabled={tickThroughDisabled}
              maxChips={maxChips}
              defaultValue={
                typeof defaultValue === "string" ? [defaultValue] : defaultValue
              }
              handleRef={several}
            />
          ) : (
            <TreeSelect<string>
              {...shared}
              selectableParents={selectableParents}
              defaultValue={
                typeof defaultValue === "string" || defaultValue === null
                  ? defaultValue
                  : (defaultValue[0] ?? null)
              }
              handleRef={single}
            />
          )}
        </Field>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
        <button type="reset" onMouseDown={keepFocus}>
          Reset
        </button>
      </form>
      <EventList events={events} />
    </div>
  );
}
