import { buttonPrimary, DOCS_URL, GithubMark, REPO_URL, Wordmark } from "./ui";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#security", label: "Security" },
  { href: DOCS_URL, label: "Docs", external: true },
  { href: REPO_URL, label: "GitHub", external: true },
];

export function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule/80 bg-paper/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <a
          href="#/"
          className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
          aria-label="Approval Hub home"
        >
          <Wordmark />
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
          {LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="rounded-sm text-[13px] font-medium text-ink-2 transition-colors hover:text-ink-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Approval Hub on GitHub"
            className="hidden size-9 place-items-center rounded-md border border-rule text-ink-2 transition-colors hover:border-rule-strong hover:text-ink-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper sm:grid"
          >
            <GithubMark className="size-4" />
          </a>
          <a href="#/queue" className={buttonPrimary}>
            Open the console
          </a>
        </div>
      </div>
    </header>
  );
}
