import { motion } from "framer-motion";
import { ArrowUpRight, Check, FileCode2, GitBranch, TerminalSquare, Webhook, X } from "lucide-react";
import type { Task } from "../lib/types";
import { ACTION_LABELS, relativeTime, truncate } from "../lib/format";
import { EngineTag, RiskBadge, RiskStripe, StatusBadge } from "./Badges";
import { navigate } from "../lib/router";

const ACTION_ICON = {
  shell_cmd: TerminalSquare,
  file_edit: FileCode2,
  git_push: GitBranch,
  api_call: Webhook,
} as const;

interface TaskCardProps {
  task: Task;
  busy?: boolean;
  onDecision?: (task: Task, decision: "approved" | "rejected") => void;
}

export function TaskCard({ task, busy = false, onDecision }: TaskCardProps) {
  const Icon = ACTION_ICON[task.actionType] ?? FileCode2;
  const pending = task.status === "pending";
  const summary = task.aiSummary?.split("\n").filter(Boolean) ?? [];

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.22 }}
      className="panel panel-hover group relative overflow-hidden pl-4"
    >
      <RiskStripe risk={task.riskLevel} />

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={task.status} />
            <RiskBadge risk={task.riskLevel} />
            <EngineTag engine={task.summaryEngine} />
            <span className="ml-auto text-[11px] text-faint sm:ml-0">{relativeTime(task.createdAt)}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/tasks/${task.id}`)}
            className="focus-ring mt-2.5 block w-full text-left"
          >
            <h3 className="flex items-center gap-1.5 text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-accent">
              {task.title}
              <ArrowUpRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </h3>
          </button>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <Icon className="size-3" />
              {ACTION_LABELS[task.actionType]}
            </span>
            <span>{task.agentName ?? "agent"}</span>
            <span className="mono text-faint">{truncate(task.externalTaskId, 28)}</span>
          </div>

          {summary.length > 0 && (
            <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted">
              {summary.slice(0, 2).join(" ")}
              {summary.length > 2 ? " …" : ""}
            </p>
          )}

          {task.affectedFiles.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {task.affectedFiles.slice(0, 4).map((file) => (
                <span
                  key={file}
                  className="mono max-w-[16rem] truncate rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10.5px] text-faint"
                >
                  {file}
                </span>
              ))}
              {task.affectedFiles.length > 4 && (
                <span className="text-[10.5px] text-faint">+{task.affectedFiles.length - 4} more</span>
              )}
            </div>
          )}
        </div>

        {pending && onDecision && (
          <div className="flex shrink-0 gap-2 sm:flex-col">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecision(task, "approved")}
              className="focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-approve/30 bg-approve/10 px-3 py-2 text-xs font-semibold text-approve transition hover:bg-approve/20 disabled:opacity-50 sm:flex-none"
            >
              <Check className="size-3.5" />
              Approve
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecision(task, "rejected")}
              className="focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-reject/30 bg-reject/10 px-3 py-2 text-xs font-semibold text-reject transition hover:bg-reject/20 disabled:opacity-50 sm:flex-none"
            >
              <X className="size-3.5" />
              Reject
            </button>
          </div>
        )}
      </div>
    </motion.article>
  );
}
