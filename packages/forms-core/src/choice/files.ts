import { localeKey } from "../localeKey";
import type { FormsMessages } from "../messages/formsMessages";
import type { Validator } from "../validation/validators";

/** What the file checks read of a file; a browser's `File` has all of it. */
export interface FileFacts {
  readonly name: string;
  /** In bytes. */
  readonly size: number;
  /** The MIME type, `""` when the browser does not know it. */
  readonly type: string;
}

/** The limits a file input checks each file against. */
export interface FileLimits {
  /** The native `accept` syntax: extensions and MIME types, `".pdf, image/*"`. */
  readonly accept?: string | undefined;
  /** The largest size, in bytes. */
  readonly maxSize?: number | undefined;
  /**
   * The smallest size, in bytes. Without it, a file of 0 bytes is refused
   * as empty; `0` accepts one.
   */
  readonly minSize?: number | undefined;
}

/**
 * Why a file input turns a file down: not an accepted type, too large or
 * too small, empty, or one more than it holds.
 */
export type FileProblem = "type" | "size" | "empty" | "count";

/** The entries of an `accept` attribute, trimmed and lowercased; none accepts all. */
function acceptEntries(accept: string | undefined): string[] {
  return (accept ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== "");
}

/**
 * Whether `file` matches `accept`, read as the native attribute: an entry
 * starting with `.` matches the end of the name, `image/*` every type under
 * `image/`, anything else the exact type. An empty or missing `accept`
 * matches every file. A drop or a paste ignores the attribute, so a file
 * input checks with this.
 */
export function acceptsFile(
  accept: string | undefined,
  file: Pick<FileFacts, "name" | "type">,
): boolean {
  const entries = acceptEntries(accept);
  if (entries.length === 0) {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return entries.some((entry) => {
    if (entry.startsWith(".")) {
      return name.endsWith(entry);
    }
    if (entry.endsWith("/*")) {
      return type.startsWith(entry.slice(0, -1));
    }
    return type === entry;
  });
}

/**
 * The first of `limits` that `file` breaks, or `null` when it passes: its
 * type, then an empty file (unless `minSize` is `0`), then its size.
 */
export function checkFile(
  file: FileFacts,
  limits: FileLimits,
): Exclude<FileProblem, "count"> | null {
  if (!acceptsFile(limits.accept, file)) {
    return "type";
  }
  const { minSize, maxSize } = limits;
  if (file.size === 0 && minSize !== 0) {
    return "empty";
  }
  if (
    (minSize !== undefined && file.size < minSize) ||
    (maxSize !== undefined && file.size > maxSize)
  ) {
    return "size";
  }
  return null;
}

const SIZE_UNITS = [
  "kilobyte",
  "megabyte",
  "gigabyte",
  "terabyte",
  "petabyte",
] as const;

const sizeFormats = new Map<string, Intl.NumberFormat>();

function sizeFormat(
  locale: Intl.LocalesArgument,
  unit: string,
  digits: number,
): Intl.NumberFormat {
  const key = `${localeKey(locale)}|${unit}|${String(digits)}`;
  let format = sizeFormats.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "short",
      maximumFractionDigits: digits,
    });
    sizeFormats.set(key, format);
  }
  return format;
}

/**
 * `bytes` as a size in `locale`, in decimal units ("1.2 MB", "350 kB"):
 * one decimal below 10 of a unit, none above.
 */
export function formatFileSize(
  bytes: number,
  locale: Intl.LocalesArgument,
): string {
  let size = bytes;
  let unit = "byte";
  for (const next of SIZE_UNITS) {
    if (size < 1000) {
      break;
    }
    size /= 1000;
    unit = next;
  }
  return sizeFormat(locale, unit, unit !== "byte" && size < 10 ? 1 : 0).format(
    size,
  );
}

/**
 * How an entry of `accept` reads in a hint: an extension or a type's last
 * part in capitals (`.pdf` and `application/pdf` are "PDF", `image/svg+xml`
 * "SVG"), and `image/*` as `fileKind("image")`.
 */
function typeName(entry: string, messages: FormsMessages): string {
  if (entry.startsWith(".")) {
    return entry.slice(1).toUpperCase();
  }
  const [kind = entry, subtype = ""] = entry.split("/");
  if (subtype === "*" || subtype === "") {
    return messages.fileKind(kind);
  }
  const last = subtype.split(".").at(-1) ?? subtype;
  return (last.split("+")[0] ?? last).toUpperCase();
}

const typeLists = new Map<string, Intl.ListFormat>();

function typeList(locale: Intl.LocalesArgument): Intl.ListFormat {
  const key = localeKey(locale);
  let format = typeLists.get(key);
  if (format === undefined) {
    format = new Intl.ListFormat(locale, { type: "disjunction" });
    typeLists.set(key, format);
  }
  return format;
}

/** What `fileHint` and `fileRejectionMessage` read. */
export interface FileTextContext {
  readonly locale: Intl.LocalesArgument;
  readonly messages: FormsMessages;
}

/**
 * The hint under a file input's button, from its limits: "PDF or PNG, up
 * to 5 MB" (`messages.fileHint`), or `null` when it has neither an
 * `accept` nor a `maxSize`.
 */
export function fileHint(
  limits: Pick<FileLimits, "accept" | "maxSize">,
  { locale, messages }: FileTextContext,
): string | null {
  const names = [
    ...new Set(
      acceptEntries(limits.accept).map((entry) => typeName(entry, messages)),
    ),
  ];
  const types = names.length === 0 ? null : typeList(locale).format(names);
  const size =
    limits.maxSize === undefined
      ? null
      : formatFileSize(limits.maxSize, locale);
  return types === null && size === null
    ? null
    : messages.fileHint(types, size);
}

/**
 * Why `file` was turned down, for the field to show and announce: its
 * name with the limit it broke, or `messages.tooManyFiles(maxFiles)`.
 */
export function fileRejectionMessage(
  file: FileFacts,
  problem: FileProblem,
  limits: FileLimits & { readonly maxFiles?: number | undefined },
  { locale, messages }: FileTextContext,
): string {
  switch (problem) {
    case "type":
      return messages.fileType(file.name);
    case "empty":
      return messages.fileEmpty(file.name);
    case "count":
      return messages.tooManyFiles(limits.maxFiles ?? 1);
    case "size":
      return limits.minSize !== undefined && file.size < limits.minSize
        ? messages.fileTooSmall(
            file.name,
            formatFileSize(limits.minSize, locale),
          )
        : messages.fileTooLarge(
            file.name,
            formatFileSize(limits.maxSize ?? file.size, locale),
          );
  }
}

/** An empty file input is `messages.requiredFile`. */
export function requiredFileRule<T>(): Validator<readonly T[]> {
  return (value, { messages }) =>
    value === null ? { text: messages.requiredFile, code: "required" } : null;
}

/**
 * More than `max` files is `messages.tooManyFiles`: a value the app gave,
 * since a file input turns down the files past it as they are added.
 */
export function maxFilesRule<T>(max: number): Validator<readonly T[]> {
  return (value, { messages }) =>
    value !== null && value.length > max
      ? { text: messages.tooManyFiles(max), code: "tooManyFiles" }
      : null;
}
