import type { FormsMessages, KeyLookup } from "@gridkitjs/forms-core";
import {
  attachOverflowCount,
  attachRovingFocus,
  writingDirection,
} from "@gridkitjs/forms-dom";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { classNames } from "../field/parts";
import { ClearIcon, keepFocus } from "../text/parts";

/** One chosen option as a chip. */
export interface Chip {
  /** The option's key as text: what tells chips apart. */
  readonly id: string;
  readonly label: string;
  /** What is known of its option: a stand-in reads as its key. */
  readonly lookup: KeyLookup<unknown>["kind"];
  /** The user may remove it: not a chosen disabled option. */
  readonly removable: boolean;
  /** A tag kept though `validateTag` refuses it, marked and read as not valid. */
  readonly invalid?: boolean | undefined;
  /** Drawn after the label: a lookup's record description. */
  readonly description?: ReactNode;
}

/** What the input asks of its chips. */
export interface ChipListHandle {
  /** Focuses the last chip's remove button; false when no chip has one. */
  readonly focusLast: () => boolean;
}

const REMOVE = ".gridkit-forms-chip-remove";

/**
 * The chosen options of a choice input with several values, as a
 * `role="list"` of chips beside its control. While the field is not
 * focused (`collapsed`) they keep to one line: the chips that fit, as
 * forms-dom's `attachOverflowCount` measures them (at most `maxChips`),
 * then "+3"; the others stay in the page, out of the line, so they can
 * still be measured. Focused, they wrap and all show.
 *
 * Each chip's remove button is out of the tab order: the combobox hands
 * focus to the last one (`focusLast`), and forms-dom's `attachRovingFocus`
 * moves it along with ← and →; → past the last chip and Escape go back to
 * the control (`onExit`), and Backspace or Delete removes the chip,
 * focusing the next one or the control.
 */
export function ChipList({
  chips,
  label,
  collapsed,
  maxChips,
  readOnly,
  strings,
  onRemove,
  onExit,
  onPress,
  handle,
}: {
  readonly chips: readonly Chip[];
  /** The list's name: "Chosen", or a tag input's "Entries". */
  readonly label: string;
  readonly collapsed: boolean;
  readonly maxChips: number | undefined;
  readonly readOnly: boolean;
  readonly strings: FormsMessages;
  readonly onRemove: (chip: Chip, nativeEvent: Event) => void;
  readonly onExit: () => void;
  /** A press on the chips but not on a remove button: as a press on the control. */
  readonly onPress: (event: ReactMouseEvent) => void;
  readonly handle: Ref<ChipListHandle>;
}) {
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(chips.length);
  const latest = useRef({ chips, onRemove, onExit });
  useLayoutEffect(() => {
    latest.current = { chips, onRemove, onExit };
  });

  useLayoutEffect(() => {
    if (list === null) {
      return undefined;
    }
    return attachOverflowCount(list, {
      items: ".gridkit-forms-chip",
      reserve: ".gridkit-forms-chips-more",
      onCount: setFit,
    }).detach;
  }, [list]);

  const roving = useRef<ReturnType<typeof attachRovingFocus> | null>(null);
  useLayoutEffect(() => {
    if (list === null) {
      return undefined;
    }
    const buttons = (): HTMLElement[] =>
      Array.from(list.querySelectorAll<HTMLElement>(REMOVE));
    const attached = attachRovingFocus(list, {
      items: REMOVE,
      orientation: "horizontal",
      wrap: false,
      tabStop: false,
      onKey: (item, event) => {
        const all = buttons();
        const index = all.indexOf(item);
        const forward =
          writingDirection(list) === "rtl" ? "ArrowLeft" : "ArrowRight";
        if (event.key === "Escape" || event.key === forward) {
          event.preventDefault();
          latest.current.onExit();
          return;
        }
        if (event.key !== "Backspace" && event.key !== "Delete") {
          return;
        }
        event.preventDefault();
        const chip = latest.current.chips.find(
          (candidate) => candidate.id === item.dataset.gridkitFormsChip,
        );
        if (chip === undefined) {
          return;
        }
        const next = all[index + 1] ?? all[index - 1];
        if (next === undefined) {
          latest.current.onExit();
        } else {
          attached.focusItem(next);
        }
        latest.current.onRemove(chip, event);
      },
    });
    roving.current = attached;
    return () => {
      roving.current = null;
      attached.detach();
    };
  }, [list]);

  useImperativeHandle(
    handle,
    () => ({
      focusLast: () => {
        const last = list?.querySelectorAll<HTMLElement>(REMOVE);
        const button = last?.[last.length - 1];
        if (button === undefined || roving.current === null) {
          return false;
        }
        roving.current.focusItem(button);
        return true;
      },
    }),
    [list],
  );

  const shown = collapsed
    ? Math.min(maxChips ?? chips.length, Math.max(fit, 1), chips.length)
    : chips.length;
  const hidden = chips.length - shown;

  return (
    <div
      ref={setList}
      className={classNames("gridkit-forms-chips", collapsed && "is-collapsed")}
      role="list"
      aria-label={label}
      onMouseDown={(event) => {
        if (
          !(event.target instanceof Element) ||
          event.target.closest(REMOVE) === null
        ) {
          onPress(event);
        }
      }}
    >
      {chips.map((chip, index) => (
        <div
          key={chip.id}
          className={classNames(
            "gridkit-forms-chip",
            !chip.removable && "is-disabled",
            chip.lookup === "missing" && "is-missing",
            chip.lookup === "resolving" && "is-resolving",
            chip.invalid === true && "is-invalid",
            index >= shown && "is-overflow",
          )}
          role="listitem"
        >
          <span className="gridkit-forms-chip-label">{chip.label}</span>
          {chip.description}
          {chip.invalid === true && (
            <span className="gridkit-forms-sr-only">{` (${strings.notValid})`}</span>
          )}
          {chip.removable && !readOnly && (
            <button
              type="button"
              className="gridkit-forms-chip-remove"
              tabIndex={-1}
              aria-label={strings.removeChoice(chip.label)}
              data-gridkit-forms-chip={chip.id}
              onMouseDown={keepFocus}
              onClick={(event) => {
                onRemove(chip, event.nativeEvent);
              }}
            >
              <ClearIcon />
            </button>
          )}
        </div>
      ))}
      {hidden > 0 && (
        <div className="gridkit-forms-chips-more" role="listitem">
          <span aria-hidden="true">{strings.moreChosen(hidden)}</span>
          <span className="gridkit-forms-sr-only">
            {strings.moreChosenLabel(hidden)}
          </span>
        </div>
      )}
    </div>
  );
}
