import { useEffect } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Check,
  Database,
  GitBranch,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  Terminal,
  Webhook,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { QueueMock } from "../landing/QueueMock";
import { DiffMock } from "../landing/DiffMock";
import { AuditMock } from "../landing/AuditMock";
import { LandingNav } from "../landing/LandingNav";
import { LandingFooter } from "../landing/LandingFooter";
import {
  API_URL,
  Arrow,
  buttonPrimary,
  buttonSecondary,
  DOCS_URL,
  SectionHeading,
} from "../landing/ui";

const HERO_FACTS = ["Self-hosted", "SQLite, Express, React", "12 automated tests"];

const PROBLEMS = [
  {
    title: "Destructive commands",
    body: "A retry loop that turns into a recursive delete. A migration that drops a table on the wrong database.",
    examples: "rm -rf · DROP TABLE · terraform destroy",
  },
  {
    title: "Secrets and config",
    body: "An edit that writes a token into a tracked file, or rewrites the environment your app boots from.",
    examples: ".env · credentials.json · production flags",
  },
  {
    title: "Anything that leaves the machine",
    body: "A force push, a package publish, or a deploy that is hard to walk back once it is out.",
    examples: "git push --force · npm publish · deploy",
  },
];

const STEPS = [
  {
    title: "The agent asks",
    body: "Your hook posts the action with an HMAC-SHA256 signature over the raw body. Unknown agents and bad signatures get a 401 before anything is stored.",
  },
  {
    title: "Risk is scored twice",
    body: "Rules look for destructive commands, secret files and production targets. Gemini writes a three line brief if you configure a key. When the two disagree, the higher score wins.",
  },
  {
    title: "A human decides",
    body: "Approve or reject from the console or a Telegram message. The first decision wins. A second attempt gets a 409 instead of overwriting the record.",
  },
  {
    title: "The agent resumes",
    body: "The agent reports completion and the task closes. Every step has an audit entry, chained with SHA-256 to the entry before it.",
  },
];

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Webhook,
    title: "Signed ingest",
    body: "HMAC-SHA256 over the exact request bytes, compared in constant time. Inactive agents are rejected at the door.",
  },
  {
    icon: GitBranch,
    title: "A risk floor",
    body: "Rules always run. Destructive deletes, secret files, force pushes and schema drops stay high risk even if the model says otherwise.",
  },
  {
    icon: Send,
    title: "Approvals on your phone",
    body: "A Telegram message carries the task and two inline buttons. The tap runs through the same state machine as the console.",
  },
  {
    icon: ShieldCheck,
    title: "An immutable ledger",
    body: "Append only in the repository layer and again in SQLite. Every row stores the previous hash, and reads verify the chain.",
  },
  {
    icon: BarChart3,
    title: "Metrics from real rows",
    body: "Approval rate, median decision time and high risk blocks are computed from your tasks, not copied from a vendor dashboard.",
  },
  {
    icon: Database,
    title: "Storage you can swap",
    body: "SQLite keeps setup at zero. The repository layer is four files, so Postgres or Supabase can take over without touching business logic.",
  },
];

const GUARANTEES = [
  "Raw body HMAC with constant time comparison",
  "One task per agent and external task id, so retries cannot duplicate",
  "Double decisions and unapproved completion are rejected",
  "Model output can raise the rule based risk, never lower it",
  "Gemini or Telegram outages are recorded and never block a task",
];

const NOTES = [
  { icon: Terminal, label: "Node 20 or newer" },
  { icon: KeyRound, label: "Demo agent and sample tasks included" },
  { icon: ArrowLeftRight, label: "Full test suite: npm test" },
];

export function LandingPage() {
  useEffect(() => {
    document.body.classList.add("landing-surface");
    const hash = window.location.hash;
    if (hash && hash !== "#" && !hash.startsWith("#/")) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
    return () => document.body.classList.remove("landing-surface");
  }, []);

  return (
    <div className="bg-paper text-ink-deep antialiased">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink-deep focus:px-3 focus:py-2 focus:text-[13px] focus:text-paper"
      >
        Skip to content
      </a>
      <LandingNav />

      <main id="main">
        <section className="relative overflow-hidden border-b border-rule">
          <div aria-hidden className="paper-grid paper-grid-fade pointer-events-none absolute inset-0 opacity-70" />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-14 pt-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:items-center lg:gap-16 lg:pb-20 lg:pt-20">
            <div>
              <span className="kicker">Human in the loop for local agents</span>
              <h1 className="mt-4 font-serif text-[clamp(2.5rem,5.2vw,3.9rem)] font-normal leading-[1.04] tracking-[-0.02em] text-ink-deep">
                A human check before your AI agent runs something it cannot undo.
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-[1.7] text-muted-deep">
                Approval Hub is a permission gate for coding agents running on your machine. A risky shell
                command, file edit or push stops and waits. You approve from the console or from Telegram,
                and every decision is written to an audit log you can verify.
              </p>

              <div className="mt-7 flex flex-wrap gap-2.5">
                <a href="#quickstart" className={buttonPrimary}>
                  Run it locally
                  <Arrow />
                </a>
                <a href="#/queue" className={buttonSecondary}>
                  Look around the console
                </a>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-5">
                {HERO_FACTS.map((fact) => (
                  <li key={fact} className="flex items-center gap-1.5 text-[12px] text-muted-deep">
                    <Check className="size-3.5 text-accent-deep" aria-hidden />
                    {fact}
                  </li>
                ))}
              </ul>

              <p className="mt-4 font-mono text-[10.5px] leading-relaxed text-muted-deep">
                POST /api/webhooks/agent-event
                <span className="mx-2 text-rule-strong">|</span>
                signed with HMAC-SHA256
              </p>
            </div>

            <QueueMock />
          </div>
        </section>

        <section id="problem" className="border-b border-rule bg-paper py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
              <SectionHeading
                kicker="The gap"
                title="The review step is where trust is earned."
                body="Coding agents can read a repository, write a patch and run it in a few seconds. The moment before execution is small, and it is the one that decides whether the change was safe."
              />

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-3">
                {PROBLEMS.map((problem) => (
                  <article key={problem.title} className="flex flex-col rounded-lg border border-rule bg-paper-2/50 p-4">
                    <h3 className="text-[13.5px] font-semibold leading-snug text-ink-deep">{problem.title}</h3>
                    <p className="mt-1.5 flex-1 text-[12.5px] leading-relaxed text-muted-deep">{problem.body}</p>
                    <p className="mt-3 break-words font-mono text-[10px] leading-relaxed text-accent-deep">
                      {problem.examples}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            <div className="mt-10 border-l-2 border-accent-deep/40 pl-4">
              <p className="max-w-2xl text-[14px] leading-relaxed text-ink-2">
                Approval Hub does not run your agent and does not read your repository. It gives the agent one
                place to wait, and gives you one place to decide.
              </p>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-b border-rule bg-paper-2 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              kicker="How it works"
              title="Four steps, one of them is you."
              body="The whole path is short enough to read in a minute. No queue service, no worker cluster, no dashboard to keep in sync."
            />

            <div className="mt-10 grid min-w-0 gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
              <ol className="min-w-0 space-y-0">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 border-t border-rule py-5 last:border-b">
                    <span className="font-mono text-[11px] font-medium text-accent-deep">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-semibold text-ink-deep">{step.title}</h3>
                      <p className="mt-1.5 text-[13px] leading-[1.65] text-muted-deep">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="min-w-0 lg:pt-1">
                <div className="min-w-0 overflow-hidden rounded-xl border border-ink-deep/15 bg-night shadow-lift">
                  <div className="flex items-center gap-2 border-b border-night-line px-3.5 py-2.5">
                    <Terminal className="size-3.5 text-night-muted" aria-hidden />
                    <span className="font-mono text-[10.5px] text-night-ink">signed request</span>
                    <span className="ml-auto font-mono text-[9.5px] uppercase tracking-wider text-night-muted">
                      bash
                    </span>
                  </div>
                  <pre className="scroll-x p-3.5 font-mono text-[10.5px] leading-[1.75] text-night-muted">
                    <code>{`BODY='{"external_task_id":"deploy-142",
  "title":"Force push main",
  "action_type":"git_push",
  "raw_payload":{"command":"git push --force origin main"}}'

SIG=$(printf '%s' "$BODY" \\
  | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex \\
  | sed 's/^.* //')

curl -X POST localhost:4000/api/webhooks/agent-event \\
  -H "content-type: application/json" \\
  -H "x-agent-id: $AGENT_ID" \\
  -H "x-agent-signature: sha256=$SIG" \\
  -d "$BODY"`}</code>
                  </pre>
                </div>
                <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted-deep">
                  <Lock className="mt-0.5 size-3.5 shrink-0 text-accent-deep" aria-hidden />
                  The signature covers the exact bytes. Any change to the body after signing invalidates it.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-b border-rule bg-paper py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              kicker="What is included"
              title="The parts that make a pause usable."
              body="Small surface area, strict rules. Everything below is in the repository and covered by the test suite."
            />

            <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article key={feature.title} className="border-t border-rule pt-4">
                    <Icon className="size-4.5 text-accent-deep" aria-hidden />
                    <h3 className="mt-2.5 text-[14px] font-semibold text-ink-deep">{feature.title}</h3>
                    <p className="mt-1.5 text-[12.5px] leading-[1.65] text-muted-deep">{feature.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="review" className="border-b border-rule bg-paper py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-14">
              <div>
                <SectionHeading
                  kicker="In the console"
                  title="Review the diff, not a wall of logs."
                  body="The task page puts the patch, the command and the AI brief in one screen, with enough context to answer a single question: should this run?"
                />
                <ul className="mt-6 space-y-2.5">
                  {[
                    "Unified diff with old and new line numbers.",
                    "Affected files read from the patch headers.",
                    "Command, logs and raw payload on their own tabs.",
                    "A decision note travels with the approval.",
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-deep" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
                <a
                  href={API_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex items-center gap-1.5 rounded-sm text-[13px] font-medium text-accent-deep transition-colors hover:text-ink-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-deep/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  Read the API spec
                  <Arrow className="size-3.5" />
                </a>
              </div>

              <div className="min-w-0">
                <DiffMock />
              </div>
            </div>
          </div>
        </section>

        <section id="audit-trail" className="border-b border-rule bg-paper-2 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-14">
              <div className="min-w-0 lg:order-1">
                <AuditMock />
              </div>
              <div className="lg:order-2">
                <SectionHeading
                  kicker="After the fact"
                  title="A receipt for every decision."
                  body="Approvals are easy to remember and hard to prove. The ledger keeps the actor, the channel, the note and the exact time, then lets you check that nothing shifted."
                />
                <ul className="mt-6 space-y-2.5">
                  {[
                    "UPDATE and DELETE fail in the repository and again in SQLite.",
                    "Chain verification runs on every read and names the broken entry.",
                    "Metrics are derived from the same rows, so the numbers agree with the log.",
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-deep" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="security" className="border-b border-night-line bg-night py-16 text-night-ink sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            <div className="min-w-0">
              <span className="kicker text-accent">Security model</span>
              <h2 className="mt-3 font-serif text-[clamp(1.75rem,3.4vw,2.6rem)] font-normal leading-[1.12] tracking-[-0.015em] text-night-ink">
                Guardrails that do not depend on trust.
              </h2>
              <p className="mt-3.5 max-w-md text-[14px] leading-[1.7] text-night-muted">
                The agent is treated as untrusted input. So is the model. Both have to clear checks that run
                before a task exists and before a task closes.
              </p>

              <div className="mt-6 overflow-hidden rounded-lg border border-night-line bg-[#090d12]">
                <p className="border-b border-night-line px-3 py-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-night-muted">
                  Hash chain
                </p>
                <pre className="scroll-x p-3 font-mono text-[10.5px] leading-[1.8] text-night-muted">
                  <code>{`entry_hash = sha256(
  prev_hash + "|" + timestamp + "|" + event_type +
  "|" + task_id + "|" + actor + "|" + metadata
)`}</code>
                </pre>
              </div>
            </div>

            <ul className="space-y-0 self-start">
              {GUARANTEES.map((item) => (
                <li key={item} className="flex gap-3 border-t border-night-line py-3.5 first:border-t-0 first:pt-0">
                  <Check className="mt-0.5 size-4 shrink-0 text-approve" aria-hidden />
                  <span className="text-[13px] leading-relaxed text-night-ink/90">{item}</span>
                </li>
              ))}
              <li className="border-t border-night-line pt-4">
                <a
                  href={`${DOCS_URL}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm text-[13px] font-medium text-accent transition-colors hover:text-night-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-night"
                >
                  Read the architecture notes
                  <Arrow className="size-3.5" />
                </a>
              </li>
            </ul>
          </div>
        </section>

        <section id="quickstart" className="border-b border-rule bg-paper-2 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-14">
              <div>
                <SectionHeading
                  kicker="Quick start"
                  title="From clone to a first approval."
                  body="The backend is plain Node with a SQLite file. The console builds once and is served by the same process."
                />
                <ul className="mt-6 space-y-2.5">
                  {NOTES.map((note) => {
                    const Icon = note.icon;
                    return (
                      <li key={note.label} className="flex items-center gap-2.5 text-[12.5px] text-ink-2">
                        <Icon className="size-3.5 text-accent-deep" aria-hidden />
                        {note.label}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <a href="#/queue" className={buttonPrimary}>
                    Open the console
                  </a>
                  <a href={DOCS_URL} target="_blank" rel="noreferrer" className={buttonSecondary}>
                    Read the README
                  </a>
                </div>
              </div>

              <div className="min-w-0 overflow-hidden rounded-xl border border-ink-deep/15 bg-night shadow-lift">
                <div className="flex items-center gap-2 border-b border-night-line px-3.5 py-2.5">
                  <span className="flex gap-1.5">
                    <span className="size-2 rounded-full bg-night-3" />
                    <span className="size-2 rounded-full bg-night-3" />
                    <span className="size-2 rounded-full bg-night-3" />
                  </span>
                  <span className="ml-1 font-mono text-[10px] text-night-muted">terminal</span>
                </div>
                <pre className="scroll-x p-4 font-mono text-[11px] leading-[1.9] text-night-muted">
                  <code>
                    <span className="text-night-ink">$ git clone</span>{" "}
                    https://github.com/shivamjawanjal/agentic-approval-hub.git{"\n"}
                    <span className="text-night-ink">$ cd</span> agentic-approval-hub{"\n"}
                    <span className="text-night-ink">$ npm run</span> install:all{"\n"}
                    <span className="text-night-ink">$ npm run</span> seed{"\n"}
                    <span className="text-night-ink">$ npm start</span>
                  </code>
                </pre>
                <div className="border-t border-night-line px-4 py-2.5 font-mono text-[10px] text-night-muted">
                  Open <span className="text-night-ink">http://localhost:4000</span> · demo task waiting
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-paper py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 border-t border-ink-deep pt-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
              <div>
                <span className="kicker">Start small</span>
                <h2 className="mt-3 max-w-xl font-serif text-[clamp(1.9rem,4vw,3rem)] font-normal leading-[1.08] tracking-[-0.015em] text-ink-deep">
                  Keep the speed. Add the brake.
                </h2>
                <p className="mt-4 max-w-lg text-[14px] leading-[1.7] text-muted-deep">
                  Set one webhook secret, point your agent at the endpoint, and approve the first task from your
                  phone. The ledger starts with that decision and keeps going.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 lg:justify-end">
                <a
                  href="https://github.com/shivamjawanjal/agentic-approval-hub"
                  target="_blank"
                  rel="noreferrer"
                  className={buttonPrimary}
                >
                  View on GitHub
                </a>
                <a href="#/queue" className={buttonSecondary}>
                  Open the console
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
