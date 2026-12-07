import { useCallback, useEffect, useRef, useState } from "react";
import {
  FileInput,
  type FileInputProps,
  type FileItem,
  type FileStatus,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter, type ReportedEvent } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

function itemName(item: FileItem): string {
  return item.kind === "file" ? item.file.name : item.name;
}

/** A value as the log shows it: the files' names. */
function names(value: unknown): unknown {
  return Array.isArray(value)
    ? (value as readonly FileItem[]).map(itemName)
    : value;
}

/** A `FileInput` reporting its events, with names in place of files, under `component`. */
function LoggedFileInput({
  component,
  onChange,
  ...props
}: FileInputProps & { readonly component: string }) {
  const reporter = useEventReporter(component);
  const log = (name: string) => (event: ReportedEvent) => {
    reporter(name)({
      ...event,
      value: names(event.value),
      previousValue: names(event.previousValue),
    });
  };
  return (
    <FileInput
      onFocus={log("onFocus")}
      onBeforeChange={log("onBeforeChange")}
      onChange={(event) => {
        log(`onChange (${event.source})`)(event);
        onChange?.(event);
      }}
      onValidate={log("onValidate")}
      onCommit={log("onCommit")}
      onBlur={log("onBlur")}
      onReject={(event) => {
        reporter("onReject")({
          value: event.rejections.map((rejection) => rejection.message),
        });
      }}
      {...props}
    />
  );
}

/** How far a fake upload moves on each tick, and how often it ticks. */
const STEP = 0.08;
const TICK_MS = 250;

/**
 * Fake uploads for the files a change adds: each one's progress climbs
 * on a timer, and every third upload fails once at 60%, with a retry that
 * starts it again. A removed file's timer stops, and so does every timer
 * on unmount.
 */
function useFakeUploads() {
  const [status, setStatus] = useState<Readonly<Record<string, FileStatus>>>(
    {},
  );
  const timers = useRef(new Map<string, number>());
  const started = useRef(0);

  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running.values()) {
        window.clearInterval(timer);
      }
      running.clear();
    };
  }, []);

  function report(key: string, next: FileStatus | null) {
    setStatus((current) => {
      if (next !== null) {
        return { ...current, [key]: next };
      }
      return Object.fromEntries(
        Object.entries(current).filter(([held]) => held !== key),
      );
    });
  }

  function stop(key: string) {
    window.clearInterval(timers.current.get(key));
    timers.current.delete(key);
  }

  function start(key: string, mayFail: boolean) {
    stop(key);
    started.current += 1;
    const fails = mayFail && started.current % 3 === 0;
    let progress = 0;
    report(key, { kind: "uploading", progress });
    timers.current.set(
      key,
      window.setInterval(() => {
        progress = Math.min(progress + STEP, 1);
        if (fails && progress >= 0.6) {
          stop(key);
          report(key, {
            kind: "failed",
            message: "The connection dropped",
            retry: () => {
              start(key, false);
            },
          });
        } else if (progress >= 1) {
          stop(key);
          report(key, { kind: "uploaded" });
        } else {
          report(key, { kind: "uploading", progress });
        }
      }, TICK_MS),
    );
  }

  /** Starts an upload for each file added and drops the removed ones'. */
  function follow(added: readonly FileItem[], removed: readonly FileItem[]) {
    for (const item of removed) {
      stop(item.key);
      report(item.key, null);
    }
    for (const item of added) {
      if (item.kind === "file") {
        start(item.key, true);
      }
    }
  }

  return { status, follow };
}

/** The avatar chosen, drawn large beside the field from its own object URL. */
function AvatarPreview({ file }: { readonly file: File | null }) {
  const attach = useCallback(
    (img: HTMLImageElement | null) => {
      if (img === null || file === null) {
        return;
      }
      const url = URL.createObjectURL(file);
      img.src = url;
      return () => {
        URL.revokeObjectURL(url);
      };
    },
    [file],
  );
  return (
    <div className="flex size-20 flex-none items-center justify-center overflow-hidden rounded-full border border-gridkit-line bg-gridkit-surface-muted text-xs text-gridkit-fg-muted">
      {file === null ? (
        "No photo"
      ) : (
        <img ref={attach} alt="" className="size-full object-cover" />
      )}
    </div>
  );
}

/** A small picture standing in for an uploaded image's thumbnail. */
const THUMBNAIL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#7aa7e0"/><circle cx="14" cy="14" r="5" fill="#fff"/><path d="M0 34 14 22l9 8 7-6 10 10v2H0z" fill="#2f5e9e"/></svg>',
)}`;

/** The files an edit form already holds, as the server hands them back. */
const UPLOADED: readonly FileItem[] = [
  {
    kind: "existing",
    key: "att-1041",
    name: "Signed contract.pdf",
    size: 482_000,
    type: "application/pdf",
    url: "#contract",
  },
  {
    kind: "existing",
    key: "att-1042",
    name: "Site photo.jpg",
    size: 1_830_000,
    type: "image/jpeg",
    url: "#photo",
    previewUrl: THUMBNAIL,
  },
  {
    kind: "existing",
    key: "att-1043",
    name: "Budget.xlsx",
    size: 96_000,
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
];

/**
 * `FileInput` in every state: an avatar with its picture, attachments
 * with fake uploads (every third fails once and can be retried), type and
 * size rejections, an edit form that already holds uploaded files, a
 * larger drop area, and the required, read-only and display states. The
 * page controls apply as everywhere, `readOnly` and `disabled` included.
 */
export function FileInputDemo() {
  const [avatar, setAvatar] = useState<File | null>(null);
  const [previews, setPreviews] = useState(true);
  const attachments = useFakeUploads();
  const edit = useFakeUploads();
  const dropArea = useRef<HTMLDivElement>(null);

  return (
    <DemoSection
      title="FileInput"
      description="Click the button or press Enter or Space to open the file dialog, drop files on it, or paste them while it has focus. Files are checked by type, size and count; the app uploads them and reports each one's progress."
    >
      <div className="flex flex-col gap-8">
        <div className="flex max-w-3xl flex-col gap-5">
          <Toggle label="Previews" checked={previews} onChange={setPreviews} />
          <div className="flex items-start gap-4">
            <AvatarPreview file={avatar} />
            <div className="min-w-0 flex-1">
              <DemoField
                label="Profile photo"
                description="A square picture works best."
              >
                <LoggedFileInput
                  component="FileInput: Avatar"
                  name="avatar"
                  accept="image/*"
                  maxSize={2_000_000}
                  previews={previews}
                  onChange={(event) => {
                    const [item] = event.value ?? [];
                    setAvatar(item?.kind === "file" ? item.file : null);
                  }}
                />
              </DemoField>
            </div>
          </div>
          <DemoField
            label="Attachments"
            description="Every third upload fails once: try it again."
          >
            <LoggedFileInput
              component="FileInput: Attachments"
              name="attachments"
              multiple
              accept=".pdf, .docx, image/*"
              maxSize={5_000_000}
              maxFiles={5}
              previews={previews}
              status={attachments.status}
              onChange={(event) => {
                attachments.follow(event.added, event.removed);
              }}
            />
          </DemoField>
        </div>
        <DemoGroup title="States">
          <DemoField
            label="Contract"
            description="A PDF of up to 1 MB: anything else is turned down."
          >
            <LoggedFileInput
              component="FileInput: Contract"
              accept=".pdf"
              maxSize={1_000_000}
            />
          </DemoField>
          <DemoField label="Site report attachments">
            <LoggedFileInput
              component="FileInput: Edit"
              multiple
              existingName="keep"
              defaultValue={UPLOADED}
              previews={previews}
              status={edit.status}
              onChange={(event) => {
                edit.follow(event.added, event.removed);
              }}
            />
          </DemoField>
          <div
            ref={dropArea}
            className="rounded-md border border-dashed border-gridkit-line p-3"
          >
            <p className="mb-2 text-xs text-gridkit-fg-muted">
              Files dropped anywhere in this box are added.
            </p>
            <DemoField label="Receipts">
              <LoggedFileInput
                component="FileInput: Drop area"
                multiple
                accept="image/*, .pdf"
                dropTarget={dropArea}
              />
            </DemoField>
          </div>
          <DemoField label="Signed form" required>
            <LoggedFileInput
              component="FileInput: Required"
              required
              message={{ text: "Upload the signed form.", severity: "error" }}
            />
          </DemoField>
          <DemoField label="Attachments (read-only)" readOnly>
            <LoggedFileInput
              component="FileInput: Read-only"
              multiple
              defaultValue={UPLOADED}
            />
          </DemoField>
          <DemoField label="Attachments (display)" mode="display">
            <LoggedFileInput
              component="FileInput: Display"
              multiple
              defaultValue={UPLOADED}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
