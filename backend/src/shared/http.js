import { badRequest } from './errors.js';

/** Express 4 does not catch rejected promises; wrap every async handler. */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const rawPage = Number.parseInt(query.page ?? '1', 10);
  const rawLimit = Number.parseInt(query.limit ?? String(defaultLimit), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

export function paginationMeta({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

export function requireString(value, field, { max = 512, min = 1 } = {}) {
  if (typeof value !== 'string' || value.trim().length < min) {
    throw badRequest(`"${field}" is required and must be a non-empty string`, { field });
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw badRequest(`"${field}" must be at most ${max} characters`, { field, max });
  }
  return trimmed;
}

export function requireOneOf(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw badRequest(`"${field}" must be one of: ${allowed.join(', ')}`, { field, allowed });
  }
  return value;
}

export default { asyncHandler, parsePagination, paginationMeta, requireString, requireOneOf };
