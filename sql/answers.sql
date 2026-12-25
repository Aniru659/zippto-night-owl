-- Q01
SELECT count(*) AS deliveries FROM delivered;
-- Q02
SELECT city, sum(gmv-refund) AS net_gmv
FROM post GROUP BY city ORDER BY net_gmv DESC;
-- Q03
SELECT 100.0*countif(band='Night')/count(*) AS night_pct FROM post;
-- Q04
SELECT band, avg(gmv) AS aov FROM post GROUP BY band ORDER BY band DESC;
-- Q05
SELECT band, 100.0*countif(ontime)/count(*) AS on_time_pct
FROM post GROUP BY band ORDER BY band DESC;
-- Q06
SELECT band, sum(margin)/sum(orders) AS cm_per_order
FROM economics GROUP BY band ORDER BY band DESC;
-- Q07
SELECT city, margin/orders AS night_cm_per_order
FROM economics WHERE band='Night' ORDER BY night_cm_per_order LIMIT 1;
-- Q08
SELECT 100.0*countif(orders>=2)/countif(orders>=1) AS repeat_pct FROM assigned;
-- Q09
SELECT band, 100.0*sum(refund)/sum(gmv) AS refund_pct
FROM post GROUP BY band ORDER BY band DESC;
-- Q10
SELECT count(*)-count(DISTINCT order_id) AS duplicates_removed FROM raw;
-- Q11
SELECT countif(ends_with(created_at,'Z')) AS utc_rows FROM raw;
-- Q12
WITH rates AS (
 SELECT avg(orders) FILTER(arm='free_delivery') AS free_per_user,
        avg(orders) FILTER(arm='control') AS control_per_user FROM assigned
)
SELECT *,100*(free_per_user/control_per_user-1) AS lift_pct FROM rates;
