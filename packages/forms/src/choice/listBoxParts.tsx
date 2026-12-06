import {
  sameKey,
  type ChoiceOption,
  type HighlightChangeEvent,
} from "@gridkitjs/forms-core";
import type { ChoiceAnnouncer, ListboxActivation } from "@gridkitjs/forms-dom";
import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefCallback,
} from "react";
import type { Density } from "../settings";
import { ControlBox, SearchIcon } from "../text/parts";

/**
 * Tells `onHighlightChange` each new option made active, as the list
 * reports its active row.
 */
export function useHighlight<O extends ChoiceOption>(
  onHighlightChange:
    ((event: HighlightChangeEvent<O, Event>) => void) | undefined,
) {
  const highlighted = useRef<O | null>(null);
  return (option: O | null, by: ListboxActivation): void => {
    const previousOption = highlighted.current;
    if (
      option === previousOption ||
      (option !== null &&
        previousOption !== null &&
        sameKey(option.value, previousOption.value))
    ) {
      return;
    }
    highlighted.current = option;
    onHighlightChange?.({
      option,
      previousOption,
      by: by === "list" ? "typing" : by,
      nativeEvent: null,
    });
  };
}

/**
 * Announces each query the list settles on once, with how many options
 * it shows; `null` while a source is still answering.
 */
export function useSettledAnnouncement(
  settled: string | null,
  count: number,
  announcer: () => ChoiceAnnouncer | null,
): void {
  const announced = useRef("");
  useLayoutEffect(() => {
    if (settled === null || settled === announced.current) {
      return;
    }
    announced.current = settled;
    if (settled !== "") {
      announcer()?.results(settled, count);
    }
  }, [settled, count, announcer]);
}

/** A list box's search box: the shared control box around a search input. */
export function ListBoxSearch({
  id,
  listId,
  setControl,
  query,
  placeholder,
  clearLabel,
  disabled,
  loading,
  density,
  onClear,
  onKeyDown,
  onText,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: {
  readonly id: string;
  readonly listId: string;
  readonly setControl: RefCallback<HTMLElement>;
  readonly query: string;
  readonly placeholder: string;
  readonly clearLabel: string;
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly density: Density;
  readonly onClear: (event: ReactMouseEvent) => void;
  readonly onKeyDown: (event: ReactKeyboardEvent) => void;
  /** The search text changed, for a list that holds its query itself. */
  readonly onText?: ((text: string) => void) | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby": string | undefined;
}) {
  return (
    <ControlBox
      className="gridkit-forms-list-box-search"
      severity={null}
      disabled={disabled}
      readOnly={false}
      loading={loading}
      density={density}
      start={
        <span className="gridkit-forms-list-box-search-icon" aria-hidden="true">
          <SearchIcon />
        </span>
      }
      prefix={undefined}
      prefixId={`${id}-prefix`}
      suffix={undefined}
      suffixId={`${id}-suffix`}
      clear={query !== "" && !disabled ? { label: clearLabel, onClear } : null}
    >
      <input
        ref={setControl}
        id={id}
        type="search"
        className="gridkit-forms-list-box-search-control"
        placeholder={placeholder}
        autoComplete="off"
        disabled={disabled}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        onKeyDown={onKeyDown}
        onChange={
          onText === undefined
            ? undefined
            : (event) => {
                onText(event.currentTarget.value);
              }
        }
      />
    </ControlBox>
  );
}
