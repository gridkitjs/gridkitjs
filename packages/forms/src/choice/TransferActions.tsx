import type { FormsMessages, OptionKey } from "@gridkitjs/forms-core";
import type { ReactNode } from "react";
import { classNames } from "../field/parts";
import {
  ChevronDownIcon,
  ChevronEndIcon,
  ChevronsEndIcon,
  ChevronsStartIcon,
  ChevronStartIcon,
  ChevronUpIcon,
} from "../text/parts";
import type { TransferSide } from "./TransferPane";

function ActionButton({
  label,
  kind,
  disabled,
  onPress,
  children,
}: {
  readonly label: string;
  readonly kind: string;
  readonly disabled: boolean;
  readonly onPress: (event: Event) => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={classNames("gridkit-forms-transfer-list-action", `is-${kind}`)}
      aria-label={label}
      title={label}
      disabled={disabled}
      // Safari focuses no button a press lands on, which would blur the
      // whole list between two moves; every browser focuses it here.
      onMouseDown={(event) => {
        event.preventDefault();
        event.currentTarget.focus();
      }}
      onClick={(event) => {
        onPress(event.nativeEvent);
      }}
    >
      {children}
    </button>
  );
}

/** What one list offers the buttons between the lists. */
export interface TransferMoveSource<K extends OptionKey> {
  /** The ticked keys that can move. */
  readonly ticked: readonly K[];
  /** The keys "Move all" moves: those the list shows that can move. */
  readonly all: readonly K[];
}

/** The four buttons between the lists. */
export function TransferMoveActions<K extends OptionKey>({
  strings,
  titles,
  interactive,
  room,
  available,
  chosen,
  onMove,
}: {
  readonly strings: FormsMessages;
  readonly titles: Readonly<Record<TransferSide, string>>;
  readonly interactive: boolean;
  /** Whether the chosen list has room for another option. */
  readonly room: boolean;
  readonly available: TransferMoveSource<K>;
  readonly chosen: TransferMoveSource<K>;
  readonly onMove: (
    from: TransferSide,
    keys: readonly K[],
    event: Event,
  ) => void;
}) {
  const toChosen = interactive && room;
  return (
    <div className="gridkit-forms-transfer-list-actions">
      <ActionButton
        kind="to-chosen"
        label={strings.moveSelected(titles.chosen)}
        disabled={!toChosen || available.ticked.length === 0}
        onPress={(event) => {
          onMove("available", available.ticked, event);
        }}
      >
        <ChevronEndIcon />
      </ActionButton>
      <ActionButton
        kind="all-to-chosen"
        label={strings.moveAll(titles.chosen)}
        disabled={!toChosen || available.all.length === 0}
        onPress={(event) => {
          onMove("available", available.all, event);
        }}
      >
        <ChevronsEndIcon />
      </ActionButton>
      <ActionButton
        kind="to-available"
        label={strings.moveSelected(titles.available)}
        disabled={!interactive || chosen.ticked.length === 0}
        onPress={(event) => {
          onMove("chosen", chosen.ticked, event);
        }}
      >
        <ChevronStartIcon />
      </ActionButton>
      <ActionButton
        kind="all-to-available"
        label={strings.moveAll(titles.available)}
        disabled={!interactive || chosen.all.length === 0}
        onPress={(event) => {
          onMove("chosen", chosen.all, event);
        }}
      >
        <ChevronsStartIcon />
      </ActionButton>
    </div>
  );
}

/** "Move up" and "Move down", under the chosen list. */
export function TransferOrderActions<K extends OptionKey>({
  strings,
  interactive,
  up,
  down,
  current,
  onReorder,
}: {
  readonly strings: FormsMessages;
  readonly interactive: boolean;
  /** The order each button would give; `current` itself when it moves nothing. */
  readonly up: readonly K[] | null;
  readonly down: readonly K[] | null;
  readonly current: readonly K[] | null;
  readonly onReorder: (next: readonly K[] | null, event: Event) => void;
}) {
  return (
    <div className="gridkit-forms-transfer-list-actions is-order">
      <ActionButton
        kind="up"
        label={strings.moveUp}
        disabled={!interactive || up === current}
        onPress={(event) => {
          onReorder(up, event);
        }}
      >
        <ChevronUpIcon />
      </ActionButton>
      <ActionButton
        kind="down"
        label={strings.moveDown}
        disabled={!interactive || down === current}
        onPress={(event) => {
          onReorder(down, event);
        }}
      >
        <ChevronDownIcon />
      </ActionButton>
    </div>
  );
}
