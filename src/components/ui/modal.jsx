import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

export function Modal({ isOpen, onClose, title, children, className }) {
  const dialog = React.useRef(null);
  const titleId = React.useId();
  React.useEffect(() => {
    const el = dialog.current;
    if (!isOpen || !el) return;
    el.showModal();
    return () => el.close();
  }, [isOpen]);
  if (!isOpen) return null;

  return (
    <dialog ref={dialog} aria-labelledby={titleId} className={cn(
      "staff-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl p-6 shadow-2xl", className
    )}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
      }}>
        <div className="flex items-center justify-between pb-4 border-b border-[var(--ff-border)] mb-4">
          <h2 id={titleId} className="text-[18px] font-semibold tracking-tight text-[var(--ff-text-1)]">{title}</h2>
          <button
            type="button" onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-[var(--ff-text-3)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div>{children}</div>
    </dialog>
  );
}
