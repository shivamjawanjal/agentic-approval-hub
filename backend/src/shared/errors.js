export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

/** Thrown by the audit repository when any write other than INSERT is tried. */
export class ReadOnlyViolationError extends AppError {
  constructor(message = 'audit_logs is append-only: UPDATE and DELETE are forbidden') {
    super(500, 'AUDIT_LOG_READ_ONLY', message);
    this.name = 'ReadOnlyViolationError';
  }
}

export const badRequest = (message, details) => new AppError(400, 'VALIDATION_ERROR', message, details);
export const unauthorized = (message = 'Missing or invalid credentials') =>
  new AppError(401, 'UNAUTHORIZED', message);
export const notFound = (message = 'Resource not found') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (code, message) => new AppError(409, code, message);
export const unprocessable = (code, message) => new AppError(422, code, message);

export default AppError;
