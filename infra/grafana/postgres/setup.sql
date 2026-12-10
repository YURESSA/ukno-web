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

CREATE OR REPLACE VIEW ukno_analytics.daily_event_performance AS
WITH bookings AS (
    SELECT session_id,
           count(*) AS reservations,
           count(*) FILTER (WHERE is_cancelled) AS cancelled,
           sum(participants_count) FILTER (WHERE NOT is_cancelled) AS booked_places,
           sum(checked_in_count) FILTER (WHERE NOT is_cancelled) AS admitted
    FROM public.reservations
    GROUP BY session_id
)
SELECT date_trunc('day', s.start_datetime) AT TIME ZONE 'Asia/Yekaterinburg' AS day,
       e.event_id,
       e.title,
       sum(s.max_participants) AS capacity,
       coalesce(sum(b.reservations), 0) AS reservations,
       coalesce(sum(b.cancelled), 0) AS cancelled,
       coalesce(sum(b.booked_places), 0) AS booked_places,
       coalesce(sum(b.admitted), 0) AS admitted,
       coalesce(sum(b.booked_places) FILTER (WHERE s.start_datetime <= now() AT TIME ZONE 'Asia/Yekaterinburg'), 0) AS booked_started,
       coalesce(sum(b.admitted) FILTER (WHERE s.start_datetime <= now() AT TIME ZONE 'Asia/Yekaterinburg'), 0) AS admitted_started
FROM public.event_sessions s
JOIN public.events e ON e.event_id = s.event_id
LEFT JOIN bookings b ON b.session_id = s.session_id
GROUP BY 1, e.event_id, e.title;

CREATE OR REPLACE VIEW ukno_analytics.daily_merch_revenue AS
SELECT date_trunc('day', created_at AT TIME ZONE :'app_timezone', 'Asia/Yekaterinburg') AS day,
       sum(total_price) AS revenue,
       count(*) AS paid_orders
FROM public.merch_orders
WHERE status IN ('paid', 'completed')
GROUP BY 1;

CREATE OR REPLACE VIEW ukno_analytics.daily_merch_products AS
SELECT date_trunc('day', o.created_at AT TIME ZONE :'app_timezone', 'Asia/Yekaterinburg') AS day,
       i.product_name,
       sum(i.quantity) AS quantity
FROM public.merch_orders o
JOIN public.merch_order_items i ON i.order_id = o.order_id
WHERE o.status IN ('paid', 'completed')
GROUP BY 1, i.product_name;

GRANT USAGE ON SCHEMA ukno_analytics TO ukno_grafana;
GRANT SELECT ON ukno_analytics.daily_sessions, ukno_analytics.daily_reservations,
    ukno_analytics.daily_admissions, ukno_analytics.daily_merch_orders,
    ukno_analytics.daily_event_performance, ukno_analytics.daily_merch_revenue,
    ukno_analytics.daily_merch_products TO ukno_grafana;

COMMIT;
