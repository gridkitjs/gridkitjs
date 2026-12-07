import type { InputHTMLAttributes, ReactNode, Ref, RefObject } from "react";
import type { GroupBaseProps } from "../choice/groupField";
import type {
  FileDetails,
  FileItem,
  FileRejection,
  FileStatus,
  FileValue,
} from "./fileInputModel";

/** What `onReject` is told: the files an action turned down. */
export interface FileRejectEvent {
  readonly rejections: readonly FileRejection[];
}

/** The props of a `FileInput`. */
export interface FileInputProps extends GroupBaseProps<FileValue, FileDetails> {
  /** The native file input's name, under which a plain form submits the value's files. */
  readonly name?: string | undefined;
  /** Several files; without it, a file chosen replaces the one held. */
  readonly multiple?: boolean | undefined;
  /**
   * The types taken, as the native attribute: `".pdf, image/*"`. The
   * dialog shows only these, and a dropped or pasted file is checked too.
   */
  readonly accept?: string | undefined;
  /** The largest file taken, in bytes. */
  readonly maxSize?: number | undefined;
  /** The smallest file taken, in bytes. Without it an empty file is turned down; `0` takes one. */
  readonly minSize?: number | undefined;
  /** With `multiple`, the most files held; those past it are turned down. */
  readonly maxFiles?: number | undefined;
  /**
   * Each item's upload, by its `key`, which the app keeps current while
   * it uploads: a progress bar, "Uploaded", or a failure with its message.
   */
  readonly status?: Readonly<Record<string, FileStatus>> | undefined;
  /** A larger area that takes dropped files; by default the input itself. */
  readonly dropTarget?: RefObject<HTMLElement | null> | undefined;
  /** Draws an image file as a small picture; otherwise an icon by type. Default true. */
  readonly previews?: boolean | undefined;
  /** Draws an item's preview your way, in place of the picture or the icon. */
  readonly renderPreview?: ((item: FileItem) => ReactNode) | undefined;
  /** The native attribute: on a phone, opens the camera (`"environment"`, `"user"`). */
  readonly capture?: InputHTMLAttributes<HTMLInputElement>["capture"];
  /**
   * The name under which a plain form submits the key of each `existing`
   * item still held, so the server knows which uploaded files to keep.
   */
  readonly existingName?: string | undefined;
  /** The text under the button, in place of the one built from `accept` and `maxSize`. */
  readonly hint?: ReactNode;
  /** Files turned down as they were added: wrong type, too large or small, empty, too many. */
  readonly onReject?: ((event: FileRejectEvent) => void) | undefined;
  /** The input's root element. */
  readonly ref?: Ref<HTMLDivElement> | undefined;
}
