"""Independent pandas path. Re-read the raw CSVs, not the SQL views."""
from pathlib import Path
import json
import numpy as np
import pandas as pd

def verify(results):
    raw=Path("data/raw")
    x=pd.read_csv(raw/'orders.csv')
    utc=x.source_system.eq("legacy_pos")
    assert utc.equals(x.created_at.str.endswith('Z'))
    dropped=x.order_id.duplicated()
    y=x[~dropped].copy()
    y['local']=pd.to_datetime(y.created_at.str.rstrip('Z'),format="mixed")+pd.to_timedelta(330*utc[~dropped].astype(int),unit='m')
    y.city=y.city.str.strip().str.lower().replace({'blr':'bengaluru','bangalore':'bengaluru','hyd':'hyderabad','bombay':'mumbai','gurgaon':'gurugram'}).str.title()
    stores=pd.read_csv(raw/'stores.csv')
    assert y.city.eq(y.store_id.map(stores.set_index('store_id').city)).all()
    refunds=y.loc[(y.status=='REFUNDED')&~y.is_test].copy()
    refunds.index=refunds.order_id.str.slice(stop=-2)
    sales=y[(y.status=='DELIVERED')&~y.is_test].copy()
    assert refunds.index.isin(sales.order_id).all()
    p=sales[sales.local.ge('2026-09-28')].copy()
    p['refund']=-p.order_id.map(refunds.gmv).fillna(0)
    cost=json.loads((raw/'cost_sheet.json').read_text())
    rider=pd.read_csv(raw/'cost_rider_by_hour.csv').set_index('hour').rider_cost_per_order
    p['cm']=(p.gmv-p.discount)*cost['gross_margin_on_goods']+p.delivery_fee-p.local.dt.hour.map(rider)-cost['packaging_cost_per_order']
    night=p[p.local.dt.hour<4]
    day=p[p.local.dt.hour>=4]
    fixed=stores[stores.night_enabled].groupby('city').size()*56*cost['night_store_cost_per_store_per_night_inr']
    ranks=(p.gmv-p.refund).groupby(p.city).sum().sort_values(ascending=False)
    cities=(night.groupby('city').cm.sum()-fixed)/night.city.value_counts()
    freq=night.customer_id.value_counts()
    a=pd.read_csv(raw/'experiment_assignment.csv')
    rates=a.customer_id.map(freq).fillna(0).groupby(a.experiment_group).mean()
    groups=[night,day]
    expect=[[len(sales)],ranks.values,[100*len(night)/len(p)],[g.gmv.mean() for g in groups],
            [100*(g.delivered_minutes<=g.promised_minutes).mean() for g in groups],
            [(night.cm.sum()-fixed.sum())/len(night),day.cm.mean()],[cities.min()],
            [100*(freq>=2).mean()],[100*g.refund.sum()/g.gmv.sum() for g in groups],
            [dropped.sum()],[utc.sum()],[rates.free_delivery,rates.control,100*(rates.free_delivery/rates.control-1)]]
    assert len(results)==len(expect)==12 and list(results[1][1].city)==list(ranks.index)
    assert results[6][1].city.item()==cities.idxmin()
    for i,((_,d),target) in enumerate(zip(results,expect),1):
        if 'band' in d:
            assert list(d.band)==['Night','Day']
        values=d.select_dtypes('number').to_numpy().ravel()
        np.testing.assert_allclose(values,target,rtol=0,atol=1e-6,err_msg=f'Q{i}')
    print('Q01–12: SQL = independent pandas to 1e-6.')
