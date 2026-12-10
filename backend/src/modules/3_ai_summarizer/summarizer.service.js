import { analyzePayload, maxRisk } from './heuristics.js';

const SYSTEM_PROMPT = `You are the safety reviewer for an autonomous coding agent.
A local agent is paused and waiting for a human to approve or reject its next action.
Summarise the action for a busy engineer deciding from a phone.

Rules:
- Be concrete about what will change and where.
- Treat secrets exposure, destructive commands, force pushes, production impact,
  and SQL data loss as high risk.
- Escalate rather than downplay. If unsure between two levels pick the higher.
- summary: exactly 3 short lines separated by newlines (what happens / why risky or safe / recommendation).
- risk_level: "low", "medium" or "high".
- affected_files: repository-relative paths visible in the payload.
- risk_reasons: short phrases explaining the score.
Return JSON only.`;

const MAX_PAYLOAD_CHARS = 12000;

function buildPrompt({ title, actionType, rawPayload }) {
  const payloadText = JSON.stringify(rawPayload ?? {});
  const clipped = payloadText.length > MAX_PAYLOAD_CHARS
    ? `${payloadText.slice(0, MAX_PAYLOAD_CHARS)}\n…[payload truncated]`
    : payloadText;

  return [
    `Task title: ${title || '(untitled)'}`,
    `Action type: ${actionType}`,
    'Raw payload (diff / command / logs):',
    clipped,
  ].join('\n');
}

function normalizeAiResult(ai, heuristic) {
  const summary = typeof ai?.summary === 'string' && ai.summary.trim() ? ai.summary.trim() : heuristic.summary;
  const aiRisk = ['low', 'medium', 'high'].includes(ai?.risk_level) ? ai.risk_level : heuristic.riskLevel;
  const affectedFiles = Array.isArray(ai?.affected_files) ? ai.affected_files.filter((f) => typeof f === 'string') : [];
  const riskReasons = Array.isArray(ai?.risk_reasons) ? ai.risk_reasons.filter((r) => typeof r === 'string') : [];

  // Trust but verify: the LLM can never downgrade the rule-based floor.
  const riskLevel = maxRisk(aiRisk, heuristic.riskLevel);

  return {
    summary,
    riskLevel,
    affectedFiles: [...new Set([...affectedFiles, ...heuristic.affectedFiles])].slice(0, 25),
    riskReasons: [...new Set([...riskReasons, ...heuristic.riskReasons])].slice(0, 10),
    stats: heuristic.stats,
  };
}

export function createSummarizer({ gemini, config } = {}) {
  const timeoutMs = config?.gemini?.timeoutMs ?? 8000;

  async function summarize({ title, actionType, rawPayload }) {
    const heuristic = analyzePayload({ title, actionType, rawPayload });

    if (!gemini?.enabled) {
      return { ...heuristic, engine: 'fallback' };
    }

    try {
      const ai = await gemini.generateJson({
        system: SYSTEM_PROMPT,
        prompt: buildPrompt({ title, actionType, rawPayload }),
        timeoutMs,
      });
      return { ...normalizeAiResult(ai, heuristic), engine: 'gemini' };
    } catch (error) {
      return {
        ...heuristic,
        engine: 'fallback',
        fallbackReason: error?.name === 'AbortError' ? `Gemini timed out after ${timeoutMs}ms` : error?.message,
      };
    }
  }

  return { summarize };
}

export default createSummarizer;
