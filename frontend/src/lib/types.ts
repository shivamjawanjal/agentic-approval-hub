export type RiskLevel = "low" | "medium" | "high";
export type TaskStatus = "pending" | "approved" | "rejected" | "completed" | "expired";
export type ActionType = "shell_cmd" | "file_edit" | "git_push" | "api_call";
export type DecisionChannel = "web" | "telegram" | "system";

export interface Task {
  id: string;
  agentId: string;
  agentName?: string;
  externalTaskId: string;
  title: string;
  actionType: ActionType;
  rawPayload: Record<string, unknown>;
  aiSummary: string | null;
  affectedFiles: string[];
  riskLevel: RiskLevel | null;
  riskReasons: string[];
  summaryEngine: string | null;
  status: TaskStatus;
  decidedBy: DecisionChannel | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
  completedAt: string | null;
}

export interface Delivery {
  id: number;
  taskId: string;
  channel: string;
  messageId: string | null;
  deliveryStatus: "queued" | "sent" | "failed" | "skipped";
  error: string | null;
  sentAt: string | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface AuditEntry {
  id: number;
  taskId: string | null;
  eventType:
    | "CREATED"
    | "SUMMARIZED"
    | "NOTIFIED"
    | "APPROVED"
    | "REJECTED"
    | "COMPLETED"
    | "EXPIRED"
    | "AGENT_REGISTERED";
  actor: string;
  metadata: Record<string, unknown>;
  prevHash: string | null;
  entryHash: string;
  timestamp: string;
}

export interface ChainStatus {
  valid: boolean;
  checked: number;
  head?: string | null;
  brokenAtId?: number;
}

export interface Metrics {
  generatedAt: string;
  totals: {
    tasks: number;
    pending: number;
    approved: number;
    rejected: number;
    completed: number;
    expired: number;
  };
  rates: {
    approvalRate: number | null;
    rejectionRate: number | null;
    decidedTotal: number;
  };
  latency: {
    avgApprovalSeconds: number | null;
    medianApprovalSeconds: number | null;
    oldestPendingSeconds: number | null;
  };
  risk: {
    low: number;
    medium: number;
    high: number;
    unclassified: number;
    highRiskBlocked: number;
  };
  channels: { web: number; telegram: number };
  notifications: { sent: number; failed: number; skipped: number };
}

export interface Health {
  status: string;
  uptimeSeconds: number;
  gemini: boolean;
  telegram: boolean;
  now: string;
}
