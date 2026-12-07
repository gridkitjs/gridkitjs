import type {
  FieldMessage,
  FileLimits,
  Validator,
} from "@gridkitjs/forms-core";
import {
  createLiveAnnouncer,
  writeInputFiles,
  type FileArrival,
  type LiveAnnouncer,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from "react";
import { useFieldContext } from "../field/fieldContext";
import { useInputSettings } from "../useFieldInput";
import {
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
} from "../choice/useChoiceField";
import {
  addFiles,
  fileKind,
  filesValue,
  fileValidators,
  itemName,
  type FileDetails,
  type FileItem,
  type FileRejection,
  type FileValue,
} from "./fileInputModel";
import type { FileRejectEvent } from "./fileInputProps";

/** What `useFileInputField` reads, on every render. */
export interface FileInputFieldProps {
  /** The props the field reads, but for its validators and replies; `name` is `existingName`. */
  readonly field: Omit<
    ChoiceFieldProps<FileValue, FileDetails>,
    "validators" | "notices" | "replies" | "commitOnLeave"
  >;
  readonly multiple: boolean;
  readonly limits: FileLimits & { readonly maxFiles?: number | undefined };
  readonly validate:
    Validator<FileValue> | readonly Validator<FileValue>[] | undefined;
  readonly onReject: ((event: FileRejectEvent) => void) | undefined;
}

/** What `useFileInputField` gives the input. */
export interface FileInputField {
  readonly choice: ChoiceField<FileValue, FileDetails>;
  /** The items held, `[]` for none. */
  readonly items: readonly FileItem[];
  /** The ref of the native file input, which holds the files and the errors. */
  readonly setNative: RefCallback<HTMLInputElement>;
  /** The ref of the root, where the live region goes. */
  readonly setRoot: RefCallback<HTMLElement>;
  readonly root: HTMLElement | null;
  /** Offers files to the input, as `how` brought them. */
  readonly add: (
    files: readonly File[],
    how: "picker" | FileArrival,
    nativeEvent: Event | null,
  ) => void;
  /** Takes `item` out of the value (`source` `"remove"`). */
  readonly remove: (item: FileItem, nativeEvent: Event | null) => void;
  /** The hidden inputs carrying `existingName`. */
  readonly hiddenInputs: ReactNode;
}

const NO_ITEMS: readonly FileItem[] = [];
const NO_REJECTIONS: readonly FileRejection[] = [];

/**
 * The rejections of the action under way, which the details read as it
 * changes the value: `during` holds them while `change` runs.
 */
function usePendingRejections(): {
  readonly read: () => readonly FileRejection[];
  readonly during: (
    rejections: readonly FileRejection[],
    change: () => void,
  ) => void;
} {
  const pending = useRef<readonly FileRejection[]>(NO_REJECTIONS);
  const read = useCallback(() => pending.current, []);
  const during = useCallback(
    (rejections: readonly FileRejection[], change: () => void) => {
      pending.current = rejections;
      try {
        change();
      } finally {
        pending.current = NO_REJECTIONS;
      }
    },
    [],
  );
  return { read, during };
}

/**
 * A file input bound to its field through `useChoiceField`: its items are
 * the value, every add or removal commits at once, and the native file
 * input carries the field's errors and its form's reset (forms-dom's
 * validity carrier and form reset) and holds the value's files, written
 * after every change, so a plain form submits them. A file turned down as
 * it is added never joins the value: its reason shows at once, as an
 * answer to what the user just did, until the next add or removal, and is
 * announced with the files added.
 */
export function useFileInputField({
  field,
  multiple,
  limits,
  validate,
  onReject,
}: FileInputFieldProps): FileInputField {
  const settings = useInputSettings(field);
  const { locale, messages } = settings;
  const context = useFieldContext();
  const needsValue = field.required === true || context?.required === true;

  const pending = usePendingRejections();
  const kind = useMemo(
    () => fileKind(locale, pending.read),
    [locale, pending.read],
  );
  const validators = useMemo(
    () => fileValidators({ needsValue, maxFiles: limits.maxFiles, validate }),
    [needsValue, limits.maxFiles, validate],
  );
  const [rejections, setRejections] =
    useState<readonly FileRejection[]>(NO_REJECTIONS);
  const replies = useMemo(
    (): readonly FieldMessage[] =>
      rejections.map((rejection) => ({
        severity: "error",
        text: rejection.message,
        code: "fileRejected",
        source: "validate",
      })),
    [rejections],
  );
  const choice = useChoiceField(
    { ...field, validators, replies, commitOnLeave: false },
    kind,
    false,
    undefined,
  );
  const { controller, setCarrier } = choice;
  const items = choice.state.value ?? NO_ITEMS;

  const keyPrefix = useId();
  const keyCount = useRef(0);
  const newKey = useCallback(() => {
    keyCount.current += 1;
    return `${keyPrefix}file${String(keyCount.current)}`;
  }, [keyPrefix]);

  const [native, setNativeElement] = useState<HTMLInputElement | null>(null);
  const setNative = useCallback<RefCallback<HTMLInputElement>>(
    (element) => {
      setNativeElement(element);
      setCarrier(element);
      return () => {
        setNativeElement(null);
        setCarrier(null);
      };
    },
    [setCarrier],
  );
  const writeFiles = useCallback(() => {
    if (native !== null) {
      writeInputFiles(
        native,
        (controller.getState().value ?? []).flatMap((item) =>
          item.kind === "file" ? [item.file] : [],
        ),
      );
    }
  }, [native, controller]);
  useLayoutEffect(() => {
    writeFiles();
  }, [writeFiles, items]);

  const [root, setRoot] = useState<HTMLElement | null>(null);
  const announcer = useRef<LiveAnnouncer | null>(null);
  useLayoutEffect(() => {
    if (root === null) {
      return undefined;
    }
    const created = createLiveAnnouncer(root);
    announcer.current = created;
    return () => {
      announcer.current = null;
      created.destroy();
    };
  }, [root]);

  const editable = !choice.readOnly && !choice.disabled;

  const add: FileInputField["add"] = (files, how, nativeEvent) => {
    if (!editable) {
      writeFiles();
      return;
    }
    const held = controller.getState().value ?? NO_ITEMS;
    const added = addFiles({
      held,
      files,
      multiple,
      limits,
      newKey,
      context: { locale, messages },
    });
    setRejections(added.rejected);
    const newItems = added.items.filter((item) => !held.includes(item));
    if (added.items !== held) {
      pending.during(added.rejected, () => {
        controller.pick(filesValue(added.items), how, how, nativeEvent);
      });
    }
    // The dialog's choice replaced the native input's files; put the value's back.
    writeFiles();
    if (added.rejected.length > 0) {
      onReject?.({ rejections: added.rejected });
    }
    const said = [
      ...(newItems.length > 0 ? [messages.filesAdded(newItems.length)] : []),
      ...added.rejected.map((rejection) => rejection.message),
    ];
    if (said.length > 0) {
      announcer.current?.announce(said.join(" "));
    }
  };

  const remove: FileInputField["remove"] = (item, nativeEvent) => {
    if (!editable) {
      return;
    }
    const held = controller.getState().value ?? NO_ITEMS;
    setRejections(NO_REJECTIONS);
    controller.pick(
      filesValue(held.filter((each) => each.key !== item.key)),
      "remove",
      "remove",
      nativeEvent,
    );
    announcer.current?.announce(messages.fileRemoved(itemName(item)));
  };

  return {
    choice,
    items,
    setNative,
    setRoot,
    root,
    add,
    remove,
    hiddenInputs: choice.hiddenInputs,
  };
}
