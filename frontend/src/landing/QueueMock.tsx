import type { ReactNode } from "react";
import { Check, Lock, Send, ShieldCheck, X } from "lucide-react";

function Dot() {
  return <span className="size-2.5 rounded-full bg-[#2b3542]" />;
}

function Tag({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] ${className}`}>
      {children}
    </span>
  );
}

export function QueueMock() {
  return (
    <figure className="m-0">
      <div aria-hidden className="overflow-hidden rounded-xl border border-ink-deep/15 bg-white shadow-lift">
        <div className="flex items-center gap-2 border-b border-night-line bg-night px-3 py-2.5">
          <div className="flex gap-1.5">
            <Dot />
            <Dot />
            <Dot />
          </div>
          <div className="mx-auto flex items-center gap-1.5 rounded-[5px] border border-night-line bg-night-2 px-2.5 py-1 font-mono text-[10px] text-night-muted">
            <Lock className="size-2.5" />
            localhost:4000/queue
          </div>
          <span className="hidden font-mono text-[9.5px] uppercase tracking-wider text-night-muted sm:block">local</span>
        </div>

        <div className="bg-night p-3 sm:p-4">
          <div className="rounded-lg border border-night-line bg-night-2 p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="border-warn/30 bg-warn/10 text-warn">Waiting</Tag>
              <Tag className="border-reject/35 bg-reject/10 text-reject">High risk</Tag>
              <Tag className="border-night-line bg-night-3 text-night-muted">Rules</Tag>
              <span className="ml-auto font-mono text-[9.5px] text-night-muted">2m ago</span>
            </div>

            <h3 className="mt-2.5 text-[14px] font-semibold leading-snug text-night-ink">
              Purge stale caches and reload environment
            </h3>
            <p className="mt-1 font-mono text-[10px] text-night-muted">OpenCode-Dell paused · demo-3381</p>

            <ul className="mt-2.5 space-y-1.5">
              {[
                "Shell command touching 2 paths in the project root.",
                "Risk high: destructive delete (rm -rf); touches .env secrets.",
                "Recommend rejecting until the .env impact is verified.",
              ].map((line) => (
                <li key={line} className="flex gap-2 text-[11px] leading-snug text-night-muted">
                  <span className="mt-[5px] size-1 shrink-0 rounded-full bg-accent/80" />
                  {line}
                </li>
              ))}
            </ul>

            <div className="mt-3 overflow-x-auto rounded-md border border-night-line bg-[#090d12] px-2.5 py-2 font-mono text-[10.5px] text-night-muted">
              <span className="text-reject">rm -rf</span> ./tmp/cache <span className="text-warn">.env.local</span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] text-night-muted">Waiting on a human</span>
              <span className="ml-auto flex gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-approve/35 bg-approve/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-approve">
                  <Check className="size-3" />
                  Approve
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-reject/35 bg-reject/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-reject">
                  <X className="size-3" />
                  Reject
                </span>
              </span>
            </div>
          </div>

          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-night-line bg-night-2 p-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-approve">
                <ShieldCheck className="size-3" />
                Chain verified
              </div>
              <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-night-muted">
                18 entries linked by SHA-256
                <br />
                head 28437c8c
              </p>
              <div className="mt-2 space-y-1 border-t border-night-line pt-2 font-mono text-[9px] text-night-muted">
                <p className="flex justify-between gap-2">
                  <span className="text-night-ink/80">CREATED</span>
                  <span>1d5e491a</span>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-night-ink/80">NOTIFIED</span>
                  <span>9f3a1c40</span>
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-rule bg-paper p-2.5 text-ink-deep">
              <div className="flex items-center gap-1.5">
                <span className="grid size-5 place-items-center rounded bg-ink-deep text-paper">
                  <Send className="size-2.5" />
                </span>
                <span className="text-[10px] font-semibold">Approval Hub</span>
                <span className="font-mono text-[8.5px] uppercase tracking-wider text-muted-deep">bot</span>
              </div>
              <p className="mt-1.5 text-[10px] font-medium leading-snug">High risk · shell command</p>
              <p className="mt-0.5 text-[10px] leading-snug text-muted-deep">Purge stale caches and reload environment</p>
              <div className="mt-2 flex gap-1.5">
                <span className="flex-1 rounded-[5px] border border-approve/40 bg-approve/10 py-1 text-center text-[9.5px] font-semibold text-[#15803d]">
                  Approve
                </span>
                <span className="flex-1 rounded-[5px] border border-reject/40 bg-reject/10 py-1 text-center text-[9.5px] font-semibold text-[#b3261e]">
                  Reject
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <figcaption className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted-deep">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-deep/70" />
        The queue in the running console. The command stays paused until a decision is written to the ledger.
      </figcaption>
    </figure>
  );
}
