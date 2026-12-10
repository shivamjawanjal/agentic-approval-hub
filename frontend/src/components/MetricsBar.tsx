import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

export interface Metric {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "warn" | "danger" | "good";
}

const TONE: Record<NonNullable<Metric["tone"]>, string> = {
  default: "text-ink",
  warn: "text-warn",
  danger: "text-reject",
  good: "text-approve",
};

export function MetricsBar({ metrics, loading }: { metrics: Metric[]; loading?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {metrics.map((metric, index) => {
        const Icon = metric.icon;
        return (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04, duration: 0.25 }}
            className="panel panel-hover relative overflow-hidden p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-faint">{metric.label}</span>
              <Icon className="size-3.5 text-faint" aria-hidden />
            </div>
            <div className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${TONE[metric.tone ?? "default"]}`}>
              {loading ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-panel-3" /> : metric.value}
            </div>
            {metric.hint ? <p className="mt-0.5 truncate text-[11px] text-faint">{metric.hint}</p> : null}
          </motion.div>
        );
      })}
    </div>
  );
}
