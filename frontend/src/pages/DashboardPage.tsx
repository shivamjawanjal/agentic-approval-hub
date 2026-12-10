import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Gauge,
  Inbox,
  ListChecks,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Timer,
} from "lucide-react";
import type { Health, Metrics, Pagination, Task } from "../lib/types";
import { ApiError, decideTask, fetchHealth, fetchMetrics, fetchTasks } from "../lib/api";
import { relativeTime, truncate } from "../lib/format";
import { MetricsBar, type Metric } from "../components/MetricsBar";
import { TaskCard } from "../components/TaskCard";
import { EmptyState, ErrorBanner, SkeletonList } from "../components/EmptyState";
import { Pager } from "../components/Pager";
import { Toast } from "../components/Overlays";

const STATUS_FILTERS = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
] as const;

const messageOf = (error: unknown) =>
  error instanceof ApiError || error instanceof Error ? error.message : "Unexpected error";

export function DashboardPage({ onOpenKey }: { onOpenKey: () => void }) {
  const [status, setStatus] = useState<string>("pending");
  const [risk, setRisk] = useState<string>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [metricsLocked, setMetricsLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: "good" | "bad" | "info"; message: string } | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const response = await fetchTasks({
          status: status === "all" ? undefined : status,
          risk: risk || undefined,
          search: search || undefined,
          page,
          limit: 20,
        });
        setTasks(response.data);
        setPagination(response.pagination);
        setError(null);
      } catch (requestError) {
        setError(messageOf(requestError));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [status, risk, search, page],
  );

  const loadMetrics = useCallback(async () => {
    try {
      const [metricsResponse, healthResponse] = await Promise.all([fetchMetrics(), fetchHealth()]);
      setMetrics(metricsResponse.data);
      setHealth(healthResponse.data);
      setMetricsLocked(false);
    } catch {
      setMetricsLocked(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void load(true);
      void loadMetrics();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [load, loadMetrics]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleDecision = async (task: Task, decision: "approved" | "rejected") => {
    setBusyId(task.id);
    try {
      await decideTask(task.id, decision);
      setToast({
        tone: decision === "approved" ? "good" : "bad",
        message: `${decision === "approved" ? "Approved" : "Rejected"} “${truncate(task.title, 48)}”`,
      });
      if (tasks.length === 1 && page > 1) setPage(page - 1);
      else await load(true);
      await loadMetrics();
    } catch (requestError) {
      setToast({ tone: "bad", message: messageOf(requestError) });
    } finally {
      setBusyId(null);
    }
  };

  const metricCards: Metric[] = useMemo(
    () => [
      {
        label: "Waiting",
        value: metrics ? String(metrics.totals.pending) : "—",
        hint: metrics ? (metrics.totals.pending > 0 ? "needs a human tap" : "queue is clear") : "metrics",
        icon: Inbox,
        tone: metrics && metrics.totals.pending > 0 ? "warn" : "good",
      },
      {
        label: "Approval rate",
        value: metrics?.rates.approvalRate !== null && metrics ? `${metrics.rates.approvalRate}%` : "—",
        hint: metrics ? `${metrics.rates.decidedTotal} decided` : "metrics",
        icon: Gauge,
      },
      {
        label: "Avg decision",
        value: metrics?.latency.avgApprovalSeconds != null ? formatSeconds(metrics.latency.avgApprovalSeconds) : "—",
        hint: "created → decided",
        icon: Timer,
      },
      {
        label: "High-risk blocked",
        value: metrics ? String(metrics.risk.highRiskBlocked) : "—",
        hint: metrics ? `${metrics.risk.high} high-risk seen` : "metrics",
        icon: ShieldAlert,
        tone: metrics && metrics.risk.highRiskBlocked > 0 ? "danger" : "default",
      },
      {
        label: "Decided",
        value: metrics ? String(metrics.totals.approved + metrics.totals.rejected) : "—",
        hint: metrics ? `${metrics.channels.web} web · ${metrics.channels.telegram} telegram` : "metrics",
        icon: ListChecks,
      },
      {
        label: "Alerts sent",
        value: metrics ? String(metrics.notifications.sent) : "—",
        hint: metrics ? `${metrics.notifications.failed} failed · ${metrics.notifications.skipped} skipped` : "metrics",
        icon: Send,
      },
    ],
    [metrics],
  );

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-faint">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-approve/70" />
              <span className="relative inline-flex size-1.5 rounded-full bg-approve" />
            </span>
            Human-in-the-loop control
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Approval queue</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">
            Local agents pause before risky actions. Review the AI brief, then approve or reject from here or Telegram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <StatusChip
            icon={Sparkles}
            label={health ? (health.gemini ? "Gemini AI" : "Rule engine") : "AI layer"}
            active={Boolean(health?.gemini)}
            muted={!health}
          />
          <StatusChip
            icon={Send}
            label={health ? (health.telegram ? "Telegram live" : "Telegram off") : "Notifier"}
            active={Boolean(health?.telegram)}
            muted={!health}
          />
          <StatusChip icon={Activity} label={error ? "API unreachable" : "API live"} active={!error} muted={false} />
        </div>
      </section>

      <MetricsBar metrics={metricCards} loading={!metrics && !metricsLocked} />

      {metricsLocked && (
        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
          <span>Execution metrics are protected.</span>
          <button
            type="button"
            onClick={onOpenKey}
            className="focus-ring rounded border border-line px-2 py-0.5 font-medium text-ink transition hover:border-line-strong"
          >
            Add console key
          </button>
        </div>
      )}

      <section className="panel p-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="scroll-x -mx-1 flex gap-1 px-1">
            {STATUS_FILTERS.map((filter) => {
              const active = status === filter.value;
              const count =
                metrics && filter.value === "pending"
                  ? metrics.totals.pending
                  : metrics && filter.value === "approved"
                    ? metrics.totals.approved
                    : null;

              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => {
                    setStatus(filter.value);
                    setPage(1);
                  }}
                  className={`focus-ring shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                    active
                      ? "bg-accent/15 text-accent shadow-[inset_0_0_0_1px_rgba(245,181,63,0.3)]"
                      : "text-muted hover:bg-panel-2 hover:text-ink"
                  }`}
                >
                  {filter.label}
                  {count !== null && count > 0 ? (
                    <span className="ml-1.5 rounded bg-panel-3 px-1 font-mono text-[10px] text-faint">{count}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:justify-end">
            <div className="relative min-w-0 flex-1 sm:max-w-[240px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search title or task id"
                className="focus-ring w-full rounded-lg border border-line bg-panel-2 py-1.5 pl-8 pr-3 text-[12px] text-ink placeholder:text-faint"
              />
            </div>

            <select
              value={risk}
              onChange={(event) => {
                setRisk(event.target.value);
                setPage(1);
              }}
              className="focus-ring rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[12px] text-muted"
              aria-label="Filter by risk"
            >
              <option value="">All risk</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <button
              type="button"
              onClick={() => {
                void load();
                void loadMetrics();
              }}
              className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[12px] font-medium text-muted transition hover:text-ink"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading && tasks.length === 0 ? (
        <SkeletonList count={4} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={status === "pending" ? Inbox : ListChecks}
          title={status === "pending" ? "Nothing waiting on you" : "No tasks match these filters"}
          description={
            status === "pending"
              ? "When a local agent hits a risky action it will pause here. Run `npm run demo` in the backend to simulate one."
              : "Try a different status, risk level or search term."
          }
        />
      ) : (
        <motion.div layout className="space-y-3">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <TaskCard key={task.id} task={task} busy={busyId === task.id} onDecision={handleDecision} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {pagination && <Pager pagination={pagination} onPage={setPage} />}

      {pagination && pagination.total > 0 && (
        <p className="text-center text-[10.5px] text-faint">
          Showing {tasks.length} of {pagination.total} · auto-refreshes every 10s · last task{" "}
          {tasks[0] ? relativeTime(tasks[0].createdAt) : "—"}
        </p>
      )}

      {toast && (
        <Toast tone={toast.tone} onClose={() => setToast(null)}>
          {toast.message}
        </Toast>
      )}
    </div>
  );
}

function formatSeconds(seconds: number): string {
  if (seconds < 1) return "<1s";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)}h`;
  return `${(seconds / 86400).toFixed(1)}d`;
}

function StatusChip({
  icon: Icon,
  label,
  active,
  muted,
}: {
  icon: typeof Activity;
  label: string;
  active: boolean;
  muted: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium ${
        muted
          ? "border-line bg-panel-2 text-faint"
          : active
            ? "border-approve/25 bg-approve/10 text-approve"
            : "border-line-strong bg-panel-2 text-muted"
      }`}
    >
      <Icon className="size-3" />
      {label}
    </span>
  );
}
