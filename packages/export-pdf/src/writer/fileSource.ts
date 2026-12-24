import { fetchBytes, type StopSignal } from "../platform";

type FileData = Uint8Array | ArrayBuffer;

/**
 * A file the app supplies: its address, as a string or anything with an
 * `href` such as a `URL`; its bytes; or a function that gives the bytes.
 */
export type PdfFileSource =
  | string
  | { readonly href: string }
  | FileData
  | (() => FileData | Promise<FileData>);

/** The address a source is fetched from, or `undefined` if it is not. */
export function addressOf(source: PdfFileSource): string | undefined {
  if (typeof source === "string") return source;
  return typeof source === "object" && "href" in source
    ? source.href
    : undefined;
}

/** What two sources of the same file have in common: a key for a `Map`. */
export function sourceKey(source: PdfFileSource): unknown {
  return addressOf(source) ?? source;
}

/**
 * The bytes of a source. Rejects with whatever kept them from loading.
 * `signal` ends a fetch, and an app's function cannot be told to stop.
 */
export async function readFileSource(
  source: PdfFileSource,
  signal: StopSignal,
): Promise<Uint8Array> {
  if (typeof source === "string") return fetchBytes(source, signal);
  if (typeof source === "function") return toBytes(await source());
  return "href" in source ? fetchBytes(source.href, signal) : toBytes(source);
}

function toBytes(data: FileData): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}
