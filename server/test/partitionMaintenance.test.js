/**
 * partitionMaintenance.test.js — the monthly partitions never run out again (migration 115), and
 * a phone number typed the way it is dialled finds its account.
 *
 * On 2026-12-06 every sign-in failed with a 500: the audit row a login writes had no December
 * partition, because the "monthly job" the partition migrations promised was never written.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MONTHLY_PARTITIONED_TABLES,
  ensureMonthlyPartitions,
  clampMonthsAhead,
  MONTHS_AHEAD_LIMITS,
} from '../src/services/partitionMaintenance.service.ts';
import { canonicalBdPhone } from '../src/repositories/user.repository.ts';
import { canonicalBdPhone as clientCanonicalBdPhone } from '../../client/src/pages/auth/LoginPage.ts';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const migrations = new URL('../src/db/migrations/', import.meta.url);

describe('monthly partitions', () => {
  test('every table a migration partitions by RANGE is maintained, with its own name prefix', async () => {
    const { readdirSync } = await import('node:fs');
    const partitioned = new Set();
    for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql'))) {
      const sql = readFileSync(new URL(file, migrations), 'utf8');
      // One CREATE TABLE statement at a time, so a match never spans two tables.
      for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)\s*\(([^;]*);/g)) {
        if (/\)\s*PARTITION BY RANGE/.test(m[2])) partitioned.add(m[1]);
      }
      for (const m of sql.matchAll(/'(\w+?_p?)'\s*\|\|\s*to_char\(range_start, 'YYYY_MM'\)/g)) {
        const prefix = m[1];
        const entry = MONTHLY_PARTITIONED_TABLES.find((t) => t.prefix === prefix);
        assert.ok(entry, `partition prefix ${prefix} from ${file} is maintained`);
      }
    }
    assert.ok(partitioned.size > 0);
    for (const table of partitioned) {
      assert.ok(MONTHLY_PARTITIONED_TABLES.some((t) => t.table === table), `${table} is in MONTHLY_PARTITIONED_TABLES`);
    }
  });

  test('ensureMonthlyPartitions calls the SQL function for each existing table, skipping a missing one', async () => {
    const calls = [];
    const db = {
      async query(sql, params) {
        if (sql.includes('to_regclass')) return { rows: [{ ok: params[0] !== 'ad_impressions' }] };
        calls.push(params);
        return { rows: [{ created: 2 }] };
      },
    };
    const result = await ensureMonthlyPartitions(db, 5);
    assert.deepEqual(calls, [
      ['audit_logs', 'audit_logs_', 5],
      ['ledger_transactions', 'ledger_transactions_', 5],
    ]);
    assert.deepEqual(result, { monthsAhead: 5, created: { audit_logs: 2, ledger_transactions: 2 } });
  });

  test('months ahead is clamped to its bounds', () => {
    assert.equal(clampMonthsAhead('nope'), MONTHS_AHEAD_LIMITS.fallback);
    assert.equal(clampMonthsAhead(0), MONTHS_AHEAD_LIMITS.min);
    assert.equal(clampMonthsAhead(999), MONTHS_AHEAD_LIMITS.max);
    assert.equal(clampMonthsAhead(6), 6);
  });

  test('the migration defines the function and runs it for all three tables; boot and the daily job call it', () => {
    const sql = read('../src/db/migrations/115_partition_maintenance.sql');
    assert.match(sql, /CREATE OR REPLACE FUNCTION ensure_monthly_partitions/);
    for (const { table, prefix } of MONTHLY_PARTITIONED_TABLES) {
      assert.match(sql, new RegExp(`ensure_monthly_partitions\\('${table}', '${prefix}', \\d+\\)`));
    }
    const app = read('../src/app.ts');
    assert.match(app, /registerPartitionMaintenanceJob\(config\.database\.partitionMonthsAhead\)/);
    assert.match(app, /ensureMonthlyPartitions\(pool, config\.database\.partitionMonthsAhead\)/);
    assert.match(read('../../.env.example'), /^PARTITION_MONTHS_AHEAD=\d+/m);
  });
});

describe('phone typed as dialled', () => {
  const cases = [
    ['01700000007', '+8801700000007'],
    ['8801700000007', '+8801700000007'],
    ['+8801700000007', '+8801700000007'],
    ['017-0000 0007', '+8801700000007'],
    ['01200000007', '01200000007'], // not a mobile prefix: left as typed
    ['abc', 'abc'],
  ];
  test('server and client agree', () => {
    for (const [input, want] of cases) {
      assert.equal(canonicalBdPhone(input), want, input);
      assert.equal(clientCanonicalBdPhone(input), want, `client ${input}`);
    }
  });
});
