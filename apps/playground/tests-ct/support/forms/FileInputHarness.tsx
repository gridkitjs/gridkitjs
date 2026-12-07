import { useRef, useState } from "react";
import {
  Field,
  FileInput,
  TextInput,
  type FieldMode,
  type FileDetails,
  type FileItem,
  type FileStatus,
  type ShowMessages,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";
import { keepFocus } from "./SelectHarness";

export interface FileInputHarnessProps {
  readonly multiple?: boolean;
  readonly accept?: string;
  readonly maxSize?: number;
  readonly minSize?: number;
  readonly maxFiles?: number;
  readonly required?: boolean;
  /** Starts with two uploaded files, "contract.pdf" (with a link) and "logo.png". */
  readonly existing?: boolean;
  /** Every file added starts uploading at 40%, which the harness's buttons move on. */
  readonly uploads?: boolean;
  /** Takes files dropped anywhere on a larger area around the field. */
  readonly dropArea?: boolean;
  readonly previews?: boolean;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly showMessages?: ShowMessages;
}

export const EXISTING: readonly FileItem[] = [
  {
    kind: "existing",
    key: "doc-1",
    name: "contract.pdf",
    size: 245_000,
    type: "application/pdf",
    url: "#contract",
  },
  { kind: "existing", key: "doc-2", name: "logo.png", type: "image/png" },
];

/** Any event of a file input, whose details carry items. */
type FileEvent = Omit<AnyFieldEvent, "added" | "removed" | "rejected"> &
  Partial<FileDetails>;

/** An item as the log keeps it: its name. */
function itemText(item: FileItem): string {
  return item.kind === "file" ? item.file.name : item.name;
}

function names(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((item) => itemText(item as FileItem))
    : value;
}

/** A file input's event as the log keeps it: names in place of items and files. */
function loggable(event: FileEvent): AnyFieldEvent {
  return {
    ...event,
    value: names(event.value),
    previousValue: names(event.previousValue),
    ...(event.added === undefined
      ? {}
      : {
          added: event.added.map(itemText),
          removed: (event.removed ?? []).map(itemText),
          rejected: (event.rejected ?? []).map(
            (rejection) => `${rejection.file.name}: ${rejection.reason}`,
          ),
        }),
  };
}

/**
 * A `FileInput` of attachments in a `Field` labelled "Attachments", inside
 * a `<form>` between a "Before" and an "After" field, submitting its files
 * under "attachments" and the kept uploaded files' keys under "keep".
 * Every handler call is logged in order in the "Events" list, with names
 * in place of items; a submit writes the form's `FormData` to
 * "submitted" (a file as `name (size)`), a rejection writes its files and
 * reasons to "rejected", and "Reset" resets the form. With `uploads`, the
 * buttons "Finish uploads" and "Fail uploads" move every upload on.
 */
export default function FileInputHarness({
  multiple,
  accept,
  maxSize,
  minSize,
  maxFiles,
  required,
  existing = false,
  uploads = false,
  dropArea = false,
  previews,
  mode,
  readOnly,
  disabled,
  showMessages,
}: FileInputHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("");
  const [rejected, setRejected] = useState("");
  const [status, setStatus] = useState<Readonly<Record<string, FileStatus>>>(
    {},
  );
  const [retries, setRetries] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const log = (name: string) => (event: FileEvent) => {
    record(name)(loggable(event));
  };
  const setAll = (next: FileStatus) => {
    setStatus((current) =>
      Object.fromEntries(Object.keys(current).map((key) => [key, next])),
    );
  };

  return (
    <div>
      <p data-testid="submitted">{submitted}</p>
      <p data-testid="rejected">{rejected}</p>
      <p data-testid="retries">{retries}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      {uploads && (
        <>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => {
              setAll({ kind: "uploaded" });
            }}
          >
            Finish uploads
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => {
              setAll({
                kind: "failed",
                message: "The server refused it",
                retry: () => {
                  setRetries((count) => count + 1);
                },
              });
            }}
          >
            Fail uploads
          </button>
        </>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(
            JSON.stringify(
              [...data.entries()].map(([key, entry]) => [
                key,
                typeof entry === "string"
                  ? entry
                  : `${entry.name} (${String(entry.size)})`,
              ]),
            ),
          );
        }}
      >
        <TextInput label="Before" />
        <div
          ref={area}
          data-testid="drop-area"
          style={dropArea ? { padding: "2rem" } : undefined}
        >
          <Field label="Attachments" required={required}>
            <FileInput
              name="attachments"
              existingName="keep"
              multiple={multiple}
              accept={accept}
              maxSize={maxSize}
              minSize={minSize}
              maxFiles={maxFiles}
              defaultValue={existing ? EXISTING : null}
              status={uploads ? status : undefined}
              dropTarget={dropArea ? area : undefined}
              previews={previews}
              mode={mode}
              readOnly={readOnly}
              disabled={disabled}
              showMessages={showMessages}
              onFocus={log("onFocus")}
              onBeforeChange={log("onBeforeChange")}
              onChange={(event) => {
                log("onChange")(event);
                if (uploads) {
                  setStatus((current) => ({
                    ...current,
                    ...Object.fromEntries(
                      event.added.map((item) => [
                        item.key,
                        { kind: "uploading", progress: 0.4 } as const,
                      ]),
                    ),
                  }));
                }
              }}
              onValidate={log("onValidate")}
              onBeforeCommit={log("onBeforeCommit")}
              onCommit={log("onCommit")}
              onBlur={log("onBlur")}
              onReject={(event) => {
                setRejected(
                  event.rejections
                    .map(
                      (rejection) =>
                        `${rejection.file.name}: ${rejection.reason}`,
                    )
                    .join("; "),
                );
              }}
            />
          </Field>
        </div>
        <TextInput label="After" />
        <button type="submit" onMouseDown={keepFocus}>
          Submit
        </button>
        <button type="reset" onMouseDown={keepFocus}>
          Reset
        </button>
      </form>
      <EventList events={events} />
    </div>
  );
}
