import { useEffect, useState } from "react";
import { History, Inbox, ShieldCheck } from "lucide-react";
import { navigate, useRoute } from "./lib/router";
import { DashboardPage } from "./pages/DashboardPage";
import { TaskDetailPage } from "./pages/TaskDetailPage";
import { AuditPage } from "./pages/AuditPage";
import { LandingPage } from "./pages/LandingPage";
import { KeyDialog } from "./components/Overlays";

const LANDING_TITLE = "Approval Hub: a human check for local AI coding agents";

function routeTitle(name: string) {
  if (name === "dashboard") return "Approval queue · Approval Hub";
  if (name === "task") return "Task review · Approval Hub";
  if (name === "audit") return "Audit trail · Approval Hub";
  return LANDING_TITLE;
}

function Logo() {
  return (
    <button
      type="button"
      onClick={() => navigate("/queue")}
      className="focus-ring flex items-center gap-2.5 rounded-lg text-left"
    >
      <span className="grid size-9 place-items-center rounded-xl border border-accent/30 bg-accent/10 text-accent shadow-[0_0_24px_-12px_rgba(245,181,63,0.8)]">
        <ShieldCheck className="size-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-[13.5px] font-semibold tracking-tight text-ink">Approval Hub</span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-faint">human in the loop</span>
      </span>
    </button>
  );
}

export default function App() {
  const route = useRoute();
  const [keyOpen, setKeyOpen] = useState(false);
  const queueActive = route.name === "dashboard" || route.name === "task";
  const auditActive = route.name === "audit";

  useEffect(() => {
    document.title = routeTitle(route.name);
  }, [route.name]);

  if (route.name === "landing") return <LandingPage />;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
          <Logo />

          <nav className="ml-4 hidden items-center gap-1 sm:flex" aria-label="Sections">
            <NavLink active={queueActive} onClick={() => navigate("/queue")} icon={Inbox} label="Queue" />
            <NavLink active={auditActive} onClick={() => navigate("/audit")} icon={History} label="Audit trail" />
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-line bg-panel-2 px-2.5 py-1 text-[10.5px] text-faint md:inline-flex">
              <span className="size-1.5 rounded-full bg-approve" />
              local-first
            </span>
            <button
              type="button"
              onClick={() => setKeyOpen(true)}
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11.5px] font-medium text-muted transition hover:border-line-strong hover:text-ink"
            >
              <ShieldCheck className="size-3.5" />
              <span className="hidden sm:inline">Access key</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:pb-14">
        {route.name === "dashboard" && <DashboardPage onOpenKey={() => setKeyOpen(true)} />}
        {route.name === "task" && <TaskDetailPage taskId={route.id} />}
        {route.name === "audit" && <AuditPage />}
      </main>

      <footer className="mb-24 hidden border-t border-line/60 px-4 py-5 sm:mb-0 sm:block">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 text-[10.5px] text-faint">
          <span>HMAC-signed ingest · AI-summarised risk · immutable SHA-256 audit chain</span>
          <span className="mono">agentic-approval-hub</span>
        </div>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/90 backdrop-blur-xl sm:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Sections"
      >
        <div className="grid grid-cols-2">
          <button
            type="button"
            onClick={() => navigate("/queue")}
            className={`flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium transition ${
              queueActive ? "text-accent" : "text-faint"
            }`}
          >
            <Inbox className="size-4.5" />
            Queue
          </button>
          <button
            type="button"
            onClick={() => navigate("/audit")}
            className={`flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium transition ${
              auditActive ? "text-accent" : "text-faint"
            }`}
          >
            <History className="size-4.5" />
            Audit trail
          </button>
        </div>
      </nav>

      <KeyDialog open={keyOpen} onClose={() => setKeyOpen(false)} />
    </div>
  );
}

function NavLink({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Inbox;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-ring flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
        active ? "bg-panel-2 text-ink shadow-[inset_0_0_0_1px_rgba(232,238,247,0.07)]" : "text-muted hover:bg-panel-2/60 hover:text-ink"
      }`}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}
