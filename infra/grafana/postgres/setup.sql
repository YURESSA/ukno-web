\set ON_ERROR_STOP on
\set reader_password `printenv GRAFANA_DB_PASSWORD`

BEGIN;

SELECT format('CREATE ROLE ukno_grafana LOGIN PASSWORD %L', :'reader_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ukno_grafana')
\gexec
ALTER ROLE ukno_grafana PASSWORD :'reader_password';
ALTER ROLE ukno_grafana SET default_transaction_read_only = on;
ALTER ROLE ukno_grafana SET statement_timeout = '15s';
SELECT format('GRANT CONNECT ON DATABASE %I TO ukno_grafana', current_database())
\gexec

\if :{?local_setup}
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
\endif

DO $$
BEGIN
    IF has_database_privilege('ukno_grafana', current_database(), 'CREATE') OR
        EXISTS (SELECT FROM pg_namespace WHERE has_schema_privilege('ukno_grafana', oid, 'CREATE')) THEN
        RAISE EXCEPTION 'ukno_grafana must not have CREATE on the database or its schemas';
    END IF;
    IF EXISTS (
        SELECT FROM pg_class
        WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm', 'f')
          AND has_any_column_privilege('ukno_grafana', oid, 'SELECT, INSERT, UPDATE, REFERENCES')
    ) THEN
        RAISE EXCEPTION 'ukno_grafana must not have direct access to application data in public';
    END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS ukno_analytics;
REVOKE ALL ON SCHEMA ukno_analytics FROM PUBLIC;

CREATE OR REPLACE VIEW ukno_analytics.daily_sessions AS
SELECT date_trunc('day', start_datetime) AT TIME ZONE 'Asia/Yekaterinburg' AS day,
       count(*) AS sessions,
       count(DISTINCT event_id) AS events
FROM public.event_sessions
GROUP BY 1;

CREATE OR REPLACE VIEW ukno_analytics.daily_reservations AS
SELECT date_trunc('day', booked_at AT TIME ZONE :'app_timezone', 'Asia/Yekaterinburg') AS day,
       count(*) FILTER (WHERE NOT is_cancelled) AS reservations,
       count(*) FILTER (WHERE is_cancelled) AS cancelled,
       coalesce(sum(participants_count) FILTER (WHERE NOT is_cancelled), 0) AS participants
FROM public.reservations
GROUP BY 1;

CREATE OR REPLACE VIEW ukno_analytics.daily_admissions AS
SELECT date_trunc('day', admitted_at, 'Asia/Yekaterinburg') AS day,
       sum(participants_count) AS admitted
FROM public.reservation_admissions
GROUP BY 1;

CREATE OR REPLACE VIEW ukno_analytics.daily_merch_orders AS
SELECT date_trunc('day', created_at AT TIME ZONE :'app_timezone', 'Asia/Yekaterinburg') AS day,
       status,
       count(*) AS orders
FROM public.merch_orders
GROUP BY 1, 2;

GRANT USAGE ON SCHEMA ukno_analytics TO ukno_grafana;
GRANT SELECT ON ukno_analytics.daily_sessions, ukno_analytics.daily_reservations,
    ukno_analytics.daily_admissions, ukno_analytics.daily_merch_orders TO ukno_grafana;

COMMIT;
