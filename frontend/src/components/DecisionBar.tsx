import { useState } from "react";
import { Check, MessageSquarePlus, X } from "lucide-react";
import type { Task } from "../lib/types";
import { clockTime } from "../lib/format";

interface DecisionBarProps {
  task: Task;
  busy: boolean;
  onDecide: (decision: "approved" | "rejected", note?: string) => Promise<void> | void;
}

export function DecisionBar({ task, busy, onDecide }: DecisionBarProps) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");

  if (task.status !== "pending") {
    return (
      <div className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[12px] text-muted">
        <span className="font-semibold text-ink">Decision recorded</span>
        <span>
          {task.status === "approved" || task.status === "completed" ? "Approved" : "Rejected"} via{" "}
          <span className="text-ink">{task.decidedBy ?? "unknown"}</span>
          {task.decidedAt ? ` · ${clockTime(task.decidedAt)}` : ""}
          {task.completedAt ? ` · completed ${clockTime(task.completedAt)}` : ""}
        </span>
        {task.decisionNote ? <span className="italic text-muted">“{task.decisionNote}”</span> : null}
      </div>
    );
  }

  return (
    <div className="panel p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">This agent is paused and waiting on you.</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Approving releases the action to the agent. Rejecting aborts it — nothing executes.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide("approved", note)}
            className="focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-approve/40 bg-approve/15 px-4 py-2.5 text-[13px] font-semibold text-approve transition hover:bg-approve/25 disabled:opacity-50 sm:flex-none"
          >
            <Check className="size-4" />
            Approve
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide("rejected", note)}
            className="focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-reject/40 bg-reject/15 px-4 py-2.5 text-[13px] font-semibold text-reject transition hover:bg-reject/25 disabled:opacity-50 sm:flex-none"
          >
            <X className="size-4" />
            Reject
          </button>
        </div>
      </div>

      <div className="mt-3 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => setNoteOpen((value) => !value)}
          className="focus-ring inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted transition hover:text-ink"
        >
          <MessageSquarePlus className="size-3.5" />
          {noteOpen ? "Hide note" : "Add a decision note"}
        </button>
        {noteOpen && (
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Why are you approving or rejecting this action?"
            className="focus-ring mt-2 w-full resize-none rounded-lg border border-line bg-panel-2 px-3 py-2 text-[12.5px] text-ink placeholder:text-faint"
          />
        )}
      </div>
    </div>
  );
}
