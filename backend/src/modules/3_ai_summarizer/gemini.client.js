const stripFences = (text) =>
  text
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    risk_level: { type: 'STRING', enum: ['low', 'medium', 'high'] },
    affected_files: { type: 'ARRAY', items: { type: 'STRING' } },
    risk_reasons: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'risk_level', 'affected_files', 'risk_reasons'],
};

/**
 * Thin REST client for Gemini. Exposes `enabled` so the summarizer can skip the
 * network entirely when no key is configured (deterministic fallback only).
 */
export function createGeminiClient(cfg = {}) {
  const enabled = Boolean(cfg.apiKey);
  const model = cfg.model || 'gemini-2.5-flash';
  const defaultTimeout = cfg.timeoutMs ?? 8000;

  async function generateJson({ system, prompt, timeoutMs = defaultTimeout }) {
    if (!enabled) {
      throw new Error('Gemini is not configured (GEMINI_API_KEY is empty)');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned HTTP ${response.status}`);
      }

      const data = await response.json();
      const text = (data?.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part?.text ?? '')
        .join('')
        .trim();

      if (!text) throw new Error('Gemini returned an empty response');
      return JSON.parse(stripFences(text));
    } finally {
      clearTimeout(timer);
    }
  }

  return { enabled, model, generateJson };
}

export default createGeminiClient;
