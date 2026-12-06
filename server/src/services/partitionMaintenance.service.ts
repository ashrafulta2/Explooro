/**
 * partitionMaintenance.service.ts — keeps the monthly partitions of the partitioned tables ready
 * (migration 115).
 *
 * WHY this exists: audit_logs, ledger_transactions and ad_impressions are split by month and their
 * migrations only created four months. When the last one ran out every INSERT failed, which broke
 * every sign-in (each one writes an audit row). Run at boot and daily by `partition_maintenance`.
 */

/** Every table partitioned by month, with the name prefix its migration gave the partitions. */
export const MONTHLY_PARTITIONED_TABLES = Object.freeze([
  { table: 'audit_logs', prefix: 'audit_logs_' },
  { table: 'ledger_transactions', prefix: 'ledger_transactions_' },
  { table: 'ad_impressions', prefix: 'ad_impressions_p' },
]);

export const MONTHS_AHEAD_LIMITS = Object.freeze({ min: 1, max: 24, fallback: 3 });

export function clampMonthsAhead(value: unknown): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return MONTHS_AHEAD_LIMITS.fallback;
  return Math.min(MONTHS_AHEAD_LIMITS.max, Math.max(MONTHS_AHEAD_LIMITS.min, n));
}

/**
 * Creates any missing partition from the current month to `monthsAhead` months ahead, for every
 * table. A table that does not exist (a partly migrated database) is skipped, not an error.
 * Returns how many partitions were created per table.
 */
export async function ensureMonthlyPartitions(db, monthsAhead: unknown = MONTHS_AHEAD_LIMITS.fallback) {
  const ahead = clampMonthsAhead(monthsAhead);
  const created: Record<string, number> = {};
  for (const { table, prefix } of MONTHLY_PARTITIONED_TABLES) {
    const { rows: exists } = await db.query('SELECT to_regclass($1) IS NOT NULL AS ok', [table]);
    if (!exists[0]?.ok) continue;
    const { rows } = await db.query('SELECT ensure_monthly_partitions($1, $2, $3) AS created', [table, prefix, ahead]);
    created[table] = Number(rows[0]?.created ?? 0);
  }
  return { monthsAhead: ahead, created };
}
