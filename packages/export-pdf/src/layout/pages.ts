import { noRoomForTableError } from "../errors";
import type { PlacedBand } from "./bands";
import type { HeadingPart } from "./heading";
import {
  type PageRoom,
  paginate,
  type TableFlow,
  type TablePage,
} from "./paginate";
import type { TextStyle } from "./text";
import { visitAll, type Work } from "./work";

/** What stands above and below the table on one page. */
export interface PageBands {
  readonly header?: PlacedBand | undefined;
  readonly footer?: PlacedBand | undefined;
}

export interface PagesInput<Style extends TextStyle = TextStyle> {
  readonly flow: TableFlow;
  /** What the table is drawn at. */
  readonly scale: number;
  /** How many pages across the table is split into. */
  readonly sliceCount: number;
  /** The page's height within its margins. */
  readonly height: number;
  /** What stands above the table, in parts no higher than a page's room. */
  readonly headingFor: (pageHeight: number) => readonly HeadingPart<Style>[];
  /**
   * The bands of a page, counted from 1. Called again for each page when
   * the count changes, so it has to give the same for the same numbers.
   */
  readonly bandsOf: (page: number, pageCount: number) => PageBands;
}

export interface LaidOutPages<Style extends TextStyle = TextStyle> {
  /**
   * Pages before the table's, for a heading that leaves it no room on the
   * first one.
   */
  readonly headingPages: readonly HeadingPart<Style>[];
  /** What of the heading is on the table's first page. */
  readonly heading: HeadingPart<Style>;
  /**
   * The table's pages down. Each stands for `sliceCount` pages of the
   * document, one after another.
   */
  readonly tablePages: readonly TablePage[];
  /** The bands of every page of the document. */
  readonly bands: readonly PageBands[];
  /** Where a page's room for the heading and the table starts, from the margin. */
  readonly bodyTop: number;
  /** Where the table starts on its first page, from the margin. */
  readonly firstTableTop: number;
}

/** Between a band and what is next to it. */
const BAND_GAP = 8;

/** Between the heading and the table. */
const HEADING_GAP = 10;

const NO_HEADING = { lines: [], height: 0 };

/** What something takes with the gap next to it, if there is any of it. */
function spaceOf(
  part: { readonly height: number } | undefined,
  gap: number,
): number {
  return part === undefined || part.height === 0 ? 0 : part.height + gap;
}

/**
 * Cuts a table into pages that have room for their bands. A band can hold the
 * number of pages, which its own height has a part in, so the pages are made
 * again whenever a band turns out higher than the room kept for it. That room
 * only ever grows, so this ends.
 */
export function* layoutPages<Style extends TextStyle>({
  flow,
  scale,
  sliceCount,
  height,
  headingFor,
  bandsOf,
}: PagesInput<Style>): Work<LaidOutPages<Style>> {
  const guess = bandsOf(1, 1);
  let headerSpace = spaceOf(guess.header, BAND_GAP);
  let footerSpace = spaceOf(guess.footer, BAND_GAP);

  for (;;) {
    const body = height - headerSpace - footerSpace;
    if (body <= 0) throw noRoomForTableError();
    const parts = headingFor(body);
    const lastPart = parts.at(-1) ?? NO_HEADING;
    const room: PageRoom = {
      first: (body - spaceOf(lastPart, HEADING_GAP)) / scale,
      others: body / scale,
    };
    const paginated = yield* paginate(flow, room);
    const [first, ...others] = paginated;
    const isAlone = first?.pieces.length === 0 && others.length > 0;
    const headingPages = isAlone ? parts : parts.slice(0, -1);
    const heading = isAlone ? NO_HEADING : lastPart;
    const tablePages = isAlone ? others : paginated;

    const bands: PageBands[] = [];
    const pageCount = headingPages.length + tablePages.length * sliceCount;
    let highestHeader = headerSpace;
    let highestFooter = footerSpace;
    yield* visitAll(Array.from({ length: pageCount }), (_, index) => {
      const page = bandsOf(index + 1, pageCount);
      bands.push(page);
      highestHeader = Math.max(highestHeader, spaceOf(page.header, BAND_GAP));
      highestFooter = Math.max(highestFooter, spaceOf(page.footer, BAND_GAP));
    });
    if (highestHeader === headerSpace && highestFooter === footerSpace) {
      return {
        headingPages,
        heading,
        tablePages,
        bands,
        bodyTop: headerSpace,
        firstTableTop: headerSpace + spaceOf(heading, HEADING_GAP),
      };
    }
    headerSpace = highestHeader;
    footerSpace = highestFooter;
  }
}
