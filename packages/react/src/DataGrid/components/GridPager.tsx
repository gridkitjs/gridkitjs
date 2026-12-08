import { useId, type CSSProperties, type ReactNode } from "react";
import type { FormatLocale, GridMessages } from "@gridkitjs/core";
import { paginationWindow } from "@gridkitjs/core/renderer";
import { Select } from "@gridkitjs/forms";
import { FormsScope } from "@gridkitjs/forms/renderer";
import type { PagerConfig, PagerTemplateContext } from "../DataGrid";
import { ariaAttr } from "../ariaAttr";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "../icons";

interface GridPagerProps {
  /** The same context a `pager.template` is handed. */
  pager: PagerTemplateContext;
  /** Presentation options for the pager. `undefined` renders the `"compact"` default with no page-size control. */
  config: PagerConfig | undefined;
  messages: GridMessages;
  /** The grid's `locale`, which the page-size select reads in. */
  locale: FormatLocale;
}

interface PagerNavButtonProps {
  /** The modifier class beside `gridkit-grid-pager-button gridkit-grid-pager-nav`. */
  className: string;
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

/**
 * One of the bar's four arrow segments: an icon, named by its message.
 *
 * Disabled with `aria-disabled` rather than the `disabled` attribute, the
 * way the toolbar's buttons are: the button that reaches an end is the one
 * that has focus, and a natively disabled button drops it to `<body>`. This
 * one keeps it, announced as unavailable, and pressing it again does nothing
 * rather than paging back the other way, as moving focus onto the opposite
 * arrow would.
 */
function PagerNavButton({
  className,
  label,
  disabled,
  onClick,
  children,
}: PagerNavButtonProps) {
  return (
    <button
      type="button"
      className={`gridkit-grid-pager-button gridkit-grid-pager-nav ${className}`}
      aria-label={label}
      title={label}
      {...ariaAttr(disabled, "aria-disabled", true)}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {children}
    </button>
  );
}

/**
 * The built-in pager: one connected bar of first/previous, the page
 * numbers (or, under the default `"compact"` variant, a "Page X of Y"
 * status), and next/last, followed — when `config.sizeOptions` is given —
 * by a page-size forms `Select`, named by the label after it. Rendered as
 * a sibling below the table, not a row inside it, the same reasoning
 * `GroupByBar` gives for its own placement: a control surface, not grid
 * content.
 *
 * The bar holds still as the user pages through it: `paginationWindow`
 * yields a constant number of slots, and `--gridkit-pager-digits` (the page
 * count's digit count) lets the theme give every number slot the same
 * width; the compact status reserves the width of its widest text.
 *
 * Whether this mounts at all is `DataGrid.tsx`'s call (`paginated`), not
 * this component's own.
 */
export default function GridPager({
  pager,
  config,
  messages,
  locale,
}: GridPagerProps) {
  const { pagination } = pager;
  const pageSizeLabelId = useId();
  // A grid with no rows has no pages, but shows one, empty: page 1 of 1 with
  // nowhere to go.
  const pageCount = Math.max(1, pager.pageCount);
  const currentPage = Math.max(1, pager.currentPage);
  const variant = config?.variant ?? "compact";
  const sizeOptions = config?.sizeOptions;
  const atFirst = pagination.pageIndex <= 0;
  const atLast = pagination.pageIndex >= pageCount - 1;
  const barStyle = {
    "--gridkit-pager-digits": String(String(pageCount).length),
  } as CSSProperties;

  return (
    <div
      className="gridkit-grid-pager"
      role="group"
      aria-label={messages.pagerLabel}
    >
      <div className="gridkit-grid-pager-bar" style={barStyle}>
        <PagerNavButton
          className="gridkit-grid-pager-first"
          label={messages.firstPage}
          disabled={atFirst}
          onClick={() => {
            pager.goToPage(0);
          }}
        >
          <ChevronsLeftIcon />
        </PagerNavButton>
        <PagerNavButton
          className="gridkit-grid-pager-previous"
          label={messages.previousPage}
          disabled={atFirst}
          onClick={() => {
            pager.previousPage();
          }}
        >
          <ChevronLeftIcon />
        </PagerNavButton>
        {variant === "numbered" ? (
          paginationWindow(currentPage, pageCount, {
            boundaryCount: config?.boundaryCount,
            siblingCount: config?.siblingCount,
          }).map((entry, index) =>
            entry === "ellipsis" ? (
              <span
                key={`ellipsis-${String(index)}`}
                className="gridkit-grid-pager-ellipsis"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                className="gridkit-grid-pager-button gridkit-grid-pager-page"
                aria-label={messages.pageButtonLabel(entry)}
                aria-current={entry === currentPage ? "page" : undefined}
                onClick={() => {
                  pager.goToPage(entry - 1);
                }}
              >
                {entry}
              </button>
            ),
          )
        ) : (
          <span className="gridkit-grid-pager-status-slot">
            <span className="gridkit-grid-pager-status">
              {messages.pageStatus(currentPage, pageCount)}
            </span>
            {/* The widest the status gets, invisible, so the slot never resizes as the page changes. */}
            <span
              className="gridkit-grid-pager-status-sizer"
              aria-hidden="true"
            >
              {messages.pageStatus(pageCount, pageCount)}
            </span>
          </span>
        )}
        <PagerNavButton
          className="gridkit-grid-pager-next"
          label={messages.nextPage}
          disabled={atLast}
          onClick={() => {
            pager.nextPage();
          }}
        >
          <ChevronRightIcon />
        </PagerNavButton>
        <PagerNavButton
          className="gridkit-grid-pager-last"
          label={messages.lastPage}
          disabled={atLast}
          onClick={() => {
            pager.goToPage(pageCount - 1);
          }}
        >
          <ChevronsRightIcon />
        </PagerNavButton>
      </div>
      {sizeOptions !== undefined && sizeOptions.length > 0 && (
        <div className="gridkit-grid-pager-page-size">
          <FormsScope locale={locale}>
            <Select
              aria-labelledby={pageSizeLabelId}
              options={sizeOptions.map((size) => ({
                value: size,
                label: String(size),
              }))}
              value={pagination.pageSize}
              onChange={(event) => {
                if (event.value !== null) {
                  pager.setPageSize(event.value);
                }
              }}
            />
          </FormsScope>
          <span
            id={pageSizeLabelId}
            className="gridkit-grid-pager-page-size-label"
          >
            {messages.pageSizeLabel}
          </span>
        </div>
      )}
    </div>
  );
}
