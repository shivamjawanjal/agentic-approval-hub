import { badRequest } from '../../shared/errors.js';
import { requireOneOf, requireString } from '../../shared/http.js';
import { ACTION_TYPES } from '../2_task_state/state.machine.js';

const MAX_PAYLOAD_CHARS = 200_000;

function validateRawPayload(raw) {
  if (raw === null || raw === undefined) {
    throw badRequest('"raw_payload" is required and must describe the pending action', { field: 'raw_payload' });
  }

  const payload = typeof raw === 'string' ? { content: raw } : raw;

  if (typeof payload !== 'object' || Array.isArray(payload)) {
    throw badRequest('"raw_payload" must be an object or string', { field: 'raw_payload' });
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    throw badRequest('"raw_payload" must not be empty', { field: 'raw_payload' });
  }

  const hasContent = keys.some((key) => {
    const value = payload[key];
    return typeof value === 'string' ? value.trim().length > 0 : value !== null && value !== undefined;
  });

  if (!hasContent) {
    throw badRequest('"raw_payload" must contain at least one non-empty field', { field: 'raw_payload' });
  }

  if (JSON.stringify(payload).length > MAX_PAYLOAD_CHARS) {
    throw badRequest(`"raw_payload" exceeds ${MAX_PAYLOAD_CHARS} characters`, { field: 'raw_payload' });
  }

  return payload;
}

/**
 * Module 1 — schema guard for agent events. Runs after HMAC verification so an
 * unsigned garbage payload can never reach the state machine.
 */
export function validateAgentEvent(body = {}) {
  const externalTaskId = requireString(body.external_task_id ?? body.externalTaskId, 'external_task_id', { max: 200 });
  const title = requireString(body.title, 'title', { max: 300 });
  const actionType = requireOneOf(
    body.action_type ?? body.actionType,
    ACTION_TYPES,
    'action_type',
  );
  const rawPayload = validateRawPayload(body.raw_payload ?? body.rawPayload);

  const metadata =
    body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) ? body.metadata : {};

  return { externalTaskId, title, actionType, rawPayload, metadata };
}

export default validateAgentEvent;
