/**
 * What the writer takes from the runtime it runs in. Each global is declared
 * here, as narrowly as it is used, rather than taken from a `lib`, which
 * would bring the whole DOM (or Node) along with it: browsers, workers and
 * Node 22 all have every one of them, but for those that may be `undefined`.
 */
declare const CompressionStream: new (format: "deflate") => ByteTransform;
declare const DecompressionStream: new (format: "deflate") => ByteTransform;
declare const MessageChannel:
  (new () => { readonly port1: Port; readonly port2: Port }) | undefined;
declare const AbortController: new () => {
  readonly signal: StopSignal;
  readonly abort: (reason?: unknown) => void;
};
declare const fetch: (
  address: string,
  options: { readonly signal: StopSignal },
) => Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly statusText: string;
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
}>;
/** Where a page or worker is, and missing on a server. */
declare const location: object | undefined;
declare const setTimeout: (callback: () => void, delay: number) => unknown;
/** Node's own. */
declare const setImmediate: ((callback: () => void) => unknown) | undefined;
declare const performance: { readonly now: () => number };
declare const TextEncoder: new () => {
  readonly encode: (text: string) => Uint8Array;
};
declare const URL: new (address: string) => Address;
declare const console: { readonly warn: (message: string) => void };

interface ByteTransform {
  readonly readable: { readonly getReader: () => ByteReader };
  readonly writable: { readonly getWriter: () => ByteWriter };
}

interface ByteReader {
  readonly read: () => Promise<
    | { readonly done: false; readonly value: Uint8Array }
    | { readonly done: true; readonly value?: undefined }
  >;
  readonly cancel: (reason: unknown) => Promise<void>;
}

interface ByteWriter {
  readonly write: (chunk: Uint8Array) => Promise<void>;
  readonly close: () => Promise<void>;
  readonly abort: (reason: unknown) => Promise<void>;
}

interface Port {
  onmessage: (() => void) | null;
  readonly postMessage: (message: null) => void;
  readonly close: () => void;
}

/** How long the writer works before it lets the page do something else. */
const SLICE_MS = 8;

/** How much a compression is fed between two chances to pause. */
const DEFLATE_PIECE = 64 * 1024;

/** The same for what is inflated, of which each byte makes many more. */
const INFLATE_PIECE = 16 * 1024;

const encoder = new TextEncoder();

/** `text` as UTF-8. */
export function encodeUtf8(text: string): Uint8Array {
  return encoder.encode(text);
}

/** Milliseconds on a clock that only goes forward. */
export function now(): number {
  return performance.now();
}

/** Tells the developer about something in a file that was still written. */
export function warn(message: string): void {
  console.warn(message);
}

/**
 * Says that work is to stop, and why: the part of an `AbortSignal` the writer
 * reads.
 */
export interface StopSignal {
  readonly aborted: boolean;
  readonly reason: unknown;
  readonly addEventListener: (type: "abort", listener: () => void) => void;
  readonly removeEventListener: (type: "abort", listener: () => void) => void;
}

/** Stops the work that was given its signal. */
export interface Stopper {
  /** A signal of the platform's own, as `fetch` takes no other. */
  readonly signal: StopSignal;
  /** Stops what still runs, and lets go of the signal it followed. */
  readonly stop: () => void;
}

/**
 * Calls `listener` with `signal`'s reason once it aborts, at once when it
 * already has. Returns what stops listening for that.
 */
function onAbort(
  signal: StopSignal,
  listener: (reason: unknown) => void,
): () => void {
  const abort = () => {
    listener(signal.reason);
  };
  if (signal.aborted) abort();
  else signal.addEventListener("abort", abort);
  return () => {
    signal.removeEventListener("abort", abort);
  };
}

/** A stopper that also stops, with the same reason, when `followed` aborts. */
export function createStopper(followed?: StopSignal): Stopper {
  const controller = new AbortController();
  const leave =
    followed &&
    onAbort(followed, (reason) => {
      controller.abort(reason);
    });
  return {
    signal: controller.signal,
    stop: () => {
      leave?.();
      controller.abort();
    },
  };
}

/**
 * What `work` gives, or a rejection with the signal's reason if that aborts
 * first, whatever becomes of `work` afterwards.
 */
export async function unlessAborted<Result>(
  work: Promise<Result>,
  signal: StopSignal,
): Promise<Result> {
  let leave: (() => void) | undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    leave = onAbort(signal, reject);
  });
  try {
    return await Promise.race([aborted, work]);
  } finally {
    leave?.();
  }
}

/** The bytes at an address. Rejects if it cannot be reached, or refuses. */
export async function fetchBytes(
  address: string,
  signal: StopSignal,
): Promise<Uint8Array> {
  const response = await fetch(address, { signal });
  if (!response.ok) {
    throw new Error(`${String(response.status)} ${response.statusText}`.trim());
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** A whole address, as the platform reads it. */
export interface Address {
  /** In lower case and with its colon: `"https:"`. */
  readonly protocol: string;
  /** All of it, in ASCII. */
  readonly href: string;
}

/**
 * Reads an address the way a browser does, which drops the white space that
 * could hide what it starts with. `undefined` for a relative one.
 */
export function parseAddress(address: string): Address | undefined {
  try {
    return new URL(address);
  } catch {
    return undefined;
  }
}

/** Whether an address can only be fetched from a page, and this is not one. */
export function needsPage(address: string): boolean {
  return typeof location === "undefined" && !/^https?:/i.test(address);
}

/**
 * Cuts long work into time slices, so that a page goes on drawing and
 * answering while an export runs.
 */
export interface Slicer {
  /**
   * Lets the host run once the current slice is used up, and does nothing
   * before that. Call it every few rows or pieces, not for every object:
   * each `await` costs a turn of the microtask queue either way. Rejects
   * with the signal's reason once the work is to stop.
   */
  readonly pause: () => Promise<void>;
  /** Ends the slicer. One left open keeps a Node process alive. */
  readonly close: () => void;
}

/**
 * How a slicer waits: through a `MessageChannel`, or a timeout in a runtime
 * without one. Not `scheduler.yield`, whose continuations run ahead of the
 * page's drawing. Node answers up to a thousand messages before it does
 * anything else, so `setImmediate` comes first, for a server to answer its
 * other requests.
 */
function createWaiter(): {
  readonly wait: () => Promise<void>;
  readonly close: () => void;
} {
  const isNode = typeof setImmediate !== "undefined";
  if (isNode || typeof MessageChannel === "undefined") {
    return {
      wait: () =>
        new Promise((resolve) => {
          if (isNode) setImmediate(resolve);
          else setTimeout(resolve, 0);
        }),
      close: () => undefined,
    };
  }
  const { port1, port2 } = new MessageChannel();
  return {
    wait: () =>
      new Promise((resolve) => {
        port1.onmessage = () => {
          resolve();
        };
        port2.postMessage(null);
      }),
    close: () => {
      port1.close();
      port2.close();
    },
  };
}

/**
 * A slicer for one export, which `signal` stops. Close it when the export
 * ends, however it ends.
 */
export function createSlicer(signal: StopSignal): Slicer {
  const waiter = createWaiter();
  let sliceStart = now();
  return {
    pause: async () => {
      if (now() - sliceStart >= SLICE_MS) {
        await waiter.wait();
        sliceStart = now();
      }
      if (signal.aborted) await unlessAborted(Promise.resolve(), signal);
    },
    close: waiter.close,
  };
}

/** `parts` one after another, `length` bytes in all. */
export async function joinBytes(
  parts: readonly Uint8Array[],
  length: number,
  slicer: Slicer,
): Promise<Uint8Array> {
  const joined = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
    await slicer.pause();
  }
  return joined;
}

async function feed(
  writer: ByteWriter,
  bytes: Uint8Array,
  pieceLength: number,
  slicer: Slicer,
): Promise<void> {
  try {
    for (let start = 0; start < bytes.length; start += pieceLength) {
      await writer.write(bytes.subarray(start, start + pieceLength));
      await slicer.pause();
    }
    await writer.close();
  } catch (error) {
    // Lets go of the stream, whose reader would wait for its end without one.
    await writer.abort(error);
    throw error;
  }
}

async function collect(
  reader: ByteReader,
  slicer: Slicer,
): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    length += value.length;
  }
  return joinBytes(parts, length, slicer);
}

/** `bytes` in the zlib format, which is what PDF's `FlateDecode` reads. */
export async function deflate(
  bytes: Uint8Array,
  slicer: Slicer,
): Promise<Uint8Array> {
  const { readable, writable } = new CompressionStream("deflate");
  const [compressed] = await Promise.all([
    collect(readable.getReader(), slicer),
    feed(writable.getWriter(), bytes, DEFLATE_PIECE, slicer),
  ]);
  return compressed;
}

/**
 * Hands the data in `bytes`, which are in the zlib format, to `visit` piece by
 * piece. Rejects if there are not exactly `length` bytes of it, or if `visit`
 * throws, and reads no further then: a few bytes can hold any amount of data.
 */
export async function inflate(
  bytes: Uint8Array,
  length: number,
  slicer: Slicer,
  visit: (piece: Uint8Array) => void,
): Promise<void> {
  const { readable, writable } = new DecompressionStream("deflate");
  const reader = readable.getReader();
  const readAll = async () => {
    let left = length;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        left -= value.length;
        if (left < 0) throw new Error("There is too much of it.");
        visit(value);
      }
      if (left > 0) throw new Error("There is not enough of it.");
    } catch (error) {
      await reader.cancel(error);
      throw error;
    }
  };
  await Promise.all([
    readAll(),
    feed(writable.getWriter(), bytes, INFLATE_PIECE, slicer),
  ]);
}
