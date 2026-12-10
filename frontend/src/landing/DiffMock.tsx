import { FileCode2 } from "lucide-react";

type Row = { kind: "file" | "hunk" | "add" | "del" | "ctx"; old: string; next: string; text: string };

const ROWS: Row[] = [
  { kind: "file", old: "", next: "", text: "diff --git a/src/auth/session.ts b/src/auth/session.ts" },
  { kind: "file", old: "", next: "", text: "index 4f2a91c..b73e0da 100644" },
  { kind: "file", old: "", next: "", text: "--- a/src/auth/session.ts" },
  { kind: "file", old: "", next: "", text: "+++ b/src/auth/session.ts" },
  { kind: "hunk", old: "", next: "", text: "@@ -38,9 +38,10 @@ export function restoreSession(token: string) {" },
  { kind: "ctx", old: "38", next: "38", text: "export function restoreSession(token: string) {" },
  { kind: "ctx", old: "39", next: "39", text: '  const session = readCookie("sid");' },
  { kind: "del", old: "40", next: "", text: '  if (!session) throw new Error("Session cookie missing");' },
  { kind: "add", old: "", next: "40", text: "  if (!session) return null;" },
  { kind: "add", old: "", next: "41", text: '  if (session.startsWith("v1.")) return migrate(session);' },
  { kind: "ctx", old: "41", next: "42", text: "  return verifySession(session);" },
  { kind: "ctx", old: "42", next: "43", text: "}" },
];

const TONE: Record<Row["kind"], string> = {
  file: "bg-night-3/70 text-night-muted",
  hunk: "bg-info/10 text-info/90",
  add: "bg-approve/[0.08] text-approve/95",
  del: "bg-reject/[0.08] text-reject/95",
  ctx: "text-night-muted/85",
};

export function DiffMock() {
  return (
    <figure className="m-0">
      <div aria-hidden className="overflow-hidden rounded-xl border border-night-line bg-night shadow-lift">
        <div className="flex flex-wrap items-center gap-2 border-b border-night-line px-3 py-2.5">
          <FileCode2 className="size-3.5 text-night-muted" />
          <span className="font-mono text-[11px] text-night-ink">src/auth/session.ts</span>
          <span className="ml-auto font-mono text-[10px]">
            <span className="text-approve">+2</span> <span className="text-reject">-1</span>
          </span>
          <span className="rounded border border-warn/30 bg-warn/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-warn">
            Medium risk
          </span>
        </div>

        <div className="scroll-x">
          <table className="w-full border-collapse font-mono text-[10.5px] leading-[1.7]">
            <tbody>
              {ROWS.map((row, index) => (
                <tr key={index} className={TONE[row.kind]}>
                  <td className="w-8 select-none border-r border-night-line/60 px-1.5 text-right align-top text-night-muted/45">
                    {row.old}
                  </td>
                  <td className="w-8 select-none border-r border-night-line/60 px-1.5 text-right align-top text-night-muted/45">
                    {row.next}
                  </td>
                  <td className="whitespace-pre px-2.5 align-top">{row.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-night-line px-3 py-2 font-mono text-[9.5px] text-night-muted">
          <span>3 files affected</span>
          <span className="text-night-line">/</span>
          <span>42 lines changed</span>
          <span className="ml-auto">file edit</span>
        </div>
      </div>

      <figcaption className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted-deep">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-deep/70" />
        Unified diff with old and new line numbers. Affected files are read from the patch headers.
      </figcaption>
    </figure>
  );
}
