-- One row per randomized customer. Zeros must remain in all arm averages.
WITH results AS (
 SELECT customer_id,
        sum(variable_cm) FILTER (band='Day') AS day_cm,
        sum(variable_cm) AS all_cm,
        sum(variable_cm) FILTER (band='Night' AND wk<=4) AS early_cm,
        sum(variable_cm) FILTER (band='Night' AND wk>4) AS late_cm,
        sum(refund) FILTER (band='Night') AS night_refund
 FROM post GROUP BY 1
)
SELECT a.*, coalesce(r.day_cm,0) AS day_cm,
       coalesce(r.early_cm,0) AS early_cm, coalesce(r.late_cm,0) AS late_cm,
       coalesce(r.all_cm,0) AS all_cm, coalesce(r.night_refund,0) AS night_refund
FROM assigned a LEFT JOIN results r USING(customer_id)
ORDER BY customer_id
