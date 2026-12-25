"""Estimate differences at the unit of assignment, including non-buyers."""
import numpy as np
import pandas as pd
from scipy import stats

def compare(frame, column, denominator=None):
    # Group means or ratios of sums. For AOV use the customer-level ratio influence function.
    vals=[]
    for arm in ('control','free_delivery'):
        g=frame[frame.arm==arm]
        x=g[column].to_numpy(dtype=float)
        y=g[denominator].to_numpy(dtype=float) if denominator else np.ones(len(x))
        estimate=x.mean()/y.mean()
        influence=(x-estimate*y)/y.mean()
        vals.append((estimate,influence.var(ddof=1)/len(x)))
    (control,v0),(free,v1)=vals
    delta=free-control
    se=np.sqrt(v0+v1)
    return dict(control=control,free=free,delta=delta,lo=delta-1.96*se,hi=delta+1.96*se,
                p=2*stats.norm.sf(abs(delta)/se))

def experiment(con):
    a=con.sql("""WITH base AS (
      SELECT customer_id, countif(dt<'2026-09-28') AS prior,
      sum(if(dt<'2026-09-28',gmv,0)) AS prior_spend,
      countif(dt>='2026-09-28' AND band='Day') AS daytime
      FROM delivered GROUP BY 1)
      SELECT a.*,coalesce(b.prior,0) AS pre,coalesce(prior_spend,0) AS baseline_gmv,
        coalesce(daytime,0) AS daytime FROM assigned a LEFT JOIN base b USING(customer_id)
      ORDER BY customer_id""").df()
    a['converted']=100*(a.orders>0).astype(int)
    a['day_change']=a.daytime-a.pre
    groups=a.arm.value_counts()
    assert len(a)==a.customer_id.nunique()==42000
    assert con.sql("SELECT count(*) FROM users WHERE assigned_at != DATE '2026-09-28' OR city IS NULL").fetchone()[0]==0
    assert con.sql("SELECT count(*) FROM post WHERE band='Night' AND delivery_fee!=if(arm='control',25,0)").fetchone()[0]==0
    table={k:compare(a,k) for k in ['pre','baseline_gmv','orders','converted','cm','day_change']}
    table['aov']=compare(a,'spend','orders')
    table['variable_per_order']=compare(a,'cm','orders')
    weekly=con.sql("""SELECT customer_id,wk,count(*) AS n FROM post
      WHERE band='Night' GROUP BY ALL""").df().pivot(index='customer_id',columns='wk',values='n')
    weekly=weekly.reindex(a.customer_id).fillna(0).reset_index(drop=True)
    a['change']=(weekly[7]+weekly[8]-weekly[1]-weekly[2])/2
    table['decay']=compare(a,'change')
    weekly['arm']=a.arm
    trend=[compare(weekly,w) for w in range(1,9)]
    cohorts=a.groupby(a.orders>0)[['pre','daytime','day_change']].mean()
    cohorts['n']=a.groupby(a.orders>0).size()
    return dict(groups=groups.to_dict(),srm=stats.chisquare(groups).pvalue,
        city_p=stats.chi2_contingency(pd.crosstab(a.city,a.arm)).pvalue,
        stats=table,weekly=trend,cohorts=cohorts.to_dict('records'))

def forecast(con):
    """28-day projections tested on expanding training prefixes. Partial folds overlap."""
    y=con.sql('SELECT dt,sum(n) AS n FROM nights GROUP BY dt ORDER BY dt').df().n.to_numpy()
    assert len(y)==56
    def predict(history,days):
        last=history[-7:]
        avg=history[-21:].reshape(3,7).mean(axis=0)
        return np.stack([np.resize(last,days),np.resize(avg,days)])
    errors=[]
    for cutoff in (21,28):
        errors.append(predict(y[:cutoff],28)-y[cutoff:cutoff+28])
    err=np.concatenate(errors,axis=1)
    mae=np.abs(err).mean(axis=1)
    # Expose each overlapping backtest so a reviewer can see the variation.
    folds=[]
    for cutoff,diff in zip((21,28),errors):
        actual=y[cutoff:cutoff+28]
        folds.append(dict(train=cutoff,actual=int(actual.sum()),
            predicted=int(actual.sum()+diff[0].sum()),
            mae=np.abs(diff).mean(axis=1).tolist(),
            wape=float(100*np.abs(diff[0]).sum()/actual.sum())))
    winner=mae.argmin()
    projection=predict(y,28)[winner]
    return dict(folds=folds,history=y.tolist(),mae=mae.tolist(),method=['Last week','Three-week weekday mean'][winner],
      total=round(projection.sum()),daily=np.round(projection,1).tolist(),
      typical=np.percentile(abs(err[winner]),90))
