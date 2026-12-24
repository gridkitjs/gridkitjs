import { noRoomForTableError } from "../errors";
import type { PlacedBand } from "./bands";
import {
  type PageRoom,
  paginate,
  type TableFlow,
  type TablePage,
} from "./paginate";
import { visitAll, type Work } from "./work";

/** What stands above and below the table on one page. */
export interface PageBands {
  readonly header?: PlacedBand | undefined;
  readonly footer?: PlacedBand | undefined;
}

export interface PagesInput {
  readonly flow: TableFlow;
  /** What the table is drawn at. */
  readonly scale: number;
  /** How many pages across the table is split into. */
  readonly sliceCount: number;
  /** The page's height within its margins. */
  readonly height: number;
  /** What the title takes on the first page, the space under it included. */
  readonly titleHeight: number;
  /**
   * The bands of a page, counted from 1. Called again for each page when
   * the count changes, so it has to give the same for the same numbers.
   */
  readonly bandsOf: (page: number, pageCount: number) => PageBands;
}

export interface LaidOutPages {
  /**
   * The table's pages down. Each stands for `sliceCount` pages of the
   * document, one after another.
   */
  readonly tablePages: readonly TablePage[];
  /** The bands of every page of the document. */
  readonly bands: readonly PageBands[];
  /** Where the room for the title and the table starts, from the margin. */
  readonly bodyTop: number;
}

/** Between a band and what is next to it. */
const BAND_GAP = 8;

function spaceOf(band: PlacedBand | undefined): number {
  return band === undefined || band.height === 0 ? 0 : band.height + BAND_GAP;
}

/**
 * Cuts a table into pages that have room for their bands. A band can hold the
 * number of pages, which its own height has a part in, so the pages are made
 * again whenever a band turns out higher than the room kept for it. That room
 * only ever grows, so this ends.
 */
export function* layoutPages({
  flow,
  scale,
  sliceCount,
  height,
  titleHeight,
  bandsOf,
}: PagesInput): Work<LaidOutPages> {
  const guess = bandsOf(1, 1);
  let headerSpace = spaceOf(guess.header);
  let footerSpace = spaceOf(guess.footer);

  for (;;) {
    const body = height - headerSpace - footerSpace;
    if (body <= 0) throw noRoomForTableError();
    const room: PageRoom = {
      first: (body - titleHeight) / scale,
      others: body / scale,
    };
    const tablePages = yield* paginate(flow, room);

    const bands: PageBands[] = [];
    const pageCount = tablePages.length * sliceCount;
    let highestHeader = headerSpace;
    let highestFooter = footerSpace;
    yield* visitAll(Array.from({ length: pageCount }), (_, index) => {
      const page = bandsOf(index + 1, pageCount);
      bands.push(page);
      highestHeader = Math.max(highestHeader, spaceOf(page.header));
      highestFooter = Math.max(highestFooter, spaceOf(page.footer));
    });
    if (highestHeader === headerSpace && highestFooter === footerSpace) {
      return { tablePages, bands, bodyTop: headerSpace };
    }
    headerSpace = highestHeader;
    footerSpace = highestFooter;
  }
}
