import { deflate, encodeUtf8, joinBytes, type Slicer } from "../platform";
import { fingerprintOf } from "./fingerprint";
import {
  type ObjectId,
  pdfArray,
  pdfDictionary,
  type PdfEntries,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
  type PdfValue,
} from "./objects";

/**
 * The version, then a comment whose bytes above 127 tell a program that
 * moves files that this one is binary.
 */
const HEADER = Uint8Array.of(
  ...encodeUtf8("%PDF-1.7\n%"),
  ...[0xe2, 0xe3, 0xcf, 0xd3, 0x0a],
);

/** Objects per object stream: a reader inflates a whole one to read any. */
const OBJECTS_PER_STREAM = 200;

/** Streams shorter than this grow when compressed. */
const MIN_COMPRESSED = 64;

/** Bytes in each field of a cross-reference entry: its type and two values. */
const XREF_FIELD_BYTES = [1, 4, 2] as const;
const XREF_ENTRY_BYTES = 7;

/** Entries of the cross-reference table written between two pauses. */
const XREF_ENTRIES_PER_PAUSE = 4096;

/** The entry types of ISO 32000-1 table 18. */
const FREE = 0;
const IN_FILE = 1;
const IN_OBJECT_STREAM = 2;

export interface StreamOptions {
  /**
   * The stream dictionary's entries, apart from `Length`, and from `Filter`
   * unless `compress` is false.
   */
  readonly entries?: PdfEntries | undefined;
  /**
   * `false` for data that is compressed already, or has to stay readable to
   * tools that search a file's bytes.
   */
  readonly compress?: boolean | undefined;
}

/**
 * A PDF file being written: indirect objects, and what lets a reader find
 * them (ISO 32000-1 section 7.5).
 */
export interface PdfFile {
  /** Reserves an object, so that others can refer to it before it is added. */
  readonly allocate: () => ObjectId;
  /** Adds any object but a stream. It is written by a later `flush`. */
  readonly add: (id: ObjectId, value: PdfValue) => void;
  readonly addStream: (
    id: ObjectId,
    data: Uint8Array,
    options?: StreamOptions,
  ) => Promise<void>;
  /**
   * Writes the added objects that fill an object stream. Await it once per
   * page: waiting on every object slows a large file several times over.
   */
  readonly flush: () => Promise<void>;
  /** Writes what is left and the cross-reference table: the whole file. */
  readonly finish: (trailer: {
    readonly catalog: ObjectId;
    readonly information: ObjectId;
  }) => Promise<Uint8Array>;
}

/** An object waiting for its place in an object stream. */
interface PendingObject {
  readonly id: ObjectId;
  readonly value: PdfValue;
}

export function createPdfFile(slicer: Slicer): PdfFile {
  const parts: Uint8Array[] = [];
  let length = 0;

  // An object's cross-reference entry, by its id. Object 0 heads the list of
  // free objects, of which there are no others.
  const types: number[] = [FREE];
  /** The object's offset, or the object stream it is in. */
  const positions: number[] = [0];
  /** Its generation, or its index within that object stream. */
  const indexes: number[] = [0xffff];

  const pending: PendingObject[] = [];

  const append = (bytes: Uint8Array) => {
    parts.push(bytes);
    length += bytes.length;
  };
  append(HEADER);

  const allocate = () => types.push(FREE) - 1;

  const place = (
    id: ObjectId,
    type: typeof IN_FILE | typeof IN_OBJECT_STREAM,
    position: number,
    index: number,
  ) => {
    if (id === 0 || types[id] !== FREE) {
      throw new Error(`PDF object ${String(id)} cannot be written here.`);
    }
    types[id] = type;
    positions[id] = position;
    indexes[id] = index;
  };

  /** The stream object as the file holds it, in parts. */
  const encodeStream = async (
    id: ObjectId,
    data: Uint8Array,
    { entries, compress = true }: StreamOptions = {},
  ) => {
    const compressed = compress && data.length >= MIN_COMPRESSED;
    const body = compressed ? await deflate(data, slicer) : data;
    const dictionary = pdfDictionary({
      ...entries,
      ...(compressed ? { Filter: pdfName("FlateDecode") } : {}),
      Length: pdfNumber(body.length),
    });
    return [
      encodeUtf8(`${String(id)} 0 obj\n${dictionary}\nstream\n`),
      body,
      encodeUtf8("\nendstream\nendobj\n"),
    ];
  };

  const addStream: PdfFile["addStream"] = async (id, data, options) => {
    const encoded = await encodeStream(id, data, options);
    // The offset is only known now: another stream may have been written
    // while this one was compressed.
    place(id, IN_FILE, length, 0);
    encoded.forEach(append);
  };

  /** ISO 32000-1 section 7.5.7: each object's id and offset, then them all. */
  const writeObjectStream = async (objects: readonly PendingObject[]) => {
    const id = allocate();
    let index = "";
    let bodies = "";
    objects.forEach((object, position) => {
      place(object.id, IN_OBJECT_STREAM, id, position);
      index += `${String(object.id)} ${String(bodies.length)} `;
      bodies += `${object.value}\n`;
    });
    await addStream(id, encodeUtf8(index + bodies), {
      entries: {
        Type: pdfName("ObjStm"),
        N: pdfNumber(objects.length),
        First: pdfNumber(index.length),
      },
    });
  };

  const writePending = async (fewest: number) => {
    while (pending.length >= fewest) {
      await writeObjectStream(pending.splice(0, OBJECTS_PER_STREAM));
    }
  };

  /** ISO 32000-1 section 7.5.8: one entry of fixed size per object. */
  const crossReferenceTable = async () => {
    const table = new Uint8Array(types.length * XREF_ENTRY_BYTES);
    const view = new DataView(table.buffer);
    for (let id = 0; id < types.length; id += 1) {
      const type = types[id] ?? FREE;
      if (type === FREE && id !== 0) {
        throw new Error(`PDF object ${String(id)} was never written.`);
      }
      const entry = id * XREF_ENTRY_BYTES;
      view.setUint8(entry, type);
      view.setUint32(entry + 1, positions[id] ?? 0);
      view.setUint16(entry + 5, indexes[id] ?? 0);
      if (id % XREF_ENTRIES_PER_PAUSE === 0) await slicer.pause();
    }
    return table;
  };

  return {
    allocate,
    add: (id, value) => {
      pending.push({ id, value });
    },
    addStream,
    flush: () => writePending(OBJECTS_PER_STREAM),
    finish: async ({ catalog, information }) => {
      await writePending(1);
      const identifier = await fingerprintOf(parts, slicer);
      // The table is a stream object with an entry in itself, so its place
      // is settled before it is written.
      const id = allocate();
      const offset = length;
      place(id, IN_FILE, offset, 0);
      const encoded = await encodeStream(id, await crossReferenceTable(), {
        entries: {
          Type: pdfName("XRef"),
          Size: pdfNumber(types.length),
          W: pdfNumbers(XREF_FIELD_BYTES),
          Root: pdfReference(catalog),
          Info: pdfReference(information),
          ID: pdfArray([identifier, identifier]),
        },
      });
      encoded.forEach(append);
      append(encodeUtf8(`startxref\n${String(offset)}\n%%EOF\n`));
      return joinBytes(parts, length, slicer);
    },
  };
}
