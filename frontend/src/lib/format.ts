import type { ActionType, RiskLevel, TaskStatus } from "./types";

export const ACTION_LABELS: Record<ActionType, string> = {
  shell_cmd: "Shell command",
  file_edit: "File edit",
  git_push: "Git push",
  api_call: "API call",
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Completed",
  expired: "Expired",
};

export const RISK_LABELS: Record<RiskLevel, string> = {
  low: "Low risk",
  medium: "Medium risk",
  high: "High risk",
};

export function relativeTime(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "—";
  const delta = Math.max(0, Math.round((now - then) / 1000));

  if (delta < 10) return "just now";
  if (delta < 60) return `${delta}s ago`;
  if (delta < 3600) return `${Math.floor(delta / 60)}m ago`;
  if (delta < 86400) return `${Math.floor(delta / 3600)}h ago`;
  return `${Math.floor(delta / 86400)}d ago`;
}

export function duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "—";
  if (seconds < 1) return "<1s";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)}h`;
  return `${(seconds / 86400).toFixed(1)}d`;
}

export function percent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value}%`;
}

export function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function shortId(id: string): string {
  return id.length > 10 ? id.slice(0, 8) : id;
}

export function truncate(value: string, max = 90): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function payloadText(task: { rawPayload: Record<string, unknown> }): string {
  return JSON.stringify(task.rawPayload, null, 2);
}

export function diffText(task: { rawPayload: Record<string, unknown> }): string {
  const value = task.rawPayload.diff ?? task.rawPayload.patch;
  return typeof value === "string" ? value : "";
}

export function commandText(task: { rawPayload: Record<string, unknown> }): string {
  const value = task.rawPayload.command ?? task.rawPayload.cmd;
  return typeof value === "string" ? value : "";
}

export function logsText(task: { rawPayload: Record<string, unknown> }): string {
  const value = task.rawPayload.logs ?? task.rawPayload.output;
  return typeof value === "string" ? value : "";
}
