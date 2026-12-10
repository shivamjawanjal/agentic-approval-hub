import type { ReactNode } from "react";

export const REPO_URL = "https://github.com/shivamjawanjal/agentic-approval-hub";
export const DOCS_URL = `${REPO_URL}/blob/main/README.md`;
export const ARCHITECTURE_URL = `${REPO_URL}/blob/main/docs/ARCHITECTURE.md`;
export const API_URL = `${REPO_URL}/blob/main/docs/API_SPEC.md`;

export const buttonPrimary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md bg-ink-deep px-4 text-[13.5px] font-medium text-paper transition-colors hover:bg-[#262b33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

export const buttonSecondary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-rule bg-transparent px-4 text-[13.5px] font-medium text-ink-deep transition-colors hover:border-rule-strong hover:bg-paper-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

export function Wordmark({ tone = "light" }: { tone?: "light" | "dark" }) {
  const text = tone === "light" ? "text-ink-deep" : "text-night-ink";
  const sub = tone === "light" ? "text-muted-deep" : "text-night-muted";

  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-[7px] bg-ink-deep ring-1 ring-ink-deep/15">
        <ShieldMark />
      </span>
      <span className="leading-none">
        <span className={`block text-[14px] font-semibold tracking-[-0.01em] ${text}`}>Approval Hub</span>
        <span className={`mt-1 block font-mono text-[9.5px] uppercase tracking-[0.14em] ${sub}`}>
          human in the loop
        </span>
      </span>
    </span>
  );
}

export function ShieldMark({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M12 3.25 19.5 6v6.1c0 4.2-3.1 6.9-7.5 8.65-4.4-1.75-7.5-4.45-7.5-8.65V6L12 3.25Z"
        stroke="#f0b04a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="m8.6 12.1 2.3 2.3 4.6-4.9" stroke="#f7f4ed" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GithubMark({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

export function GithubLink({ label = "GitHub" }: { label?: string }) {
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink-deep"
    >
      <GithubMark className="size-4" />
      {label}
    </a>
  );
}

export function SectionHeading({
  kicker,
  title,
  body,
  align = "left",
}: {
  kicker: string;
  title: string;
  body?: ReactNode;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <span className="kicker">{kicker}</span>
      <h2 className="mt-3 font-serif text-[clamp(1.75rem,3.4vw,2.6rem)] font-normal leading-[1.12] tracking-[-0.015em] text-ink-deep">
        {title}
      </h2>
      {body ? <p className="mt-3.5 text-[14.5px] leading-[1.65] text-muted-deep">{body}</p> : null}
    </div>
  );
}

export function Arrow({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M5 12h13m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
