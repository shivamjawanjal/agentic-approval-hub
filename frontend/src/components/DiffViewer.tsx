import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

type LineKind = "file" | "hunk" | "add" | "del" | "context" | "meta";

interface DiffLine {
  kind: LineKind;
  text: string;
  oldNumber: number | null;
  newNumber: number | null;
}

const HUNK_PATTERN = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function parseUnifiedDiff(diff: string): DiffLine[] {
  const lines: DiffLine[] = [];
  let oldNumber = 0;
  let newNumber = 0;
  let inHunk = false;

  for (const raw of diff.split(/\r?\n/)) {
    const hunk = HUNK_PATTERN.exec(raw);
    if (hunk) {
      oldNumber = Number.parseInt(hunk[1] ?? "0", 10);
      newNumber = Number.parseInt(hunk[2] ?? "0", 10);
      inHunk = true;
      lines.push({ kind: "hunk", text: raw, oldNumber: null, newNumber: null });
      continue;
    }

    if (
      raw.startsWith("diff --git") ||
      raw.startsWith("index ") ||
      raw.startsWith("--- ") ||
      raw.startsWith("+++ ") ||
      raw.startsWith("new file") ||
      raw.startsWith("deleted file") ||
      raw.startsWith("similarity index") ||
      raw.startsWith("rename ")
    ) {
      lines.push({ kind: "file", text: raw, oldNumber: null, newNumber: null });
      continue;
    }

    if (!inHunk) {
      lines.push({ kind: "meta", text: raw, oldNumber: null, newNumber: null });
      continue;
    }

    if (raw.startsWith("+")) {
      lines.push({ kind: "add", text: raw, oldNumber: null, newNumber });
      newNumber += 1;
      continue;
    }
    if (raw.startsWith("-")) {
      lines.push({ kind: "del", text: raw, oldNumber, newNumber: null });
      oldNumber += 1;
      continue;
    }
    if (raw.startsWith("\\")) {
      lines.push({ kind: "meta", text: raw, oldNumber: null, newNumber: null });
      continue;
    }

    lines.push({ kind: "context", text: raw, oldNumber, newNumber });
    oldNumber += 1;
    newNumber += 1;
  }

  return lines;
}

const ROW_STYLES: Record<LineKind, string> = {
  file: "bg-panel-3/70 text-muted border-y border-line/70",
  hunk: "bg-info/10 text-info/90",
  add: "bg-approve/[0.09] text-approve/95",
  del: "bg-reject/[0.09] text-reject/95",
  context: "text-muted/85",
  meta: "text-faint italic",
};

export function DiffViewer({ diff, maxLines = 400 }: { diff: string; maxLines?: number }) {
  const [expanded, setExpanded] = useState(false);
  const lines = useMemo(() => parseUnifiedDiff(diff), [diff]);

  if (!diff.trim()) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-panel-2/60 p-6 text-center text-sm text-faint">
        No diff attached to this task.
      </div>
    );
  }

  const visible = expanded ? lines : lines.slice(0, maxLines);
  const hidden = lines.length - visible.length;

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-[#080d13]">
      <div className="scroll-x max-h-[68vh] overflow-y-auto">
        <table className="w-full border-collapse font-mono text-[11.5px] leading-[1.65]">
          <tbody>
            {visible.map((line, index) => (
              <tr key={index} className={ROW_STYLES[line.kind]}>
                <td className="w-10 select-none border-r border-line/60 px-2 text-right align-top text-faint/60">
                  {line.oldNumber ?? ""}
                </td>
                <td className="w-10 select-none border-r border-line/60 px-2 text-right align-top text-faint/60">
                  {line.newNumber ?? ""}
                </td>
                <td className="whitespace-pre px-3 align-top">{line.text || " "}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="focus-ring flex w-full items-center justify-center gap-1.5 border-t border-line bg-panel-2 px-3 py-2 text-[11px] font-medium text-muted transition hover:text-ink"
        >
          <ChevronDown className="size-3.5" />
          Show {hidden} more lines
        </button>
      )}
    </div>
  );
}
