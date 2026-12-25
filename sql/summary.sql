-- Public mode uses exact cohort counts, including totals built from distinct buyers.
SELECT city_key, shop, week_key, orders, gmv, refunds, revenue, variable,
       fixed, ontime, buyers, repeats, discounts, fees, riders
FROM cube_data
WHERE period=$band AND variant=$arm AND (
  (city_key=$city AND shop=$store)
  OR (week_key=$week AND
    (($city='*' AND city_key!='*' AND shop='*') OR
     ($city!='*' AND city_key=$city AND shop!='*'))))
ORDER BY 1,2,3
