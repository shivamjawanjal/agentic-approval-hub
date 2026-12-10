import { useEffect, useState, type ReactNode } from "react";
import { KeyRound, X } from "lucide-react";
import { getStoredKey, setStoredKey } from "../lib/api";

export function KeyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [value, setValue] = useState(() => getStoredKey());

  useEffect(() => {
    if (open) setValue(getStoredKey());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const save = () => {
    setStoredKey(value.trim());
    onClose();
    window.location.reload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="key-dialog-title"
        className="panel w-full max-w-md rounded-b-none p-5 sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
              <KeyRound className="size-4" />
            </span>
            <div>
              <h2 id="key-dialog-title" className="text-sm font-semibold text-ink">
                Console access key
              </h2>
              <p className="text-[11px] text-muted">Stored only in this browser’s localStorage.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring rounded-lg p-1 text-faint transition hover:bg-panel-2 hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <label className="mt-4 block text-[11px] font-medium uppercase tracking-wider text-faint" htmlFor="api-key">
          Web API key
        </label>
        <input
          id="api-key"
          type="password"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
          }}
          placeholder="x-web-key value (leave empty in local demo mode)"
          className="focus-ring mono mt-1.5 w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-[12.5px] text-ink placeholder:text-faint"
        />
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Only needed when the backend sets <span className="mono text-ink">WEB_API_KEY</span>. In local demo mode the
          endpoints are open.
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={save}
            className="focus-ring flex-1 rounded-lg border border-accent/40 bg-accent/15 px-3 py-2 text-[12.5px] font-semibold text-accent transition hover:bg-accent/25"
          >
            Save & reload
          </button>
          <button
            type="button"
            onClick={() => {
              setValue("");
              setStoredKey("");
              onClose();
              window.location.reload();
            }}
            className="focus-ring rounded-lg border border-line px-3 py-2 text-[12.5px] font-medium text-muted transition hover:bg-panel-2 hover:text-ink"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toast({
  tone,
  children,
  onClose,
}: {
  tone: "good" | "bad" | "info";
  children: ReactNode;
  onClose: () => void;
}) {
  const styles = {
    good: "border-approve/40 bg-approve/15 text-approve",
    bad: "border-reject/40 bg-reject/15 text-reject",
    info: "border-info/40 bg-info/15 text-info",
  } as const;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 sm:bottom-6">
      <div
        role="status"
        className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium shadow-panel backdrop-blur ${styles[tone]}`}
      >
        <span className="min-w-0 flex-1">{children}</span>
        <button type="button" onClick={onClose} className="focus-ring rounded p-0.5 opacity-70 hover:opacity-100">
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
