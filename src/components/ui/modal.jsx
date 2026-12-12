import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

export function Modal({ isOpen, onClose, title, children, className }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className={cn(
        "relative z-50 w-full max-w-lg rounded-2xl bg-[var(--ff-surface)] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 mx-4",
        className
      )}>
        <div className="flex items-center justify-between pb-4 border-b border-[var(--ff-border)] mb-4">
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--ff-text-1)]">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-[var(--ff-text-3)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
