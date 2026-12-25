-- Query the cleaned ledger for a selection, its eight-week trend and its peers.
-- The store-night allocation is computed before filtering in prepare.sql.
WITH per_buyer AS (
  SELECT COALESCE(city,'*') AS city_key, COALESCE(store_id,'*') AS shop,
    COALESCE(wk,0) AS week_key, customer_id,
    count(*) AS n, sum(gmv) AS gross, sum(refund) AS refunded,
    sum(revenue) AS rev, sum(variable_cm) AS vc, sum(fixed_share) AS fixed,
    countif(ontime) AS good, sum(discount) AS promo,
    sum(delivery_fee) AS fee, sum(rider) AS rider_total
  FROM ledger
  WHERE ($band='*' OR band=$band) AND ($arm='*' OR arm=$arm)
    AND ($city='*' OR city=$city)
  GROUP BY customer_id, GROUPING SETS ((city,store_id),(city),()), CUBE(wk)
), totals AS (
  SELECT city_key, shop, week_key, sum(n) AS orders, sum(gross) AS gmv,
    sum(refunded) AS refunds, sum(rev) AS revenue, sum(vc) AS variable,
    sum(fixed) AS fixed, sum(good) AS ontime, count(*) AS buyers,
    countif(n>1) AS repeats, sum(promo) AS discounts, sum(fee) AS fees,
    sum(rider_total) AS riders
  FROM per_buyer
  WHERE (city_key=$city AND shop=$store)
    OR (week_key=$week AND
      (($city='*' AND city_key!='*' AND shop='*') OR
       ($city!='*' AND city_key=$city AND shop!='*')))
  GROUP BY 1,2,3
)
SELECT * FROM totals ORDER BY 1,2,3
