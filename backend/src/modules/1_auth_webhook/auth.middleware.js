import crypto from 'node:crypto';
import { safeEqual } from '../../shared/crypto.js';
import { unauthorized } from '../../shared/errors.js';

const rawBodyOf = (req) => req.rawBody ?? Buffer.from('');

export const signBody = (secret, rawBody) =>
  crypto.createHmac('sha256', secret).update(rawBody ?? '').digest('hex');

/**
 * Module 1 — HMAC-SHA256 request signing.
 * The agent signs the exact raw request body; we verify before parsing logic
 * touches anything. Signature format: `sha256=<hex>` (plain hex also accepted).
 */
export function createAgentSignatureAuth({ agents }) {
  return function agentSignatureAuth(req, _res, next) {
    try {
      const agentId = req.get('x-agent-id');
      if (!agentId) throw unauthorized('X-Agent-Id header is required');

      const agent = agents.findById(agentId);
      if (!agent || !agent.isActive) throw unauthorized('Unknown or inactive agent');

      const header = req.get('x-agent-signature') ?? '';
      const provided = header.startsWith('sha256=') ? header.slice('sha256='.length) : header;
      const expected = signBody(agent.webhookSecret, rawBodyOf(req));

      if (!provided || !safeEqual(provided, expected)) {
        throw unauthorized('Invalid HMAC signature');
      }

      req.agent = agent;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Shared-key auth for the web console. When no key is configured the app runs
 * in open local-demo mode (documented in the README).
 */
export function createKeyAuth({ config, envKeys = ['adminApiKey'], header = 'x-admin-key' }) {
  const keys = envKeys.map((key) => config[key]).filter(Boolean);
  return function keyAuth(req, _res, next) {
    if (keys.length === 0) return next();
    const provided = req.get(header) || req.get('x-admin-key') || req.get('x-web-key') || '';
    if (keys.some((key) => safeEqual(provided, key))) return next();
    return next(unauthorized(`A valid ${header} header is required`));
  };
}

export function createAnyKeyAuth({ config }) {
  return createKeyAuth({ config, envKeys: ['webApiKey', 'adminApiKey'], header: 'x-web-key' });
}

export function createAgentOrKeyAuth({ agentAuth, keyAuth }) {
  return function agentOrKeyAuth(req, res, next) {
    if (req.get('x-agent-signature') && req.get('x-agent-id')) {
      return agentAuth(req, res, next);
    }
    return keyAuth(req, res, next);
  };
}

export default createAgentSignatureAuth;
