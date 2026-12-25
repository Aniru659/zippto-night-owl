-- Run from the repository root in DuckDB. All timestamps below are local IST.
SET threads=3;
CREATE OR REPLACE TABLE raw AS SELECT * FROM read_csv('data/raw/orders.csv',
  types={'created_at':'VARCHAR','gmv':'DECIMAL(14,2)','discount':'DECIMAL(14,2)','delivery_fee':'DECIMAL(14,2)'});
CREATE OR REPLACE TABLE stores AS FROM read_csv_auto('data/raw/stores.csv');
CREATE OR REPLACE TABLE users AS SELECT a.*, c.city,c.signup_date
  FROM read_csv_auto('data/raw/experiment_assignment.csv') a
  LEFT JOIN read_csv_auto('data/raw/customers.csv') c USING(customer_id);
CREATE OR REPLACE TABLE rates AS FROM read_csv_auto('data/raw/cost_rider_by_hour.csv');
CREATE OR REPLACE TABLE costs AS SELECT gross_margin_on_goods::DECIMAL(5,4) AS take_rate,
 packaging_cost_per_order::DECIMAL(10,2) AS pack, night_store_cost_per_store_per_night_inr::DECIMAL(10,2) AS rent
 FROM read_json_auto('data/raw/cost_sheet.json');
-- Canonicalize city and time before removing repeated events. Preserve refund IDs.
CREATE OR REPLACE TABLE events AS
 SELECT DISTINCT r.* EXCLUDE(city, created_at, source_system), s.city,
   CASE WHEN ends_with(created_at,'Z') THEN timezone('Asia/Kolkata',created_at::TIMESTAMPTZ)
        ELSE created_at::TIMESTAMP END AS placed
 FROM raw r LEFT JOIN stores s USING(store_id);
-- build.py stops if different payloads survive for one ID.
CREATE OR REPLACE TABLE refunds AS
 SELECT regexp_replace(order_id,'-R$','') AS order_id, -sum(gmv) AS refunded
 FROM events WHERE status='REFUNDED' AND NOT is_test GROUP BY 1;
CREATE OR REPLACE TABLE delivered AS
 SELECT e.*, placed::DATE AS dt, hour(placed) AS hr,
   CASE WHEN hour(placed)<4 THEN 'Night' ELSE 'Day' END AS band,
   1 + (placed::DATE - DATE '2026-09-28') // 7 AS wk,
   coalesce(refunded,0) AS refund,experiment_group AS arm,
   delivered_minutes<=promised_minutes AS ontime,
   take_rate*(gmv-discount)+delivery_fee AS revenue,
   rider_cost_per_order::DECIMAL(10,2) AS rider, pack,
   revenue-rider-pack AS variable_cm
 FROM events e LEFT JOIN refunds USING(order_id)
 LEFT JOIN users u USING(customer_id)
 LEFT JOIN rates r ON r.hour=hour(e.placed)
 CROSS JOIN costs WHERE status='DELIVERED' AND NOT is_test;
CREATE OR REPLACE TABLE post AS FROM delivered WHERE placed>=TIMESTAMP '2026-09-28';
-- Fixed cost paid even if no order was placed. Calendar ends with deliveries, not refund events.
CREATE OR REPLACE TABLE calendar AS
 SELECT s.city,s.store_id, d::DATE AS dt, 1+(dt-DATE '2026-09-28')//7 AS wk,rent
 FROM stores s CROSS JOIN costs CROSS JOIN
 generate_series(DATE '2026-09-28',(SELECT max(dt) FROM post),INTERVAL 1 DAY) dates(d)
 WHERE night_enabled;
CREATE OR REPLACE TABLE nights AS
 SELECT c.*,count(p.order_id) AS n, coalesce(sum(p.variable_cm),0) AS variable
 FROM calendar c LEFT JOIN post p ON p.store_id=c.store_id AND p.dt=c.dt AND p.band='Night'
 GROUP BY ALL;
-- Allocate busy nights over their orders. Empty nights remain in the separate fixed-cost ledger.
CREATE OR REPLACE TABLE ledger AS
 SELECT p.*,coalesce(n.rent/nullif(n.n,0),0) AS fixed_share FROM post p
 LEFT JOIN nights n ON p.dt=n.dt AND p.store_id=n.store_id AND p.band='Night';
CREATE OR REPLACE VIEW economics AS
 WITH sales AS (SELECT city,band,count(*) AS orders,sum(variable_cm) AS contribution FROM post GROUP BY ALL),
 fixed AS (SELECT city,sum(rent) AS total FROM calendar GROUP BY city)
 SELECT city,band,orders,contribution,if(band='Night',total,0) AS fixed_cost,
 contribution-fixed_cost AS margin FROM sales JOIN fixed USING(city);
CREATE OR REPLACE VIEW assigned AS
 SELECT u.customer_id,u.experiment_group AS arm,u.city,count(p.order_id) AS orders,
 coalesce(sum(p.gmv),0) AS spend,coalesce(sum(p.variable_cm),0) AS cm
 FROM users u LEFT JOIN post p ON p.customer_id=u.customer_id AND p.band='Night' GROUP BY ALL;
