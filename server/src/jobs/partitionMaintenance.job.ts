/**
 * partitionMaintenance.job.ts — creates next months' partitions of the monthly-partitioned tables.
 *
 * The rule lives in services/partitionMaintenance.service.ts; this file only schedules it.
 * WHY no module: audit_logs and the ledger are core. Without a partition no sign-in, payment or
 * admin action can be recorded, so this must never be switched off.
 */

import { ensureMonthlyPartitions } from '../services/partitionMaintenance.service.ts';
import { registerJob } from './scheduler.ts';

export function partitionMaintenanceHandler(monthsAhead: unknown) {
  return async function runPartitionMaintenance(db, _cache, logger = console) {
    const result = await ensureMonthlyPartitions(db, monthsAhead);
    const total = Object.values(result.created).reduce((sum, n) => sum + n, 0);
    if (total > 0) logger.info?.(`[partitionMaintenance] created ${total} partition(s): ${JSON.stringify(result.created)}`);
    return { processedCount: total, successCount: total, errorCount: 0, errors: [], metadata: result };
  };
}

// WHY daily: a month needs its partition only once, but a daily run means a node that was down at
// the turn of a month, or an env change, is corrected within a day. Boot runs it too (app.ts).
export function registerPartitionMaintenanceJob(monthsAhead: unknown) {
  registerJob({
    name: 'partition_maintenance',
    intervalMs: 24 * 3600000,
    handler: partitionMaintenanceHandler(monthsAhead),
  });
}
