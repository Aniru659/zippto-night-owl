-- The opening calendar is the left side, so an empty shift retains its rent.
WITH receipts AS (
 SELECT store_id,dt,sum(revenue) AS revenue,sum(rider+pack) AS direct,
        sum(delivery_fee) AS fees,countif(ontime) AS ontime
 FROM post WHERE band='Night' GROUP BY 1,2
)
SELECT store_id, city, dt, n, coalesce(revenue,0) AS revenue,
       coalesce(direct,0) AS direct, coalesce(fees,0) AS fees,
       coalesce(ontime,0) AS ontime, rent, variable-rent AS cm
FROM nights LEFT JOIN receipts USING(store_id,dt)
ORDER BY city,store_id,dt
