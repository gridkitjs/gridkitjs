import {
  checkFile,
  fileRejectionMessage,
  maxFilesRule,
  parsed,
  requiredFileRule,
  type FileLimits,
  type FileProblem,
  type FileTextContext,
  type Validator,
} from "@gridkitjs/forms-core";
import { validatorsOf } from "../useFieldInput";
import { listFormat } from "../choice/selectModel";
import type { ChoiceKind } from "../choice/useChoiceField";

/**
 * One item of a file input's value: a file chosen, dropped or pasted, or
 * a file uploaded earlier that the app hands back so an edit form shows
 * it. `key` names the item for `status` and removal: the input gives each
 * new file one, stable for as long as it is in the value.
 */
export type FileItem =
  | { readonly kind: "file"; readonly key: string; readonly file: File }
  | {
      readonly kind: "existing";
      readonly key: string;
      readonly name: string;
      /** In bytes. */
      readonly size?: number | undefined;
      /** The MIME type, which picks the icon. */
      readonly type?: string | undefined;
      /** Where the file can be opened: its name links there. */
      readonly url?: string | undefined;
      /** An image of it drawn in the list. */
      readonly previewUrl?: string | undefined;
    };

/** What the app reports about an item while it uploads it. */
export type FileStatus =
  | {
      readonly kind: "uploading";
      /** From 0 to 1; `null` while it is not known. */
      readonly progress: number | null;
    }
  | { readonly kind: "uploaded" }
  | {
      readonly kind: "failed";
      readonly message: string;
      /** Draws a "Try again" button beside the message, which calls it. */
      readonly retry?: (() => void) | undefined;
    };

/** A file the input turned down as it was added, and why. */
export interface FileRejection {
  readonly file: File;
  readonly reason: FileProblem;
  readonly message: string;
}

/** What a file input adds to every event it fires. */
export interface FileDetails {
  /** Items in the value now and not before, in the value's order. */
  readonly added: readonly FileItem[];
  /** Items in the value before and not now, in the previous value's order. */
  readonly removed: readonly FileItem[];
  /** The files the change's action turned down; empty for any other change. */
  readonly rejected: readonly FileRejection[];
}

export type FileValue = readonly FileItem[];

/** The item's name: its file's, or the one the app gave. */
export function itemName(item: FileItem): string {
  return item.kind === "file" ? item.file.name : item.name;
}

/** The item's size in bytes, when known. */
export function itemSize(item: FileItem): number | undefined {
  return item.kind === "file" ? item.file.size : item.size;
}

/** The item's MIME type, `""` when not known. */
export function itemType(item: FileItem): string {
  return item.kind === "file" ? item.file.type : (item.type ?? "");
}

/** A list of items as a value: `null` when it holds none. */
export function filesValue(items: readonly FileItem[]): FileValue | null {
  return items.length === 0 ? null : items;
}

function sameItems(a: FileValue, b: FileValue): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/** The items of `from` whose key is not in `to`, in `from`'s order. */
function missingItems(
  from: FileValue | null,
  to: FileValue | null,
): FileItem[] {
  const keys = new Set((to ?? []).map((item) => item.key));
  return (from ?? []).filter((item) => !keys.has(item.key));
}

/**
 * A file input's `ChoiceKind`: its names joined as a list for its text,
 * no text ever read as a value, its details, and the keys of the
 * `existing` items it submits under `existingName` (the files themselves
 * go through the native file input).
 */
export function fileKind(
  locale: Intl.LocalesArgument,
  rejected: () => readonly FileRejection[],
): ChoiceKind<FileValue, FileDetails> {
  return {
    defaultFormat: (value) =>
      listFormat(locale).format((value ?? []).map(itemName)),
    defaultParse: (_text, current) => parsed(current),
    details: (current, previous) => ({
      added: missingItems(current.value, previous.value),
      removed: missingItems(previous.value, current.value),
      rejected: rejected(),
    }),
    submitted: (value) =>
      (value ?? [])
        .filter((item) => item.kind === "existing")
        .map((item) => item.key),
    equals: sameItems,
  };
}

/** What a file input validates: a file when required, the count, and the app's rules. */
export function fileValidators({
  needsValue,
  maxFiles,
  validate,
}: {
  readonly needsValue: boolean;
  readonly maxFiles: number | undefined;
  readonly validate:
    Validator<FileValue> | readonly Validator<FileValue>[] | undefined;
}): readonly Validator<FileValue>[] {
  return [
    ...(needsValue ? [requiredFileRule<FileItem>()] : []),
    ...(maxFiles === undefined ? [] : [maxFilesRule<FileItem>(maxFiles)]),
    ...validatorsOf(validate),
  ];
}

/** Whether two files are the same one added twice: equal in name, size and time. */
function sameFile(a: File, b: File): boolean {
  return (
    a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
  );
}

/** What adding files to a file input gives. */
export interface AddedFiles {
  /** The value after the files accepted are added; the held one when none is. */
  readonly items: readonly FileItem[];
  readonly rejected: readonly FileRejection[];
}

/**
 * The value after `files` are offered to a file input holding `held`:
 * each is checked against `limits`, one already held (same name, size and
 * time) is skipped, and those past `maxFiles` (one, without `multiple`)
 * are turned down. With one file, an accepted file replaces the one held.
 */
export function addFiles({
  held,
  files,
  multiple,
  limits,
  newKey,
  context,
}: {
  readonly held: readonly FileItem[];
  readonly files: readonly File[];
  readonly multiple: boolean;
  readonly limits: FileLimits & { readonly maxFiles?: number | undefined };
  readonly newKey: () => string;
  readonly context: FileTextContext;
}): AddedFiles {
  const kept = multiple ? [...held] : [];
  const room = multiple ? (limits.maxFiles ?? Infinity) : 1;
  const accepted: FileItem[] = [];
  const rejected: FileRejection[] = [];
  const reject = (file: File, reason: FileProblem) => {
    rejected.push({
      file,
      reason,
      message: fileRejectionMessage(file, reason, limits, context),
    });
  };
  for (const file of files) {
    const problem = checkFile(file, limits);
    if (problem !== null) {
      reject(file, problem);
    } else if (
      [...held, ...accepted].some(
        (item) => item.kind === "file" && sameFile(item.file, file),
      )
    ) {
      continue;
    } else if (kept.length + accepted.length >= room) {
      reject(file, "count");
    } else {
      accepted.push({ kind: "file", key: newKey(), file });
    }
  }
  return {
    items: accepted.length === 0 ? held : [...kept, ...accepted],
    rejected,
  };
}
