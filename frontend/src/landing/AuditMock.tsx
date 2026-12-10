import { Lock, ShieldCheck } from "lucide-react";

const ENTRIES = [
  { time: "14:11:02", event: "CREATED", actor: "agent:OpenCode-Dell", hash: "1d5e491a", tone: "text-info" },
  { time: "14:11:03", event: "SUMMARIZED", actor: "rules:fallback", hash: "5b0c2e77", tone: "text-accent" },
  { time: "14:11:03", event: "NOTIFIED", actor: "system:notifier", hash: "9f3a1c40", tone: "text-info" },
  { time: "14:13:18", event: "APPROVED", actor: "web-console", hash: "4a7d0f21", tone: "text-approve" },
  { time: "14:13:24", event: "COMPLETED", actor: "agent:OpenCode-Dell", hash: "28437c8c", tone: "text-approve" },
];

export function AuditMock() {
  return (
    <figure className="m-0">
      <div aria-hidden className="overflow-hidden rounded-xl border border-ink-deep/15 bg-night shadow-lift">
        <div className="flex items-center gap-2 border-b border-night-line px-3 py-2.5">
          <span className="text-[11px] font-semibold text-night-ink">Audit log</span>
          <span className="rounded border border-night-line bg-night-2 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-night-muted">
            Append only
          </span>
          <span className="ml-auto font-mono text-[9.5px] text-night-muted">page 1 of 1</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-approve/20 bg-approve/[0.06] px-3 py-2">
          <ShieldCheck className="size-3.5 text-approve" />
          <span className="text-[10.5px] font-semibold text-approve">Chain verified</span>
          <span className="text-[9.5px] text-night-muted">18 entries linked</span>
          <span className="ml-auto font-mono text-[9px] text-night-muted">head 28437c8c</span>
        </div>

        <div className="scroll-x">
          <table className="w-full border-collapse text-left text-[10.5px]">
            <thead>
              <tr className="border-b border-night-line font-mono text-[8.5px] uppercase tracking-[0.1em] text-night-muted">
                <th className="px-3 py-1.5 font-medium">Time</th>
                <th className="px-2 py-1.5 font-medium">Event</th>
                <th className="px-2 py-1.5 font-medium">Actor</th>
                <th className="px-3 py-1.5 font-medium">Hash</th>
              </tr>
            </thead>
            <tbody>
              {ENTRIES.map((entry) => (
                <tr key={entry.hash} className="border-b border-night-line/50 last:border-0">
                  <td className="whitespace-nowrap px-3 py-1.5 font-mono text-night-muted">{entry.time}</td>
                  <td className={`px-2 py-1.5 font-mono text-[9.5px] ${entry.tone}`}>{entry.event}</td>
                  <td className="max-w-[7.5rem] truncate px-2 py-1.5 text-night-muted">{entry.actor}</td>
                  <td className="px-3 py-1.5 font-mono text-night-muted">{entry.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-1.5 border-t border-night-line px-3 py-2 text-[9.5px] text-night-muted">
          <Lock className="size-3" />
          UPDATE and DELETE are rejected by the database, including raw SQL.
        </div>
      </div>

      <figcaption className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted-deep">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-deep/70" />
        Each row stores the previous hash. Verification walks the chain from the first entry to the head.
      </figcaption>
    </figure>
  );
}
