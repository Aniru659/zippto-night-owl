"""Additional decision checks using the same v1.1 ledger as the 12 questions."""
from pathlib import Path
import json
import numpy as np
from analysis import compare

SQL = Path(__file__).resolve().parent / 'sql'


def project(users, costs):
    """Apply the paid arm's mean per assigned user to the city's fixed population."""
    paid = users.loc[users.arm.eq("control")]
    size = len(users)
    n = len(paid)
    assert n > 1
    paid_orders = paid.orders.mean() * size
    paid_total = paid.cm.mean() * size - costs
    # Approximate repeated-sampling SE for projected totals. No finite population correction.
    se = paid.cm.std(ddof=1) / np.sqrt(n) * size
    observed = users.cm.sum() - costs
    unchanged = observed + 25 * users.loc[users.arm.eq("free_delivery"),"orders"].sum()
    # Compare two 28-night halves using the same randomized users. Include zeros twice.
    halves = {}
    for period in ('early_cm', 'late_cm'):
        v = paid[period]
        estimate = v.mean()*size - costs/2
        half_width = 1.96 * v.std(ddof=1) / np.sqrt(n) * size
        halves[period] = [estimate, estimate-half_width, estimate+half_width]
    assert np.isclose(halves['early_cm'][0] + halves['late_cm'][0], paid_total)
    return dict(halves=halves, size=size, controls=n, paidOrders=paid_orders, orders=int(users.orders.sum()),
                observed=observed, paid=paid_total, variance=se**2,
                fixed=costs, static=unchanged, paidMean=paid.cm.mean(),
                lo=paid_total-1.96*se, hi=paid_total+1.96*se)


def policy(c):
    users = c.sql((SQL/'policy.sql').read_text()).df()
    assert len(users)==users.customer_id.nunique()==42000
    assert c.sql("SELECT count(*) FROM post p JOIN users u USING(customer_id) WHERE u.city!=p.city").fetchone()[0]==0
    assert np.allclose(users.day_cm+users.cm,users.all_cm)
    totals = c.sql("SELECT city, sum(rent) FROM nights GROUP BY city ORDER BY city").fetchall()
    cities = {city:project(users[users.city==city],float(cost)) for city,cost in totals}
    combo = {k:sum(v[k] for v in cities.values()) for k in
             ('size','controls','paidOrders','orders','observed','paid','variance','fixed','static')}
    combo.update(lo=combo['paid']-1.96*np.sqrt(combo['variance']),hi=combo['paid']+1.96*np.sqrt(combo['variance']))
    assert abs(combo['observed']-float(c.sql("SELECT sum(variable-rent) FROM nights").fetchone()[0]))<1e-5
    users['refund_stress'] = users.cm-users.night_refund
    # Ratio of arm means, delta method on the log scale with independent assignments.
    ctrl,free = [users.loc[users.arm.eq(g),'orders'].astype(float) for g in ('control','free_delivery')]
    ratio = free.mean()/ctrl.mean()
    log_se=np.sqrt(sum(v.var(ddof=1)/(len(v)*v.mean()**2) for v in (ctrl,free)))
    lift=[float(100*(ratio*np.exp(z*log_se)-1)) for z in (-1.96,0,1.96)]
    # One receipt per scheduled opening, including fixed costs.
    shifts=c.sql((SQL/'openings.sql').read_text()).df()
    assert len(shifts)==896 and not shifts.duplicated(['store_id','dt']).any()
    assert np.allclose(shifts.revenue-shifts.direct-shifts.rent,shifts.cm)
    shifts['dt']=shifts.dt.dt.strftime('%Y-%m-%d')
    records=json.loads(shifts.to_json(orient='records', double_precision=8))
    z=c.sql("""WITH a AS (
       SELECT created_at::TIMESTAMPTZ AT TIME ZONE 'UTC' AS wall,
              created_at::TIMESTAMPTZ AT TIME ZONE 'Asia/Kolkata' AS local_time
       FROM raw WHERE ends_with(created_at,'Z'))
       SELECT countif((hour(wall)<4)!=(hour(local_time)<4)),
        countif((wall::DATE<'2026-09-28') AND (local_time::DATE>='2026-09-28'))
       FROM a""").fetchone()
    total_orders=int(users.orders.sum())
    night_refunds=float(users.night_refund.sum())
    assert total_orders==int(shifts.n.sum())
    segment=shifts.loc[shifts.city.isin(['Gurugram','Hyderabad'])]
    assert len(segment)==448
    # Does the broad conclusion survive the more punitive policy charging refunds in full?
    stress=combo['observed']-night_refunds
    return dict(cities=cities, network=combo, lift=lift, nightRefunds=night_refunds,
        stressCM=stress/total_orders, hourSwitch=z[0], launchSwitch=z[1],
        counts=[int(len(x)) for x in (ctrl,free)], zeroBuyers=[int((x==0).sum()) for x in (ctrl,free)],
        armOrders=[int(x.sum()) for x in (ctrl,free)], openings=records,
        splitPositive=int((segment.cm>0).sum()), combinedCost=float(segment.rent.sum()),
        combinedVC=float((segment.cm+segment.rent).sum()),
        allPositive=int((shifts.cm>0).sum()),
        tests={k:compare(users,k) for k in ['day_cm','all_cm','refund_stress']})
