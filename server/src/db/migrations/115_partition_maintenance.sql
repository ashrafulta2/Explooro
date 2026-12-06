-- 115_partition_maintenance.sql — keep next month's partitions ready, forever.
--
-- audit_logs (003), ledger_transactions (012) and ad_impressions (021) are partitioned by month.
-- Each migration created "the current month plus three ahead" and promised a monthly job to carry
-- on (Prompt 12.x). That job was never written, so once the last month ran out every INSERT failed
-- with "no partition of relation ... found for row". On 2026-12-06 that was every sign-in: the
-- login writes an audit row, so the seeded development passwords looked broken.
--
-- This adds one function that creates any missing month from the current one up to `months_ahead`,
-- calls it now, and leaves it for services/partitionMaintenance.service.ts to call at boot and
-- daily (job `partition_maintenance`).
--
-- WHY not a DEFAULT partition as a safety net: Postgres refuses to create a month's partition while
-- the default one holds rows in that range, so the net would itself block the fix.
-- WHY the names are kept: the same names the original migrations used (`audit_logs_YYYY_MM`,
-- `ledger_transactions_YYYY_MM`, `ad_impressions_pYYYY_MM`), so an existing month is recognised.

CREATE OR REPLACE FUNCTION ensure_monthly_partitions(parent TEXT, name_prefix TEXT, months_ahead INT)
RETURNS INT AS $$
DECLARE
  month_start DATE := date_trunc('month', now())::date;
  range_start DATE;
  partition_name TEXT;
  created INT := 0;
  i INT;
BEGIN
  FOR i IN 0..GREATEST(months_ahead, 0) LOOP
    range_start := (month_start + make_interval(months => i))::date;
    partition_name := name_prefix || to_char(range_start, 'YYYY_MM');
    IF to_regclass(partition_name) IS NULL THEN
      EXECUTE format(
        'CREATE TABLE %I PARTITION OF %I FOR VALUES FROM (%L) TO (%L)',
        partition_name, parent, range_start, (range_start + interval '1 month')::date
      );
      created := created + 1;
    END IF;
  END LOOP;
  RETURN created;
END;
$$ LANGUAGE plpgsql;

SELECT ensure_monthly_partitions('audit_logs', 'audit_logs_', 3);
SELECT ensure_monthly_partitions('ledger_transactions', 'ledger_transactions_', 3);
SELECT ensure_monthly_partitions('ad_impressions', 'ad_impressions_p', 3);
