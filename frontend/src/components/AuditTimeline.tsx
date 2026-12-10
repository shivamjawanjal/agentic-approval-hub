import { useState } from "react";
import {
  Check,
  Copy,
  FilePlus2,
  Flag,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { AuditEntry } from "../lib/types";
import { clockTime, shortId } from "../lib/format";

const EVENT_STYLE: Record<AuditEntry["eventType"], { icon: typeof Check; className: string }> = {
  CREATED: { icon: FilePlus2, className: "border-info/30 bg-info/10 text-info" },
  SUMMARIZED: { icon: Sparkles, className: "border-accent/30 bg-accent/10 text-accent" },
  NOTIFIED: { icon: Send, className: "border-info/30 bg-info/10 text-info" },
  APPROVED: { icon: Check, className: "border-approve/30 bg-approve/10 text-approve" },
  REJECTED: { icon: X, className: "border-reject/30 bg-reject/10 text-reject" },
  COMPLETED: { icon: ShieldCheck, className: "border-approve/30 bg-approve/10 text-approve" },
  EXPIRED: { icon: Flag, className: "border-line-strong bg-panel-3 text-faint" },
  AGENT_REGISTERED: { icon: UserPlus, className: "border-line-strong bg-panel-3 text-muted" },
};

export function CopyHash({ hash }: { hash: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={hash}
      className="focus-ring mono inline-flex items-center gap-1 rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-faint transition hover:text-ink"
    >
      {copied ? <Check className="size-2.5 text-approve" /> : <Copy className="size-2.5" />}
      {shortId(hash)}
    </button>
  );
}

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-faint">No audit entries yet.</p>;
  }

  return (
    <ol className="relative space-y-3 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-line">
      {entries.map((entry) => {
        const style = EVENT_STYLE[entry.eventType];
        const Icon = style.icon;
        const note = typeof entry.metadata.note === "string" ? entry.metadata.note : null;

        return (
          <li key={entry.id} className="relative flex gap-3 pl-0">
            <span className={`z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border ${style.className}`}>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 rounded-lg border border-line bg-panel-2/60 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold tracking-wide text-ink">{entry.eventType}</span>
                <span className="mono text-[10.5px] text-faint">#{entry.id}</span>
                <span className="ml-auto text-[10.5px] text-faint" title={entry.timestamp}>
                  {clockTime(entry.timestamp)}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                <span className="text-faint">by</span> {entry.actor}
              </p>
              {note ? <p className="mt-1 text-[11.5px] text-muted">“{note}”</p> : null}
              <div className="mt-1.5 flex items-center gap-1.5">
                <CopyHash hash={entry.entryHash} />
                {entry.prevHash ? (
                  <span className="mono text-[10px] text-faint">↩ {shortId(entry.prevHash)}</span>
                ) : (
                  <span className="mono text-[10px] text-faint">genesis</span>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
