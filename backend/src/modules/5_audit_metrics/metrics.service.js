const RISK_ORDER = { low: 1, medium: 2, high: 3 };

const round = (value, digits = 1) => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const median = (values) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

const secondsBetween = (fromIso, toIso) => (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000;

/**
 * Module 5 — execution metrics derived from the task ledger.
 */
export function createMetricsService({ tasks, deliveries }) {
  return {
    snapshot() {
      const byStatus = tasks.countsByStatus();
      const byRisk = tasks.countsByRisk();
      const byChannel = tasks.decisionsByChannel();
      const decided = tasks.decidedRows();

      const completed = (byStatus.approved ?? 0) + (byStatus.completed ?? 0);
      const rejected = byStatus.rejected ?? 0;
      const decidedTotal = completed + rejected;

      const latencies = decided
        .filter((row) => row.decided_at)
        .map((row) => secondsBetween(row.created_at, row.decided_at))
        .filter((value) => Number.isFinite(value) && value >= 0);

      const pendingAges = tasks
        .pendingRows()
        .map((row) => secondsBetween(row.created_at, new Date().toISOString()))
        .filter((value) => Number.isFinite(value) && value >= 0);

      const deliveryCounts = deliveries.counts();

      return {
        generatedAt: new Date().toISOString(),
        totals: {
          tasks: Object.values(byStatus).reduce((sum, value) => sum + value, 0),
          pending: byStatus.pending ?? 0,
          approved: completed,
          rejected,
          completed: byStatus.completed ?? 0,
          expired: byStatus.expired ?? 0,
        },
        rates: {
          approvalRate: decidedTotal ? round((completed / decidedTotal) * 100) : null,
          rejectionRate: decidedTotal ? round((rejected / decidedTotal) * 100) : null,
          decidedTotal,
        },
        latency: {
          avgApprovalSeconds: latencies.length ? round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null,
          medianApprovalSeconds: latencies.length ? round(median(latencies)) : null,
          oldestPendingSeconds: pendingAges.length ? round(Math.max(...pendingAges)) : null,
        },
        risk: {
          low: byRisk.low ?? 0,
          medium: byRisk.medium ?? 0,
          high: byRisk.high ?? 0,
          unclassified: byRisk.unknown ?? 0,
          highRiskBlocked: tasks.highRiskRejected(),
        },
        channels: {
          web: byChannel.web ?? 0,
          telegram: byChannel.telegram ?? 0,
        },
        notifications: {
          sent: deliveryCounts.sent ?? 0,
          failed: deliveryCounts.failed ?? 0,
          skipped: deliveryCounts.skipped ?? 0,
        },
      };
    },
  };
}

export const riskRank = (risk) => RISK_ORDER[risk] ?? 0;

export default createMetricsService;
