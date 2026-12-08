import { useState } from "react";
import {
  resolveColumnChooser,
  type SelectAllState,
} from "@gridkitjs/core/renderer";
import { Checkbox, ListBox, SearchInput } from "@gridkitjs/forms";
import { FormsScope } from "@gridkitjs/forms/renderer";
import type { GridPanelProps } from "../panels/GridPanels";

/** "Show all" as a checkbox holds it: `null` draws the mixed state. */
function checkboxValue(state: SelectAllState): boolean | null {
  switch (state) {
    case "checked":
      return true;
    case "unchecked":
      return false;
    default:
      return null;
  }
}

/**
 * The column chooser: a dialog listing every data column, hidden ones
 * included, in a forms `ListBox` whose checked options are the columns
 * shown, under a `SearchInput` narrowing the list and a "Show all"
 * `Checkbox` over what the search shows. Which columns it lists, which
 * cannot be hidden and what "Show all" does are `@gridkitjs/core`'s
 * `resolveColumnChooser`'s; this draws them.
 *
 * Every change applies at once, through `showColumns` and `hideColumns`, so
 * it reports and announces as any other change to the columns does. There
 * is nothing to confirm, so nothing to cancel: Escape or a click outside
 * just closes it.
 */
export default function ColumnChooser<Row>({
  controller,
  messages,
  locale,
}: GridPanelProps<Row>) {
  const [search, setSearch] = useState("");
  const { entries, selectAll, toggleAll } = resolveColumnChooser({
    columns: controller.getView().dataColumns,
    visibility: controller.getState().columnVisibility,
    search,
  });
  const options = entries.map((entry) => ({
    value: entry.columnId,
    label: entry.label,
    disabled: entry.disabled,
  }));
  const shown = entries
    .filter((entry) => entry.visible)
    .map((entry) => entry.columnId);

  return (
    <div
      role="dialog"
      aria-label={messages.columnChooserLabel}
      className="gridkit-column-chooser"
    >
      <FormsScope locale={locale}>
        <SearchInput
          className="gridkit-column-chooser-search"
          aria-label={messages.columnChooserSearchLabel}
          placeholder={messages.searchPlaceholder}
          onChange={(event) => {
            setSearch(event.value ?? "");
          }}
        />
        {entries.length === 0 ? (
          <p role="status" className="gridkit-column-chooser-empty">
            {messages.noMatchingColumns}
          </p>
        ) : (
          <>
            <Checkbox
              className="gridkit-column-chooser-all"
              label={messages.showAllColumns}
              value={checkboxValue(selectAll)}
              disabled={toggleAll === null}
              onChange={() => {
                if (toggleAll === null) {
                  return;
                }
                if (toggleAll.visible) {
                  controller.showColumns(toggleAll.columnIds);
                } else {
                  controller.hideColumns(toggleAll.columnIds);
                }
              }}
            />
            <ListBox
              multiple
              className="gridkit-column-chooser-list"
              aria-label={messages.columnChooserLabel}
              options={options}
              value={shown.length === 0 ? null : shown}
              onChange={(event) => {
                const added = event.added.map((option) => option.value);
                const removed = event.removed.map((option) => option.value);
                if (added.length > 0) {
                  controller.showColumns(added);
                }
                if (removed.length > 0) {
                  controller.hideColumns(removed);
                }
              }}
            />
          </>
        )}
      </FormsScope>
    </div>
  );
}
