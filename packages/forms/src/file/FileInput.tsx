import { fileHint } from "@gridkitjs/forms-core";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefCallback,
} from "react";
import { useGroupHandle } from "../choice/groupField";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { setRef } from "../refs";
import { useFormSettings } from "../settings";
import {
  densityClass,
  InputFrame,
  joinIds,
  OwnMessages,
  UploadIcon,
  useOwnMessagesId,
} from "../text/parts";
import { useRootFocus } from "../useRootFocus";
import { FileList, FileName, focusPressed } from "./FileList";
import type { FileInputProps } from "./fileInputProps";
import { useFileArrivals } from "./useFileArrivals";
import { useFileInputField } from "./useFileInputField";

const DROP_ZONE = ".gridkit-forms-file-input-drop-zone";
const REMOVE = ".gridkit-forms-file-remove";

/** Where focus goes into the input: its button, or the first remove button while read-only. */
function fileFocusTarget(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(`${DROP_ZONE}, ${REMOVE}`);
}

/**
 * After a removal, focus goes to the remove button that took the removed
 * one's place, else the last, else the input's button, so it is not lost
 * with the button that was pressed.
 */
function useFocusAfterRemoval(
  root: HTMLElement | null,
): (index: number) => void {
  const removedAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    const index = removedAt.current;
    removedAt.current = null;
    if (index === null || root === null) {
      return;
    }
    const buttons = root.querySelectorAll<HTMLElement>(REMOVE);
    const next =
      buttons[Math.min(index, buttons.length - 1)] ??
      root.querySelector<HTMLElement>(DROP_ZONE);
    next?.focus();
  });
  return useCallback((index: number) => {
    removedAt.current = index;
  }, []);
}

function FileInputControl({
  multiple = false,
  accept,
  maxSize,
  minSize,
  maxFiles,
  status,
  dropTarget,
  previews = true,
  renderPreview,
  capture,
  name,
  existingName,
  hint,
  onReject,
  ref,
  handleRef,
  validate,
  density,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: FileInputProps) {
  const settings = useFormSettings();
  const limits = useMemo(
    () => ({ accept, maxSize, minSize, maxFiles }),
    [accept, maxSize, minSize, maxFiles],
  );
  const file = useFileInputField({
    field: { ...props, name: existingName },
    multiple,
    limits,
    validate,
    onReject,
  });
  const { choice, items, root, setRoot, setNative, add, remove, hiddenInputs } =
    file;
  const { controller, controlId, strings, locale, readOnly, disabled } = choice;
  const { setControl } = choice;
  const display = choice.mode === "display";
  const ownMessagesId = useOwnMessagesId(controlId);
  const setRootRef = useCallback<RefCallback<HTMLDivElement>>(
    (element) => {
      setRoot(element);
      const release = setRef(ref, element);
      return () => {
        setRoot(null);
        release?.();
      };
    },
    [ref, setRoot],
  );
  useRootFocus(root, controller);
  useGroupHandle(handleRef, controller, root, fileFocusTarget);
  const focusAfterRemoval = useFocusAfterRemoval(root);
  const dragging = useFileArrivals(
    root,
    dropTarget,
    disabled || readOnly || display,
    add,
  );

  const hintText =
    hint ?? fileHint({ accept, maxSize }, { locale, messages: strings });
  const hintId = `${controlId}-hint`;
  const buttonTextId = `${controlId}-button`;
  const rootClass = classNames(
    "gridkit-forms-file-input",
    multiple && "is-multiple",
    items.length === 0 && "is-empty",
    dragging && "is-dragging",
    disabled && "is-disabled",
    readOnly && "is-readonly",
    display && "is-display",
    choice.severity !== null && `is-${choice.severity}`,
    densityClass(density ?? settings.density),
    className,
  );

  if (display) {
    return (
      <div ref={setRootRef} className={rootClass} style={style}>
        {items.length === 0 ? (
          <DisplayValue text="" emptyText={strings.emptyValue} />
        ) : (
          <ul className="gridkit-forms-file-list" role="list">
            {items.map((item) => (
              <li key={item.key} className="gridkit-forms-file-item">
                <FileName item={item} />
              </li>
            ))}
          </ul>
        )}
        {hiddenInputs}
      </div>
    );
  }

  const labelledBy =
    ariaLabelledBy ??
    (ariaLabel === undefined ? choice.fieldLabelId : controlId);

  return (
    <>
      <div ref={setRootRef} className={rootClass} style={style}>
        {!readOnly && (
          <button
            ref={setControl}
            type="button"
            id={controlId}
            className="gridkit-forms-file-input-drop-zone"
            disabled={disabled}
            aria-label={ariaLabel}
            // The hint is part of the name: text shown inside a button that
            // its name leaves out fails WCAG's label in name (2.5.3).
            aria-labelledby={joinIds(
              labelledBy,
              buttonTextId,
              hintText != null && hintId,
            )}
            aria-describedby={joinIds(
              choice.describedBy,
              ownMessagesId,
              ariaDescribedBy,
            )}
            aria-invalid={choice.invalid || undefined}
            onMouseDown={focusPressed}
            onClick={() => {
              root
                ?.querySelector<HTMLInputElement>(
                  ".gridkit-forms-file-input-control",
                )
                ?.click();
            }}
          >
            <span className="gridkit-forms-file-input-icon" aria-hidden="true">
              <UploadIcon />
            </span>
            <span className="gridkit-forms-file-input-button" id={buttonTextId}>
              {dragging ? strings.dropFiles : strings.chooseFiles(multiple)}
            </span>
            {/* Keeps the text and the hint apart in the button's text. */}
            {hintText != null && " "}
            {hintText != null && (
              <span className="gridkit-forms-file-input-hint" id={hintId}>
                {hintText}
              </span>
            )}
          </button>
        )}
        <input
          ref={setNative}
          type="file"
          className="gridkit-forms-file-input-control gridkit-forms-sr-only"
          name={name}
          form={props.form}
          multiple={multiple}
          accept={accept}
          capture={capture}
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          onChange={(event) => {
            add(
              [...(event.currentTarget.files ?? [])],
              "picker",
              event.nativeEvent,
            );
          }}
        />
        {items.length > 0 && (
          <FileList
            items={items}
            status={status}
            previews={previews}
            renderPreview={renderPreview}
            removable={!readOnly}
            disabled={disabled}
            locale={locale}
            strings={strings}
            onRemove={(item, nativeEvent) => {
              focusAfterRemoval(items.indexOf(item));
              remove(item, nativeEvent);
            }}
          />
        )}
        {hiddenInputs}
      </div>
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </>
  );
}

/**
 * A file input: a button that opens the file dialog and takes files
 * dropped on it (or on a larger `dropTarget`) or pasted while focus is in
 * it, checking each against `accept`, `maxSize`, `minSize` and
 * `maxFiles`, and the list of files held, each with a picture or an icon,
 * its size, a remove button and the progress of the upload the app runs
 * (`status`). Its value is the list of items, `null` when empty: files
 * added, and files uploaded earlier that an edit form hands back. It
 * never uploads. Every add or removal commits at once (`source` and
 * `trigger` `"picker"`, `"drop"`, `"paste"` or `"remove"`), and a file
 * turned down shows why at once. In a plain `<form>` the native file
 * input under `name` submits the files, and `existingName` the kept
 * uploaded items' keys.
 *
 * Inside a `Field` the field's label names the button; outside one,
 * `label` and `description` draw a `Field` around it.
 */
export function FileInput(props: FileInputProps) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      <FileInputControl {...props} />
    </InputFrame>
  );
}
