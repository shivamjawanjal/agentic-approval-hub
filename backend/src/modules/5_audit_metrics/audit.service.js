import crypto from 'node:crypto';
import { nowIso } from '../../shared/crypto.js';

const GENESIS = 'GENESIS';

export function hashAuditEntry({ prevHash, timestamp, eventType, taskId, actor, metadataJson }) {
  return crypto
    .createHash('sha256')
    .update([prevHash ?? GENESIS, timestamp, eventType, taskId ?? '', actor, metadataJson].join('|'))
    .digest('hex');
}

/**
 * Module 5 — append-only audit service.
 * Every entry is chained to the previous one via SHA-256, so altering or
 * removing an old row breaks verification.
 */
export function createAuditService(repo) {
  return {
    append({ taskId = null, eventType, actor, metadata = {} }) {
      return repo.transaction(() => {
        const prevHash = repo.lastHash();
        const timestamp = nowIso();
        const metadataJson = JSON.stringify(metadata ?? {});
        const entryHash = hashAuditEntry({ prevHash, timestamp, eventType, taskId, actor, metadataJson });
        return repo.insert({ taskId, eventType, actor, metadataJson, prevHash, entryHash, timestamp });
      });
    },

    list(filters) {
      return repo.list(filters);
    },

    verifyChain() {
      const entries = repo.all();
      let prevHash = null;
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        const expected = hashAuditEntry({
          prevHash: entry.prevHash,
          timestamp: entry.timestamp,
          eventType: entry.eventType,
          taskId: entry.taskId,
          actor: entry.actor,
          metadataJson: entry.metadataJson,
        });
        if (entry.prevHash !== prevHash || entry.entryHash !== expected) {
          return { valid: false, checked: index + 1, brokenAtId: entry.id };
        }
        prevHash = entry.entryHash;
      }
      return { valid: true, checked: entries.length, head: prevHash };
    },
  };
}

export default createAuditService;
