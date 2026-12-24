/**
 * What the writer takes from the runtime it runs in. Each global is declared
 * here, as narrowly as it is used, rather than taken from a `lib`, which
 * would bring the whole DOM (or Node) along with it: browsers, workers and
 * Node 22 all have every one of them.
 */
declare const CompressionStream: new (format: "deflate") => {
  readonly readable: {
    readonly getReader: () => ByteReader;
  };
  readonly writable: {
    readonly getWriter: () => ByteWriter;
  };
};
declare const MessageChannel:
  (new () => { readonly port1: Port; readonly port2: Port }) | undefined;
declare const fetch: (address: string) => Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly statusText: string;
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
}>;
/** Where a page or worker is, and missing on a server. */
declare const location: object | undefined;
declare const setTimeout: (callback: () => void, delay: number) => unknown;
declare const performance: { readonly now: () => number };
declare const TextEncoder: new () => {
  readonly encode: (text: string) => Uint8Array;
};
declare const console: { readonly warn: (message: string) => void };

interface ByteReader {
  readonly read: () => Promise<
    | { readonly done: false; readonly value: Uint8Array }
    | { readonly done: true; readonly value?: undefined }
  >;
}

interface ByteWriter {
  readonly write: (chunk: Uint8Array) => Promise<void>;
  readonly close: () => Promise<void>;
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

const encoder = new TextEncoder();

/** `text` as UTF-8. */
export function encodeUtf8(text: string): Uint8Array {
  return encoder.encode(text);
}

/** Tells the developer about something in a file that was still written. */
export function warn(message: string): void {
  console.warn(message);
}

/** The bytes at an address. Rejects if it cannot be reached, or refuses. */
export async function fetchBytes(address: string): Promise<Uint8Array> {
  const response = await fetch(address);
  if (!response.ok) {
    throw new Error(`${String(response.status)} ${response.statusText}`.trim());
  }
  return new Uint8Array(await response.arrayBuffer());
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
   * each `await` costs a turn of the microtask queue either way.
   */
  readonly pause: () => Promise<void>;
  /** Ends the slicer. One left open keeps a Node process alive. */
  readonly close: () => void;
}

/**
 * How a slicer waits: through a `MessageChannel`, or a timeout in a runtime
 * without one. Not `scheduler.yield`, whose continuations run ahead of the
 * page's drawing.
 */
function createWaiter(): {
  readonly wait: () => Promise<void>;
  readonly close: () => void;
} {
  if (typeof MessageChannel === "undefined") {
    return {
      wait: () =>
        new Promise((resolve) => {
          setTimeout(resolve, 0);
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

/** A slicer for one export. Close it when the export ends, however it ends. */
export function createSlicer(): Slicer {
  const waiter = createWaiter();
  let sliceStart = performance.now();
  return {
    pause: async () => {
      if (performance.now() - sliceStart < SLICE_MS) return;
      await waiter.wait();
      sliceStart = performance.now();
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
  slicer: Slicer,
): Promise<void> {
  for (let start = 0; start < bytes.length; start += DEFLATE_PIECE) {
    await writer.write(bytes.subarray(start, start + DEFLATE_PIECE));
    await slicer.pause();
  }
  await writer.close();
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
    feed(writable.getWriter(), bytes, slicer),
  ]);
  return compressed;
}
