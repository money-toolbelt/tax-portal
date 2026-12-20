// A sheet over the page: it slides up from the bottom edge, with a handle to
// drag it down; from 600 px a sheet other than a drill-down (`wide`) is
// centred. A native modal dialog, so focus stays inside, Escape closes it,
// and closing hands focus back to what opened it. (From 900 px the
// drill-downs are pages beside the list instead: see App.)

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Close } from "./icons";

const reducedMotion = () =>
  typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far down a drag must go to dismiss the sheet. */
const DISMISS_PX = 90;
const OUT_MS = 200;

export function Sheet({
  open,
  title,
  onClose,
  children,
  heading = true,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Show the title as the sheet's heading; off when the body has its own. */
  heading?: boolean;
  /** A drill-down screen: full height on a phone. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setLeaving(false);
      d.style.transform = "";
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    } else if (!open && d.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
      // Focus goes back to what opened the sheet. The dialog would do that
      // itself, but its content is gone by now, so focus has fallen out of it.
      const back = opener.current;
      opener.current = null;
      const lost = !document.activeElement || document.activeElement === document.body || d.contains(document.activeElement);
      if (back?.isConnected && back !== document.body && lost) back.focus({ preventScroll: true });
    }
  }, [open]);

  // One drill-down can lead to another inside the same sheet: each starts
  // at its top.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [title]);

  // Dismissing slides the sheet out first, unless motion is reduced.
  const dismiss = useCallback(() => {
    if (reducedMotion()) return onClose();
    setLeaving(true);
    setTimeout(onClose, OUT_MS);
  }, [onClose]);

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    drag.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !ref.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    ref.current.style.transform = `translateY(${d.dy}px)`;
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !ref.current) return;
    // Past the threshold the sheet slides out from where the finger left it
    // (the exit animation starts from this transform); short of it, it goes
    // back up.
    if (d.dy > DISMISS_PX) dismiss();
    else ref.current.style.transform = "";
  };

  return (
    <dialog
      ref={ref}
      className={`sheet${wide ? " sheet-wide" : ""}${leaving ? " sheet-leaving" : ""}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}

      onClose={() => open && onClose()}
      onClick={(e) => {
        // A tap on the backdrop (the dialog itself, outside its body) closes it.
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      {open && (
        <>
          <div
            className="sheet-head"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span className="sheet-grab" aria-hidden="true" />
            {heading ? <h2>{title}</h2> : <span className="sheet-spacer" />}
            <button type="button" className="icon-btn" aria-label="Close" onClick={dismiss}>
              <Close size={20} />
            </button>
          </div>
          <div className="sheet-body">{children}</div>
        </>
      )}
    </dialog>
  );
}
