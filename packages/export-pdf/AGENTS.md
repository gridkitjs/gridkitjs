# @gridkitjs/export-pdf

A PDF export writer, with no third-party runtime code: it writes the file
format itself. Private until its first release: `"private": true` keeps it out
of the release, pack and docs tooling. `pdfWriter(options)` makes the
`ExportWriter`.

## What must not go in it

`export-pdf` is held to `core`'s rule, so the writer runs in browsers, workers
and Node: no DOM in its `tsconfig.json` `lib`, and the `packages/export-pdf/**`
block of `eslint.config.mjs` rejects `react`, `react-dom`, `@gridkitjs/react`,
`@gridkitjs/dom`, `@gridkitjs/forms-dom`, `@gridkitjs/forms`,
`@gridkitjs/forms-lookup` and form-library adapter
(`@gridkitjs/forms-react-hook-form`, `@gridkitjs/forms-tanstack-form`)
imports.

Its only dependency is `@gridkitjs/core`, and no code is copied from a PDF or
font library. A runtime global it needs is declared in `src/platform.ts`, as
narrowly as it is used.

**GridKit ships no font.** The built-in ones draw Western European Latin only;
the app supplies a file for any other text. An error or a page about fonts
says so.

## Layout

Each layer knows nothing of the others' insides, and may import only what the
table lists; the `pdfLayerBlock` entries of `eslint.config.mjs` enforce it. A
new folder under `src/` needs an entry there and a row here.

| Path              | What it holds                                                                                                                                                                | May import                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `src/index.ts`    | The entry point: `pdfWriter`, the types of its options, `PdfExportError` and `PdfExportErrorCode`.                                                                           | the layers, `core`                               |
| `src/platform.ts` | The runtime's globals, `deflate`, `fetchBytes`, the slicer that lets a page draw while an export runs, and what stops one.                                                   | nothing                                          |
| `src/errors.ts`   | `PdfExportError` and its messages, and the warnings an export collects.                                                                                                      | nothing                                          |
| `src/document/`   | The file format: objects and their syntax, object and cross-reference streams, pages, what is drawn on them, metadata. Knows no table and no font's metrics or format.       | `platform.ts`, `errors.ts`                       |
| `src/font/`       | The built-in Helvetica fonts' encoding and metrics, and the reader and subsetter of the TrueType files an app supplies. Bytes in, numbers or bytes out: knows no PDF syntax. | `errors.ts`                                      |
| `src/image/`      | The reader of the JPEG and PNG files an app supplies: what a PDF can hold of one, checked and still compressed.                                                              | `platform.ts`, `errors.ts`, `document/images.ts` |
| `src/text/`       | Text as one document draws it: preparing, measuring and wrapping it, the code each character is written in, and what happens to text that cannot be drawn.                   | `font/`, `errors.ts`                             |
| `src/layout/`     | Where a table goes on its pages: column widths, wrapped cells, page breaks. Pure functions over `core`'s `ExportTable` and a text measurer it declares itself. Knows no PDF. | `errors.ts`, `core`                              |
| `src/writer/`     | What puts the layers together: the options, the files an app supplies, the default look, and drawing what was laid out.                                                      | all of the above, `core`                         |

In `src/document/`:

- `objects.ts` turns values into PDF syntax, typed `PdfValue` so that plain
  text cannot be mistaken for it. Everything it returns is ASCII.
- `file.ts` numbers the objects, writes them and records where each one is.
  An object written twice, or referred to and never written, is an error
  rather than a broken file.
- `content.ts` draws on one page and `fonts.ts` writes a font's objects, with
  the map `toUnicode.ts` makes for searching and copying its text;
  `links.ts` writes a page's links, `images.ts` an image with its opacity, and
  `document.ts` puts them all and `information.ts`'s metadata together.
- `structure.ts` holds what a document says it is made of (ISO 32000-1 section
  14.7), which screen readers go by: a tree of elements, whose content is what
  `mark` of `content.ts` puts around the operators that draw it. A closed
  element is written with its page and then let go of, since a large table has
  one for every cell.

In `src/font/`, a supplied file is **untrusted input**. It is read only through
`fontTable.ts`, where a read outside a table is a `font-invalid` error, and any
other count or offset is checked before it sizes an allocation or bounds a
loop. `trueTypeFont.ts` puts the readers together: `characterMap.ts` finds a
character's glyph, `glyphs.ts` its outline, `subset.ts` cuts the font down and
`fontFile.ts` finds and writes the tables.

In `src/image/`, a supplied file is **untrusted input** as well, read only
through `imageReader.ts`, where a read past its end is an `image-invalid` error.
`imageFile.ts` tells the formats apart. A JPEG goes into the file as it is, once
`jpeg.ts` has followed it to its end; which way up it is, which a PDF has no
place for, is read by `exif.ts` and drawn by `content.ts`. `png.ts` inflates a
PNG to see that all of its rows are there, never past the size its header gives,
and passes its data on as it was; only the opacity of its pixels, which a PDF
keeps in a second image, is taken out of the rows by `pngRows.ts`.

Text in an embedded font is written in a code per **character**, not per glyph:
fonts draw some characters, such as U+002D and U+2010, with one glyph, and the
text has to copy out as it was. `src/text/fontFace.ts` gives the codes out as
text is written, and the document asks for the subset when it is finished.

In `src/text/`:

- `textMeasurer.ts` is what a layout uses, one for each font of an export.
  Its `prepare` takes an app's text; everything after that takes what it
  returned. Text of ordinary characters is prepared and measured in one pass
  over a table of widths, since a large table has hundreds of thousands of
  cells: what needs more, such as a mark or a line end, keeps its characters
  out of that table.
- `cleanText.ts` composes text and drops what draws nothing, `scripts.ts`
  finds text that needs shaping or runs from right to left, and
  `lineBreaking.ts` breaks lines and knows no font.
- `fontFace.ts` and `builtInFace.ts` encode text for the two kinds of font,
  with the look-alikes of `fallbacks.ts` for characters a font lacks.
- `textIssues.ts` holds what an export does about text it cannot draw. Such
  text ends in an error or in one warning of its kind per export, never in
  silence. Call its `check` once all the text so far is prepared, so that the
  error for a missing font lists every character the app's font needs.

The scripts in `scripts.ts` are a list of what is **drawn**, so that any other
is refused rather than drawn in the wrong order.

In `src/layout/`, one step hands its result to the next:

1. `tableRows.ts` reads an `ExportTable` into rows of cells, each with its
   prepared text, its style and its link, or with an image.
2. `columnNeeds.ts` measures what each column's texts take, and
   `columnWidths.ts` settles the widths, in one of three ways when they do not
   fit a page: narrower columns, a smaller table, or a table split into slices,
   each a page across.
3. `rowLayout.ts` finds a row's cells on every slice, wraps their texts, and
   says where each line of them is drawn. It wraps a text once for the row's
   height and again to draw it: the lines of a large table are never all in
   memory.
4. `paginate.ts` breaks the rows into pages. It works on heights and counts of
   lines alone, and holds every rule about which rows stay together.
5. `pages.ts` makes room for the bands of `bands.ts` above and below the table,
   and paginates again when a band that names the number of pages turns out
   higher than its room. The title and what is under it (`heading.ts`) take
   pages of their own when the first one has no room for the table too.

A line of text that is higher than a page's room is an error: nothing is drawn
over a page's edge. An image is one line that is never cut, and is made smaller
to fit. A layout knows the room an image has and not its pixels, as no file is
loaded yet; `fitImage` of `image.ts` finds its place in that room later.

`generatedTables.test.ts` runs all of them on tables of every shape: no text or
image is lost, repeated or outside its cell.

Long steps are `Work` (`work.ts`), a generator that yields where the writer may
pause, so that layout stays free of promises and is tested without them.

A layout measures from the top left corner, downward. All of a table is laid out
at its full size and drawn at `TableFit.scale`; what is around it is not scaled.
`testing.ts` has the measurer its tests use, with characters all of one width,
and the choices generated tables are made with, which a seed repeats.

In `src/writer/`, `pdfWriter.ts` reads the options once, when the writer is
made, and `writeDocument.ts` runs an export:

1. `look.ts` settles how everything looks, with a typeface of `typefaces.ts` for
   each style: a font's measurer, its code for each character and its place in
   the file.
2. `layOutTable.ts` runs the steps of `src/layout/` as one `Work`, and draws
   nothing. `cells.ts` gives it each cell, and asks the app's `cellStyle` and
   `cellContent`, whose content `cellContent.ts` reads; `pageBands.ts` gives it
   the page header and footer, and asks the app for those. All are asked while
   the table is laid out, never while it is drawn.
3. `drawPages.ts` draws the result a page at a time, and is where positions
   from the top are turned into the page's own, from the bottom.

`tags.ts` says what everything on a page is to a screen reader, in the order it
is read, which is not the order it is drawn in. Every text and shape is drawn
within a `mark`:

- A cell or a row has one element, whatever pages it is on. What a page repeats,
  such as the column names, and what is there for its looks are artifacts, which
  are not read.
- A new `Table` starts at the top of a page once one has 20,000 cells, as some
  readers load all of a table for each page that has a part of it.
- With `tagged: false` the document's structure takes elements and writes none,
  so nothing that draws asks which it is.

No file claims to conform to PDF/UA. When what is tagged changes, check a few
files by hand with [veraPDF](https://verapdf.org)'s PDF/UA-1 profile. It is not
a dependency. With supplied fonts the only rule to fail is 5-1, for the claim
that is missing; the built-in fonts, which are not embedded, fail 7.21.4.1-1 as
well.

An option that cannot be used throws from `pdfWriter()`, with a message that
names it. `optionValues.ts` has the readers of single values, which take the
option's name; `styles.ts` and the other files with an option's type read that
option. What only the table can tell, such as which way the page is turned,
rejects the export.

The order of styles is in `look.ts` and in the doc comment of `PdfStyles`. Text
is laid out while nothing can be loaded, so `createLook` loads every font first:
those the styles ask for, or all the app has if a `cellStyle` may ask for any.
Cells share their style objects, as every cell of a large table keeps one.

An app's function gets readonly data and returns a value. It is given nothing to
change, and never the objects a layout works with.

A link's address is **untrusted input** too, as it comes from a table's data. It
gets into a file only as `cellContent.ts` reads it: a whole address of a scheme
on its list, as the platform's own `URL` writes it. Any other prints as plain
text and is in one warning per export, since data must not fail an export.

`fontLoader.ts` loads a font when an export first needs it and keeps
it for the writer's other exports, in the writer's own closure: no cache is
shared between writers. For a face the app did not supply it says what to
imitate, and `content.ts` draws that.

`images.ts` keeps the images of one export, each once by its source, and gives a
layout their numbers. They load while pages are drawn, a few ahead, and go into
the file in the order `layOutTable.ts` gives, so that the same export gives the same
bytes however long each takes. No image is kept for a writer's next export.

An export is cancelled by the `signal` of its options. `writeDocument.ts`
follows that signal with a `Stopper` of its own, whose signal it hands to all
that waits: every `slicer.pause()` and every load rejects once it aborts. The
stopper also stops when the export ends in any other way, so that nothing
goes on loading for an export that has failed.

`progress.ts` counts what `onProgress` is told, in steps of a row: each row is
read, given its height and drawn. The last report alone has `done` at the
`total`, after the file is ready.

Coordinates are in points from the bottom left corner of the page, upward, in
`src/document/` only.

Long work awaits `slicer.pause()` between pieces, never once per object: an
`await` for each of a large table's cells takes several times as long. Node has
a way to wait of its own there, since it would answer the message a browser's
slicer sends itself before any other request a server has.

The same input gives the same bytes in the same runtime. The one thing read from
the clock for a file is its creation date, in `pdfWriter.ts`; nothing reads a
random number.

## State

| Machine                | File                       | States                                                                                                | Tests                          |
| ---------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------ |
| `Mode` of a page drawn | `src/document/content.ts`  | `graphics`, `text` (inside a text object, with where its line starts and whether it leans)            | `src/document/content.test.ts` |
| `MarkState` of a page  | `src/document/content.ts`  | `none`, `due` (nothing drawn in it yet, or a text object began or ended), `open`                      | `src/document/content.test.ts` |
| `FontLoad` of a writer | `src/writer/fontLoader.ts` | `loading` (with how many exports wait for it: a failure or the last one leaving forgets it), `loaded` | `tests/fontLoader.test.ts`     |

The convention is in the root [State](../../AGENTS.md#state) section.

## Commands

```bash
pnpm --filter @gridkitjs/export-pdf test        # Vitest
pnpm --filter @gridkitjs/export-pdf typecheck
pnpm --filter @gridkitjs/export-pdf lint
pnpm --filter @gridkitjs/export-pdf build       # tsup, only for publishing
```

## Tests

Vitest, in two places:

- `src/**/*.test.ts`, next to the code, for what needs no reader.
- `tests/`, for whole files read back and for what needs a real font. It has a
  `tsconfig.json` of its own, with Node and the DOM, so that neither reaches
  `src/`.

`tests/support/readPdf.ts` reads a file with three programs that share no code
with the writer: `readPdf` (pdf.js: pages, texts, positions, metadata; fails
on any warning), `renderPdf` (PDFium: texts and the drawn colours) and
`checkSyntax` (`qpdf --check`). pdf.js repairs a broken cross-reference table
silently, so a new kind of object is always checked with qpdf too. The readers
are `devDependencies`; nothing under `src/` may import one.
`tests/support/readStructure.ts` puts a file's elements and the text marked as
theirs together, and fails if the two do not agree.

The test fonts, Noto Sans and DejaVu Sans, are openly licensed
`devDependencies`, so no font enters the repo or the tarball.
`tests/support/fontFiles.ts` loads them, and makes the damaged fonts by
changing their tables.

`tests/pdfWriter.test.ts` holds the tests of whole exports: a grouped grid
through `exportFile`, and tables of unusual shapes. What each group of options
does to a file has a test file of its own beside it: `cellStyle`, `columns`,
`titles`, `pageBands`, `cellContent`, `images`, `tagging`, `cancelling` and
`progress`.
`examples.test.ts` runs the options an app is most likely to start from.

Three files hold every export to the same:

- `generatedExports.test.ts` writes random tables with random text, fonts and
  options, and finds every cell's text in the file's structure. The name of a
  test has the seed that makes its export again. To look for rare cases, raise
  the number of seeds for a while: a thousand take two minutes.
- `hostileText.test.ts` puts text that looks like PDF or XML syntax in every
  place that takes one.
- `budgets.test.ts` limits the time, the size and the objects of a large
  export, how long it works before others have their turn, and what is left in
  memory. It counts wherever that shows the same as a clock would.

`tests/support/imageFiles.ts` makes the PNGs, of every kind and damaged ones.
`tests/support/exports.ts` makes their tables and writes and reads them.

Never compare a file's bytes with a stored copy: another runtime compresses
differently.

## Docs

`docs/` holds the overview, fonts, layout and server-side pages.
`PdfExportError`'s text links `/docs/export-pdf/fonts`, so that page keeps
its address. The font rule above is stated wherever a reader could start: the
overview's install section and options table, the fonts and server-side pages,
`README.md` and `packages/react/docs/export.mdx`. An option that is added or
changed updates its table, and a limit that goes updates "Limits". The writing
rules are in [.claude/rules/docs.md](../../.claude/rules/docs.md).

The playground's demo is `/?demo=pdf`, and `tests-ct/pdf-export.spec.tsx`
exports from its toolbar in the three browsers.

## Releasing

Private until its first release, so it takes no changeset yet: nothing
releases it.
