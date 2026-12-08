import { useReducer } from "react";
import type {
  FormatLocale,
  GridMessages,
  ToolbarItemAttributes,
} from "@gridkitjs/core";
import { searchTextOf, setSearchText } from "@gridkitjs/core/renderer";
import { SearchInput } from "@gridkitjs/forms";
import { FormsScope } from "@gridkitjs/forms/renderer";
import useAnnounceWhenDrawn, { resultCount } from "../useAnnounceWhenDrawn";
import type { DataGridController } from "../useGridController";

/** How long typing has to rest before the search applies. */
const SEARCH_DELAY_MS = 250;

interface ToolbarSearchProps<Row> {
  /** Its `data-gridkit-toolbar-item`. */
  itemKey: string;
  /** The app's attributes for the box's `<input>`, under its own. */
  attributes: ToolbarItemAttributes | undefined;
  controller: DataGridController<Row>;
  messages: GridMessages;
  locale: FormatLocale;
  announce: (text: string) => void;
}

/**
 * The toolbar's search box, a forms `SearchInput`, over the filter's global
 * text entry — the one naming no column — through `@gridkitjs/core`'s
 * `searchTextOf` and `setSearchText`. It reads what it shows back from the
 * filter, so anything else that changes the search changes the box.
 *
 * Typing applies once it rests for a moment; Enter applies at once, and
 * Escape empties the box. A search the box applied is announced as the
 * number of rows it found, once the grid has drawn them; under
 * `dataMode: "server"`, the server's `rowCount`, once its rows arrive.
 *
 * The entry is a `<div>` around the input's root, since the toolbar
 * measures and focuses the element carrying `data-gridkit-toolbar-item`,
 * and a forms root takes no attributes but its class and style.
 */
export default function ToolbarSearch<Row>({
  itemKey,
  attributes,
  controller,
  messages,
  locale,
  announce,
}: ToolbarSearchProps<Row>) {
  const applied = searchTextOf(controller.getState().filter);
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const announceWhenDrawn = useAnnounceWhenDrawn(announce, controller);
  const { id, ...dataAttributes } = attributes ?? {};

  function apply(next: string): void {
    const filter = controller.getState().filter;
    const searched = setSearchText(filter, next);
    if (searched !== filter) {
      announceWhenDrawn({
        drawn: () => searchTextOf(controller.getState().filter) === next,
        text: () => messages.searchResults(resultCount(controller)),
      });
      controller.setFilter(searched);
    }
    // A controlled filter may not take the search, and draws nothing new:
    // drawing the box again puts the filter's text back in it.
    redraw();
  }

  return (
    <div className="gridkit-toolbar-search" data-gridkit-toolbar-item={itemKey}>
      <FormsScope locale={locale}>
        <SearchInput
          id={id}
          controlProps={dataAttributes}
          aria-label={messages.searchLabel}
          placeholder={messages.searchPlaceholder}
          value={applied === "" ? null : applied}
          debounce={SEARCH_DELAY_MS}
          onChange={(event) => {
            apply(event.value ?? "");
          }}
        />
      </FormsScope>
    </div>
  );
}
