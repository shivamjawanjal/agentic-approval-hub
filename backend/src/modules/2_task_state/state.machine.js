export const STATUSES = ['pending', 'approved', 'rejected', 'completed', 'expired'];
export const DECISIONS = ['approved', 'rejected'];
export const ACTION_TYPES = ['shell_cmd', 'file_edit', 'git_push', 'api_call'];
export const RISK_LEVELS = ['low', 'medium', 'high'];

export const TRANSITIONS = {
  pending: ['approved', 'rejected', 'expired'],
  approved: ['completed'],
  rejected: [],
  completed: [],
  expired: [],
};

export const TERMINAL_STATUSES = ['rejected', 'completed', 'expired'];

export const canTransition = (from, to) => (TRANSITIONS[from] ?? []).includes(to);

export const isDecided = (status) => status !== 'pending';

export default { STATUSES, DECISIONS, TRANSITIONS, canTransition, isDecided };
