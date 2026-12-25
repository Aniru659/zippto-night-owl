"""Run with Python 3.12. Produces only public aggregate outputs."""
import json,re,os
from pathlib import Path
from check import load,answers
from source_data import prepare,ROOT,RAW
from verify import verify
from analysis import experiment,forecast
from policy import policy

def records(frame):
    return json.loads(frame.to_json(orient='records',double_precision=9))

def build():
    os.chdir(ROOT)
    out=Path('outputs')
    out.mkdir(exist_ok=True)
    prepare()
    c=load()
    scalar=lambda q:c.sql(q).fetchone()[0]
    assert scalar('SELECT count(*)-count(distinct order_id) FROM events')==0
    assert scalar("SELECT count(*) FROM delivered WHERE city IS NULL OR arm IS NULL OR rider IS NULL OR ontime IS NULL")==0
    assert scalar("SELECT count(*) FROM delivered d LEFT JOIN read_csv_auto('data/raw/riders.csv') r USING(rider_id) WHERE r.city IS NULL OR r.city!=d.city")==0
    assert scalar("SELECT count(*) FROM refunds r ANTI JOIN delivered USING(order_id)")==0
    assert scalar("SELECT count(*) FROM raw WHERE ends_with(created_at,'Z') != (source_system='legacy_pos')")==0
    assert scalar("SELECT count(*) FROM nights")==896
    assert scalar("SELECT sum(n) FROM nights")==scalar("SELECT count(*) FROM post WHERE band='Night'")
    assert scalar("SELECT count(*) FROM ledger")==scalar("SELECT count(*) FROM post")
    assert abs(float(scalar("SELECT sum(fixed_share) FROM ledger"))+float(scalar("SELECT coalesce(sum(rent) FILTER(n=0),0) FROM nights"))-2060800)<.001
    assert scalar("SELECT placed::VARCHAR FROM delivered WHERE order_id='O0165897'")=='2026-09-28 00:54:24'
    assert float(scalar("SELECT gmv-refund FROM delivered WHERE order_id='O0306630'"))==27.82
    result=answers(c)
    verify(result)
    questions=re.findall(r'^\d+\. (.+)$',(RAW/'questions.md').read_text().replace('**',''),re.M)
    assert len(questions)==12
    qa=[dict(q=q,sql=s,rows=records(d)) for q,(s,d) in zip(questions,result)]
    (out/'answers.json').write_text(json.dumps(qa,indent=2))
    # For every filter combination recalculate repeat rate from user counts. No user IDs exported.
    cube=c.sql("""WITH buyers AS (
      SELECT coalesce(city,'*') AS city_key,coalesce(store_id,'*') AS shop,
      coalesce(wk,0) AS week_key,coalesce(arm,'*') AS variant,coalesce(band,'*') AS period,
      customer_id,count(*) AS n,sum(gmv) AS gross,sum(refund) AS refunded,
      sum(revenue) AS rev,sum(variable_cm) AS vc,sum(fixed_share) AS fixed,
      countif(ontime) AS good,sum(discount) AS promo,sum(delivery_fee) AS fee,sum(rider) AS rider_total
      FROM ledger GROUP BY customer_id,GROUPING SETS ((city,store_id),(city),()), CUBE(wk,arm,band)
    ) SELECT city_key,shop,week_key,variant,period,sum(n) AS orders,sum(gross) AS gmv,
      sum(refunded) AS refunds,sum(rev) AS revenue,sum(vc) AS variable,sum(fixed) AS fixed,
      sum(good) AS ontime,count(*) AS buyers,countif(n>1) AS repeats,sum(promo) AS discounts,sum(fee) AS fees,sum(rider_total) AS riders
    FROM buyers GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5""").df()
    # No idle cells in v1.1. If the snapshot changes, require a policy for attributing idle rent to arms.
    assert scalar('SELECT countif(n=0) FROM nights')==0
    cube.to_csv(out/'metrics.csv',index=False)
    metrics={'|'.join(map(str,r[:5])):list(r[5:]) for r in cube.itertuples(index=False,name=None)}
    assert abs(metrics['*|*|0|*|Night'][5]-2060800)<.001
    audit=c.sql("""SELECT (SELECT count(*) FROM raw) AS raw_count,
    (SELECT count(*) FROM raw r JOIN stores s USING(store_id) WHERE r.city!=s.city) AS mapped,
    (SELECT count(*) FROM events) AS unique_count,countif(is_test) AS tests,
    countif(NOT is_test AND status='CANCELLED') AS cancelled,
    countif(NOT is_test AND status='REFUNDED') AS refunds,
    (SELECT count(*) FROM post) AS post_count FROM events""").df()
    data=dict(policy=policy(c),metrics=metrics,qa=qa,audit=records(audit)[0],experiment=experiment(c),forecast=forecast(c),
       stores=records(c.sql('SELECT * FROM stores ORDER BY city,store_id').df()),
       hours=records(c.sql("SELECT city,hr,count(*) AS orders,sum(variable_cm-fixed_share) AS cm FROM ledger GROUP BY ALL ORDER BY 1,2").df()))
    (out/'study.json').write_text(json.dumps(data,allow_nan=False,separators=(',',':')))
    print("Saved the checked Night Owl snapshot.")
if __name__=='__main__':
    build()
