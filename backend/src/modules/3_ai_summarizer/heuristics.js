const RANK = { low: 1, medium: 2, high: 3 };

export const ACTION_LABELS = {
  shell_cmd: 'Shell command',
  file_edit: 'File edit',
  git_push: 'Git push',
  api_call: 'API call',
};

export const HIGH_RISK_PATTERNS = [
  { pattern: /\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i, label: 'destructive delete (rm -rf)' },
  { pattern: /\bdrop\s+(table|database|schema)\b/i, label: 'destructive SQL (DROP)' },
  { pattern: /\btruncate\s+table\b/i, label: 'destructive SQL (TRUNCATE)' },
  { pattern: /\bdelete\s+from\b/i, label: 'mass DELETE statement' },
  { pattern: /(^|[\s"'`/])\.env(\b|$)/i, label: 'touches .env secrets' },
  { pattern: /\b(private[_-]?key|api[_-]?key|access[_-]?token|secret[_-]?key)\b/i, label: 'secret material in payload' },
  { pattern: /\bgit\s+push\b[^\n]*(--force|-f)\b/i, label: 'force push' },
  { pattern: /\bgit\s+reset\s+--hard\b/i, label: 'hard reset' },
  { pattern: /\bsudo\b/, label: 'privileged command (sudo)' },
  { pattern: /\bchmod\s+777\b/, label: 'world-writable permissions' },
  { pattern: /\b(curl|wget)\b[^\n|]*\|\s*(sh|bash)\b/i, label: 'pipes remote script into a shell' },
  { pattern: /\bterraform\s+destroy\b/i, label: 'terraform destroy' },
  { pattern: /\bkubectl\s+delete\b/i, label: 'kubectl delete' },
  { pattern: /\bnpm\s+publish\b/i, label: 'publishes a package' },
  { pattern: /\b(production|prod)\b/i, label: 'targets production' },
];

export const MEDIUM_RISK_PATTERNS = [
  { pattern: /\bmigrat(e|ion)\b/i, label: 'database migration' },
  { pattern: /\bpackage(-lock)?\.json\b/i, label: 'dependency manifest change' },
  { pattern: /\b(Dockerfile|docker-compose)\b/i, label: 'container config change' },
  { pattern: /\.github\/workflows/i, label: 'CI workflow change' },
  { pattern: /\bgit\s+push\b/i, label: 'git push' },
  { pattern: /\b(npm|pnpm|yarn)\s+(install|add|remove|upgrade)\b/i, label: 'dependency install' },
  { pattern: /\b(infra|deploy|release)\b/i, label: 'deployment surface' },
];

export const riskScore = (risk) => RANK[risk] ?? 0;

export function maxRisk(...levels) {
  return levels
    .filter(Boolean)
    .sort((a, b) => riskScore(b) - riskScore(a))[0] ?? 'low';
}

const unique = (values) => [...new Set(values.filter(Boolean))];

function matchPatterns(patterns, text) {
  const hits = [];
  for (const { pattern, label } of patterns) {
    if (pattern.test(text)) hits.push(label);
  }
  return unique(hits);
}

export function diffStats(diff = '') {
  const lines = String(diff).split(/\r?\n/);
  let additions = 0;
  let deletions = 0;
  const files = [];

  for (const line of lines) {
    if (line.startsWith('+++ ')) {
      const file = line.slice(4).trim();
      if (file && file !== '/dev/null') files.push(file.replace(/^b\//, ''));
      continue;
    }
    if (line.startsWith('--- ')) continue;
    if (line.startsWith('+')) additions += 1;
    else if (line.startsWith('-')) deletions += 1;
  }

  if (files.length === 0) {
    for (const line of lines) {
      const match = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
      if (match) files.push(match[2]);
    }
  }

  return { additions, deletions, files: unique(files) };
}

export function extractPayloadParts(rawPayload) {
  const payload = rawPayload && typeof rawPayload === 'object' ? rawPayload : { content: String(rawPayload ?? '') };
  const diff = typeof payload.diff === 'string' ? payload.diff : typeof payload.patch === 'string' ? payload.patch : '';
  const command =
    typeof payload.command === 'string' ? payload.command : typeof payload.cmd === 'string' ? payload.cmd : '';
  const logs = typeof payload.logs === 'string' ? payload.logs : typeof payload.output === 'string' ? payload.output : '';
  const explicitFiles = Array.isArray(payload.files) ? payload.files.filter((f) => typeof f === 'string') : [];
  const singleFile = typeof payload.file === 'string' ? [payload.file] : typeof payload.path === 'string' ? [payload.path] : [];
  return { payload, diff, command, logs, explicitFiles: unique([...explicitFiles, ...singleFile]) };
}

/**
 * Deterministic rule-based analyzer. This is both the no-API-key path and the
 * safety net when Gemini times out or returns malformed JSON.
 */
export function analyzePayload({ title = '', actionType = 'file_edit', rawPayload = {} }) {
  const { diff, command, logs, explicitFiles } = extractPayloadParts(rawPayload);
  const text = [title, command, diff, logs].filter(Boolean).join('\n');
  const stats = diffStats(diff);

  const highHits = matchPatterns(HIGH_RISK_PATTERNS, text);
  const mediumHits = matchPatterns(MEDIUM_RISK_PATTERNS, text);

  let score = 1;
  const reasons = [];

  if (highHits.length > 0) {
    score = 3;
    reasons.push(...highHits);
  }
  if (mediumHits.length > 0) {
    score = Math.max(score, 2);
    reasons.push(...mediumHits);
  }
  if (stats.additions + stats.deletions > 400) {
    score = Math.max(score, 2);
    reasons.push('large change set (>400 changed lines)');
  }
  if (actionType === 'shell_cmd' || actionType === 'git_push') {
    score = Math.max(score, 2);
    if (highHits.length === 0) reasons.push(`${ACTION_LABELS[actionType].toLowerCase()} requires explicit review`);
  }

  const riskLevel = score >= 3 ? 'high' : score === 2 ? 'medium' : 'low';
  const affectedFiles = unique([...explicitFiles, ...stats.files]).slice(0, 25);

  if (reasons.length === 0) {
    reasons.push('no dangerous patterns detected');
  }

  const actionLabel = ACTION_LABELS[actionType] ?? actionType;
  const changeText = stats.additions + stats.deletions > 0
    ? `${affectedFiles.length || 1} file(s), +${stats.additions}/-${stats.deletions}`
    : `${affectedFiles.length} file(s) referenced`;

  const summaryLines = [
    `${actionLabel}: ${title || 'untitled task'} — ${changeText}.`,
    `Risk ${riskLevel}: ${reasons.slice(0, 3).join('; ')}.`,
    riskLevel === 'high'
      ? 'Recommend rejecting until the destructive or secrets impact is verified.'
      : riskLevel === 'medium'
        ? 'Recommend reviewing the affected files before approving.'
        : 'Low blast radius; safe to approve if the task matches intent.',
  ];

  return {
    summary: summaryLines.join('\n'),
    riskLevel,
    affectedFiles,
    riskReasons: reasons.slice(0, 10),
    stats: { ...stats, files: affectedFiles },
  };
}
