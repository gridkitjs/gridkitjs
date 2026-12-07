import {
  attachFileDrop,
  attachFilePaste,
  type FileArrival,
} from "@gridkitjs/forms-dom";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

type OnFiles = (
  files: readonly File[],
  how: FileArrival,
  nativeEvent: Event,
) => void;

/**
 * Takes files dropped on `dropTarget` (the input's `root` without one) and
 * pasted inside `root`, through forms-dom's `attachFileDrop` and
 * `attachFilePaste`, attached in an effect that detaches them; it runs
 * after the commit's refs are set, so a `dropTarget` around the input is
 * in place. Returns whether files are dragged over the target.
 */
export function useFileArrivals(
  root: HTMLElement | null,
  dropTarget: RefObject<HTMLElement | null> | undefined,
  disabled: boolean,
  onFiles: OnFiles,
): boolean {
  const [dragging, setDragging] = useState(false);
  const latest = useRef(onFiles);
  useLayoutEffect(() => {
    latest.current = onFiles;
  });
  useEffect(() => {
    const target = dropTarget?.current ?? root;
    if (target === null || root === null) {
      return undefined;
    }
    const options = {
      disabled,
      onFiles: (
        files: readonly File[],
        how: FileArrival,
        nativeEvent: Event,
      ) => {
        latest.current(files, how, nativeEvent);
      },
    };
    const drop = attachFileDrop(target, {
      ...options,
      onDragChange: setDragging,
    });
    const paste = attachFilePaste(root, options);
    return () => {
      drop.detach();
      paste.detach();
    };
  }, [root, dropTarget, disabled]);
  return dragging;
}
