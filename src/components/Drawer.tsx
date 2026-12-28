import { useCallback, useEffect, useRef } from "react";

const LEAVE_MS = 180;

/** A sheet from the bottom on phones, a dialog in the middle on wide screens. It leaves the way it came. */
export function Drawer({
  label,
  className = "",
  onClose,
  children,
}: {
  /** The id of the heading inside. */
  label: string;
  className?: string;
  onClose: () => void;
  children: (close: () => void) => React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const leaving = useRef(0);
  useEffect(() => {
    // showModal gives the focus trap, Escape and the inert background for free.
    ref.current?.showModal();
    return () => clearTimeout(leaving.current);
  }, []);
  const close = useCallback(() => {
    const dialog = ref.current;
    if (!dialog || leaving.current) return;
    dialog.dataset.leaving = "true";
    leaving.current = window.setTimeout(() => dialog.close(), LEAVE_MS);
  }, []);
  return (
    <dialog
      ref={ref}
      className={`drawer ${className}`}
      aria-labelledby={label}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {children(close)}
    </dialog>
  );
}
