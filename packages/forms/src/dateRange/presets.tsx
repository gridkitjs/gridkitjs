import {
  datePresetLabel,
  type ChoiceOption,
  type DatePreset,
  type FormsMessages,
  type OptionMatch,
  type OptionRow,
  type PopupOpenChange,
} from "@gridkitjs/forms-core";
import type { AttachedListbox } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { OptionList, type ActionState } from "../choice/OptionList";
import type { PickerContext, SegmentedPicker } from "../picker/useFieldPicker";
import { ChevronDownIcon } from "../text/parts";

const NO_MATCHES: ReadonlyMap<ChoiceOption<string>, OptionMatch> = new Map<
  ChoiceOption<string>,
  OptionMatch
>();
const NOT_DISABLED = (): boolean => false;
const NO_ACTION_STATE = (): ActionState => ({
  label: "",
  checked: null,
  busy: false,
  disabled: true,
});

/** The row of a preset list that `focus` and the popup start on: the chosen preset, else the first. */
export function presetFocus(panel: HTMLElement): HTMLElement | null {
  return panel.querySelector<HTMLElement>(
    '.gridkit-forms-preset[tabindex="0"]',
  );
}

/**
 * A range input's presets as a list always in view (an `OptionList` in
 * `"roving"` mode): each named by its label or its rule's, the one equal
 * to the value marked chosen (`aria-selected`, `is-selected`). Enter,
 * Space or a click chooses one.
 */
function PresetList<V>({
  id,
  presets,
  value,
  same,
  strings,
  locale,
  onChoose,
}: {
  readonly id: string;
  readonly presets: readonly DatePreset<V>[];
  readonly value: V | null;
  /** Whether the value is a preset's: rules by value, fixed ends by `sameRange`. */
  readonly same: (value: V, preset: V) => boolean;
  readonly strings: FormsMessages;
  readonly locale: Intl.LocalesArgument;
  readonly onChoose: (preset: DatePreset<V>, nativeEvent: Event) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const listbox = useRef<AttachedListbox | null>(null);
  const setListbox = useCallback((attached: AttachedListbox | null) => {
    listbox.current = attached;
  }, []);
  const rows = useMemo(
    () =>
      presets.map((preset, position): OptionRow<ChoiceOption<string>> => ({
        kind: "option",
        option: { value: preset.id, label: datePresetLabel(preset, strings) },
        group: null,
        position,
      })),
    [presets, strings],
  );
  const chosenId =
    value === null
      ? null
      : (presets.find((preset) => same(value, preset.value))?.id ?? null);
  const isSelected = useCallback(
    (option: ChoiceOption<string>) => option.value === chosenId,
    [chosenId],
  );
  return (
    <div
      className="gridkit-forms-presets"
      // A list always in view leaves Enter to a form around it; in a
      // popup there is none, and Enter chooses as in any menu.
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (
          event.key === "Enter" &&
          listbox.current?.chooseActive(event.nativeEvent) === true
        ) {
          event.preventDefault();
        }
      }}
    >
      <OptionList
        id={`${id}-presets`}
        rows={rows}
        matches={NO_MATCHES}
        query=""
        isSelected={isSelected}
        isDisabled={NOT_DISABLED}
        describeAction={NO_ACTION_STATE}
        multiple={false}
        stale={false}
        busy={false}
        setSize={null}
        onNearEnd={undefined}
        active={active}
        columns={undefined}
        renderOption={undefined}
        optionClass={() => "gridkit-forms-preset"}
        virtualize={false}
        locale={locale}
        disabledOptions="skip"
        typeahead
        focus="roving"
        aria-label={strings.presetsLabel}
        aria-labelledby={undefined}
        onListbox={setListbox}
        onActiveChange={setActive}
        onChoose={(index, _choice, nativeEvent) => {
          const preset = presets[index];
          if (preset !== undefined) {
            onChoose(preset, nativeEvent);
          }
        }}
      />
    </div>
  );
}

/** What a range input's presets need. */
export interface RangePresetsOptions<V> {
  readonly presets: readonly DatePreset<V>[];
  readonly same: (value: V, preset: V) => boolean;
  readonly strings: FormsMessages;
  readonly locale: Intl.LocalesArgument;
  /** The presets' own popup opened or closed, where there is no other picker. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
}

/** The preset list a picker's popup draws, each choice picked whole with `source` `"preset"` and closing the popup. */
function presetContent<V>(
  { presets, same, strings, locale }: RangePresetsOptions<V>,
  context: PickerContext<V>,
): ReactNode {
  return (
    <PresetList
      id={context.id}
      presets={presets}
      value={context.value}
      same={same}
      strings={strings}
      locale={locale}
      onChoose={(preset, nativeEvent) => {
        context.pick(preset.value, nativeEvent, "preset");
        context.close("picker");
      }}
    />
  );
}

/**
 * A range input's picker with its presets: `picker`'s popup with the
 * preset list before its content, or with no `picker`, a presets button
 * in the box (named "Presets") whose popup holds the list alone. Without
 * presets, `picker` as it is.
 */
export function withPresets<V>(
  picker: SegmentedPicker<V> | undefined,
  options: RangePresetsOptions<V>,
): SegmentedPicker<V> | undefined {
  if (options.presets.length === 0) {
    return picker;
  }
  if (picker !== undefined) {
    return {
      ...picker,
      content: (context) => (
        <>
          {presetContent(options, context)}
          {picker.content(context)}
        </>
      ),
    };
  }
  return {
    label: options.strings.presetsLabel,
    icon: <ChevronDownIcon />,
    buttonClassName: "gridkit-forms-presets-button",
    popupClassName: "gridkit-forms-presets-popup",
    onOpenChange: options.onOpenChange,
    initialFocus: presetFocus,
    content: (context) => presetContent(options, context),
  };
}
