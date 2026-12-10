import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Braces,
  Clock3,
  FileCode2,
  History,
  RefreshCw,
  Sparkles,
  TerminalSquare,
  ScrollText,
} from "lucide-react";
import type { AuditEntry, Delivery, Task } from "../lib/types";
import { ApiError, decideTask, fetchAuditLogs, fetchTask, regenerateSummary } from "../lib/api";
import {
  ACTION_LABELS,
  clockTime,
  commandText,
  diffText,
  duration,
  logsText,
  payloadText,
  relativeTime,
} from "../lib/format";
import { navigate } from "../lib/router";
import { EngineTag, RiskBadge, StatusBadge } from "../components/Badges";
import { DecisionBar } from "../components/DecisionBar";
import { DiffViewer } from "../components/DiffViewer";
import { AuditTimeline } from "../components/AuditTimeline";
import { ErrorBanner } from "../components/EmptyState";
import { Toast } from "../components/Overlays";

const TABS = [
  { id: "brief", label: "AI brief", icon: Sparkles },
  { id: "diff", label: "Diff", icon: FileCode2 },
  { id: "command", label: "Command", icon: TerminalSquare },
  { id: "logs", label: "Logs", icon: ScrollText },
  { id: "payload", label: "Raw payload", icon: Braces },
  { id: "timeline", label: "Timeline", icon: History },
] as const;

type TabId = (typeof TABS)[number]["id"];

const messageOf = (error: unknown) =>
  error instanceof ApiError || error instanceof Error ? error.message : "Unexpected error";

export function TaskDetailPage({ taskId }: { taskId: string }) {
  const [task, setTask] = useState<Task | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [tab, setTab] = useState<TabId>("brief");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: "good" | "bad" | "info"; message: string } | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [taskResponse, auditResponse] = await Promise.all([
          fetchTask(taskId),
          fetchAuditLogs({ taskId, limit: 100 }),
        ]);
        setTask(taskResponse.data);
        setDeliveries(taskResponse.deliveries);
        setAudit(auditResponse.data);
        setError(null);
      } catch (requestError) {
        if (!silent) setError(messageOf(requestError));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [taskId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (task?.status !== "pending") return;
    const timer = window.setInterval(() => void load(true), 8000);
    return () => window.clearInterval(timer);
  }, [task?.status, load]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleDecision = async (decision: "approved" | "rejected", note?: string) => {
    if (!task) return;
    setBusy(true);
    try {
      const response = await decideTask(task.id, decision, note);
      setTask(response.data);
      setToast({ tone: decision === "approved" ? "good" : "bad", message: `Task ${decision}.` });
      await load(true);
    } catch (requestError) {
      setToast({ tone: "bad", message: messageOf(requestError) });
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!task) return;
    setSummarizing(true);
    try {
      const response = await regenerateSummary(task.id);
      setTask(response.data);
      setToast({ tone: "info", message: `Re-summarised with ${response.engine}.` });
      await load(true);
    } catch (requestError) {
      setToast({ tone: "bad", message: messageOf(requestError) });
    } finally {
      setSummarizing(false);
    }
  };

  const summaryLines = useMemo(() => task?.aiSummary?.split("\n").filter(Boolean) ?? [], [task?.aiSummary]);

  if (loading && !task) {
    return (
      <div className="space-y-4">
        <div className="panel h-28 animate-pulse bg-panel-2/40" />
        <div className="panel h-64 animate-pulse bg-panel-2/40" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error ?? "Task not found"} onRetry={() => void load()} />
        <button
          type="button"
          onClick={() => navigate("/queue")}
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] text-muted transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> Back to queue
        </button>
      </div>
    );
  }

  const hasDiff = Boolean(diffText(task));
  const hasCommand = Boolean(commandText(task));
  const hasLogs = Boolean(logsText(task));

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate("/queue")}
        className="focus-ring inline-flex items-center gap-1.5 text-[11.5px] font-medium text-faint transition hover:text-ink"
      >
        <ArrowLeft className="size-3.5" /> Approval queue
      </button>

      <header className="panel relative overflow-hidden p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={task.status} />
          <RiskBadge risk={task.riskLevel} />
          <EngineTag engine={task.summaryEngine} />
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-faint">
            <Clock3 className="size-3" />
            created {relativeTime(task.createdAt)}
          </span>
        </div>

        <h1 className="mt-2.5 text-xl font-semibold leading-snug tracking-tight text-ink sm:text-2xl">{task.title}</h1>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
          <span>{ACTION_LABELS[task.actionType]}</span>
          <span>·</span>
          <span>{task.agentName ?? task.agentId}</span>
          <span>·</span>
          <span className="mono text-faint">{task.externalTaskId}</span>
        </div>
      </header>

      <DecisionBar task={task} busy={busy} onDecide={handleDecision} />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">
        <section className="panel min-w-0 overflow-hidden">
          <div className="scroll-x flex items-center gap-0.5 border-b border-line px-2">
            {TABS.map((item) => {
              const Icon = item.icon;
              const empty =
                (item.id === "diff" && !hasDiff) ||
                (item.id === "command" && !hasCommand) ||
                (item.id === "logs" && !hasLogs) ||
                (item.id === "timeline" && audit.length === 0);

              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={`tab-underline focus-ring relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[12px] font-medium transition ${
                    tab === item.id ? "text-ink" : "text-faint hover:text-muted"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                  {empty ? <span className="size-1 rounded-full bg-line-strong" aria-hidden /> : null}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 sm:p-4">
            {tab === "brief" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[12px] font-semibold uppercase tracking-wider text-faint">AI brief</h2>
                    <p className="mt-0.5 text-[11px] text-faint">
                      {task.summaryEngine === "gemini" ? "Generated by Gemini from the raw diff." : "Deterministic rules (Gemini unavailable or disabled)."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    disabled={summarizing}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11px] font-medium text-muted transition hover:text-ink disabled:opacity-50"
                  >
                    <RefreshCw className={`size-3 ${summarizing ? "animate-spin" : ""}`} />
                    Re-summarise
                  </button>
                </div>

                {summaryLines.length > 0 ? (
                  <ul className="space-y-2">
                    {summaryLines.map((line, index) => (
                      <li key={index} className="flex gap-2.5 text-[13px] leading-relaxed text-ink">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent/70" />
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-faint">No summary yet.</p>
                )}

                {task.riskReasons.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-faint">Why this risk score</h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {task.riskReasons.map((reason) => (
                        <span
                          key={reason}
                          className={`rounded-md border px-2 py-1 text-[11px] ${
                            task.riskLevel === "high"
                              ? "border-reject/25 bg-reject/10 text-reject/90"
                              : task.riskLevel === "medium"
                                ? "border-warn/25 bg-warn/10 text-warn/90"
                                : "border-line bg-panel-2 text-muted"
                          }`}
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "diff" && <DiffViewer diff={diffText(task)} />}

            {tab === "command" && (
              <MonoBlock text={commandText(task)} placeholder="This task has no shell command." />
            )}

            {tab === "logs" && <MonoBlock text={logsText(task)} placeholder="No terminal output attached." />}

            {tab === "payload" && <MonoBlock text={payloadText(task)} placeholder="Empty payload." />}

            {tab === "timeline" && (
              <div>
                <AuditTimeline entries={audit} />
                {audit.length >= 100 && (
                  <p className="mt-3 text-[11px] text-faint">Showing the first 100 entries for this task.</p>
                )}
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="panel p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-faint">Task record</h2>
            <dl className="mt-2 space-y-2 text-[12px]">
              <MetaRow label="Task id" value={<span className="mono">{task.id}</span>} />
              <MetaRow label="Agent" value={task.agentName ?? task.agentId} />
              <MetaRow label="Action" value={ACTION_LABELS[task.actionType]} />
              <MetaRow label="Created" value={clockTime(task.createdAt)} />
              <MetaRow label="Decided" value={task.decidedAt ? `${clockTime(task.decidedAt)} · ${task.decidedBy ?? "—"}` : "—"} />
              <MetaRow label="Completed" value={task.completedAt ? clockTime(task.completedAt) : "—"} />
              <MetaRow
                label="Decision latency"
                value={task.decidedAt ? duration((new Date(task.decidedAt).getTime() - new Date(task.createdAt).getTime()) / 1000) : "—"}
              />
            </dl>
          </div>

          <div className="panel p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-faint">
              Affected files <span className="text-faint/70">({task.affectedFiles.length})</span>
            </h2>
            {task.affectedFiles.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {task.affectedFiles.map((file) => (
                  <li key={file} className="mono break-all rounded border border-line bg-panel-2 px-2 py-1 text-[10.5px] text-muted">
                    {file}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11.5px] text-faint">No files detected.</p>
            )}
          </div>

          <div className="panel p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-faint">Notifications</h2>
            {deliveries.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {deliveries.map((delivery) => (
                  <li key={delivery.id} className="flex items-center gap-2 text-[11.5px]">
                    <span
                      className={`size-1.5 rounded-full ${
                        delivery.deliveryStatus === "sent"
                          ? "bg-approve"
                          : delivery.deliveryStatus === "failed"
                            ? "bg-reject"
                            : "bg-line-strong"
                      }`}
                    />
                    <span className="text-muted">{delivery.channel}</span>
                    <span className="text-ink">{delivery.deliveryStatus}</span>
                    {delivery.messageId ? <span className="mono text-faint">#{delivery.messageId}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11.5px] text-faint">No notification attempted.</p>
            )}
          </div>
        </aside>
      </div>

      {toast && (
        <Toast tone={toast.tone} onClose={() => setToast(null)}>
          {toast.message}
        </Toast>
      )}
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-faint">{label}</dt>
      <dd className="min-w-0 break-all text-right text-muted">{value}</dd>
    </div>
  );
}

function MonoBlock({ text, placeholder }: { text: string; placeholder: string }) {
  if (!text.trim()) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-panel-2/60 p-6 text-center text-sm text-faint">
        {placeholder}
      </div>
    );
  }

  return (
    <pre className="mono scroll-x max-h-[62vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-[#080d13] p-3.5 text-[11.5px] leading-relaxed text-muted">
      {text}
    </pre>
  );
}
