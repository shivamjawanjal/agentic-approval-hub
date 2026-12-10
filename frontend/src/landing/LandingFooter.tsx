import { API_URL, ARCHITECTURE_URL, DOCS_URL, REPO_URL, Wordmark } from "./ui";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Console", href: "#/queue" },
      { label: "Audit trail", href: "#/audit" },
      { label: "Documentation", href: DOCS_URL },
      { label: "API reference", href: API_URL },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: REPO_URL },
      { label: "Architecture", href: ARCHITECTURE_URL },
      { label: "Test suite", href: `${REPO_URL}/blob/main/backend/tests/approval-hub.test.js` },
      { label: "Report an issue", href: `${REPO_URL}/issues` },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy.html" },
      { label: "Terms & Conditions", href: "/terms.html" },
    ],
  },
];

export function LandingFooter() {
  return (
    <footer className="border-t border-rule bg-paper-2">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_2fr]">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted-deep">
              A permission gate for local AI coding agents. Runs on the machine where the agent runs.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-deep">
                  {column.title}
                </h3>
                <ul className="mt-3 space-y-2">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        {...(link.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                        className="rounded-sm text-[13px] text-ink-2 transition-colors hover:text-ink-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-2"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-rule pt-5 text-[11.5px] text-muted-deep sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Approval Hub. Self-hosted software.</p>
          <p>No analytics, no tracking, no accounts.</p>
        </div>
      </div>
    </footer>
  );
}
