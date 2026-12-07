import { formatFileSize, type FormsMessages } from "@gridkitjs/forms-core";
import { useCallback, type MouseEvent, type ReactNode } from "react";
import { classNames } from "../field/parts";
import { ClearIcon, DocumentIcon, FileIcon, ImageIcon } from "../text/parts";
import {
  itemName,
  itemSize,
  itemType,
  type FileItem,
  type FileStatus,
} from "./fileInputModel";

/** What `FileList` draws. */
export interface FileListProps {
  readonly items: readonly FileItem[];
  readonly status: Readonly<Record<string, FileStatus>> | undefined;
  readonly previews: boolean;
  readonly renderPreview: ((item: FileItem) => ReactNode) | undefined;
  /** Each item gets a remove button; off in display mode and while read-only. */
  readonly removable: boolean;
  readonly disabled: boolean;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  readonly onRemove: (item: FileItem, nativeEvent: Event) => void;
}

const DOCUMENT_TYPE =
  /^text\/|^application\/(pdf|rtf|msword|vnd\.ms-|vnd\.openxmlformats|vnd\.oasis)/u;

/** The icon of an item whose picture is not drawn, by its type. */
function TypeIcon({ type }: { readonly type: string }) {
  if (type.startsWith("image/")) {
    return <ImageIcon />;
  }
  return DOCUMENT_TYPE.test(type) ? <DocumentIcon /> : <FileIcon />;
}

/**
 * A picture of an image file, through an object URL made as it mounts and
 * revoked as it unmounts: when its item leaves the value or the input
 * goes.
 */
function FilePicture({ file }: { readonly file: File }) {
  const attach = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      image.src = url;
      return () => {
        URL.revokeObjectURL(url);
      };
    },
    [file],
  );
  return <img ref={attach} className="gridkit-forms-file-preview" alt="" />;
}

function FilePreview({
  item,
  previews,
  renderPreview,
}: {
  readonly item: FileItem;
  readonly previews: boolean;
  readonly renderPreview: ((item: FileItem) => ReactNode) | undefined;
}) {
  if (renderPreview !== undefined) {
    return (
      <span className="gridkit-forms-file-preview" aria-hidden="true">
        {renderPreview(item)}
      </span>
    );
  }
  const type = itemType(item);
  if (previews && item.kind === "file" && type.startsWith("image/")) {
    return <FilePicture file={item.file} />;
  }
  if (previews && item.kind === "existing" && item.previewUrl !== undefined) {
    return (
      <img
        className="gridkit-forms-file-preview"
        src={item.previewUrl}
        alt=""
      />
    );
  }
  return (
    <span className="gridkit-forms-file-icon" aria-hidden="true">
      <TypeIcon type={type} />
    </span>
  );
}

const percentFormats = new Map<string, Intl.NumberFormat>();

function percentText(progress: number, locale: Intl.LocalesArgument): string {
  const key = String(locale ?? "");
  let format = percentFormats.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(locale, { style: "percent" });
    percentFormats.set(key, format);
  }
  return format.format(progress);
}

/** An upload under way: a bar, determinate or not, named by its file. */
function FileProgress({
  name,
  progress,
}: {
  readonly name: string;
  readonly progress: number | null;
}) {
  const percent =
    progress === null
      ? null
      : Math.round(Math.min(Math.max(progress, 0), 1) * 100);
  return (
    <div
      className={classNames(
        "gridkit-forms-file-progress",
        percent === null && "is-indeterminate",
      )}
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent ?? undefined}
    >
      <div
        className="gridkit-forms-file-progress-bar"
        style={
          percent === null ? undefined : { inlineSize: `${String(percent)}%` }
        }
      />
    </div>
  );
}

/** What the item's status line says. */
function statusText(
  status: FileStatus,
  locale: Intl.LocalesArgument,
  strings: FormsMessages,
): string {
  switch (status.kind) {
    case "uploading":
      return strings.fileUploading(
        status.progress === null ? null : percentText(status.progress, locale),
      );
    case "uploaded":
      return strings.fileUploaded;
    case "failed":
      return status.message;
  }
}

/** An item's name: a link for an uploaded file with a `url`. */
export function FileName({ item }: { readonly item: FileItem }) {
  const name = itemName(item);
  return item.kind === "existing" && item.url !== undefined ? (
    <a
      className="gridkit-forms-file-name"
      href={item.url}
      target="_blank"
      rel="noreferrer"
    >
      {name}
    </a>
  ) : (
    <span className="gridkit-forms-file-name">{name}</span>
  );
}

/**
 * Keeps focus where it is as a button is pressed and moves it to the
 * button itself: WebKit focuses no button that is clicked.
 */
export function focusPressed(event: MouseEvent<HTMLButtonElement>): void {
  event.preventDefault();
  event.currentTarget.focus();
}

/**
 * A file input's items: each with its picture or icon, its name (a link
 * for an uploaded file with a `url`), its size, the app's upload status
 * and progress, and the buttons to try a failed upload again and to
 * remove it.
 */
export function FileList({
  items,
  status,
  previews,
  renderPreview,
  removable,
  disabled,
  locale,
  strings,
  onRemove,
}: FileListProps) {
  return (
    <ul className="gridkit-forms-file-list" role="list">
      {items.map((item) => {
        const name = itemName(item);
        const size = itemSize(item);
        const itemStatus = status?.[item.key];
        return (
          <li
            key={item.key}
            className={classNames(
              "gridkit-forms-file-item",
              itemStatus !== undefined && `is-${itemStatus.kind}`,
              item.kind === "existing" && "is-existing",
            )}
          >
            <FilePreview
              item={item}
              previews={previews}
              renderPreview={renderPreview}
            />
            <span className="gridkit-forms-file-body">
              <FileName item={item} />
              <span className="gridkit-forms-file-meta">
                {size !== undefined && (
                  <span className="gridkit-forms-file-size">
                    {formatFileSize(size, locale)}
                  </span>
                )}
                {itemStatus !== undefined && (
                  <span className="gridkit-forms-file-status">
                    {statusText(itemStatus, locale, strings)}
                  </span>
                )}
              </span>
              {itemStatus?.kind === "uploading" && (
                <FileProgress name={name} progress={itemStatus.progress} />
              )}
            </span>
            {itemStatus?.kind === "failed" &&
              itemStatus.retry !== undefined &&
              removable && (
                <button
                  type="button"
                  className="gridkit-forms-file-retry"
                  disabled={disabled}
                  onMouseDown={focusPressed}
                  onClick={itemStatus.retry}
                >
                  {strings.retry}
                </button>
              )}
            {removable && (
              <button
                type="button"
                className="gridkit-forms-file-remove"
                aria-label={strings.removeFile(name)}
                title={strings.removeFile(name)}
                disabled={disabled}
                onMouseDown={focusPressed}
                onClick={(event) => {
                  onRemove(item, event.nativeEvent);
                }}
              >
                <ClearIcon />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
