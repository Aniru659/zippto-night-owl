"""Cross-check the decision brief from the order ledger and exercise an idle night."""
from math import isclose, sqrt
from backend import Engine, local_source
import pandas as pd


def near(x, y):
    assert isclose(x, y, abs_tol=1e-6, rel_tol=0), (x, y)


def run():
    service = Engine(local_source())
    d = service.study['policy']
    openings = pd.DataFrame(d['openings'])
    assert len(openings) == len(openings[['store_id','dt']].drop_duplicates()) == 896
    assert (openings.groupby('store_id').size() == 56).all()
    assert (openings.cm > 0).sum() == d['allPositive'] == 141
    assert openings.n.sum() == sum(d['armOrders']) == 29343
    near(openings.cm.sum(), d['network']['observed'])
    target = openings.query('city in ["Hyderabad", "Gurugram"]')
    assert (target.cm > 0).sum() == d['splitPositive'] == 1
    near((target.cm.sum() + target.rent.sum()) / target.rent.sum(),
         d['combinedVC'] / d['combinedCost'])
    assert d['cities']['Mumbai']['static'] > 0 > d['cities']['Mumbai']['paid']
    assert d['cities']['Mumbai']['lo'] < 0 < d['cities']['Mumbai']['hi']
    assert d['cities']['Bengaluru']['lo'] > 0
    print('PASS 896 store-nights, 448-night closure decision and sign reversal')
    if service.mode != 'orders':
        print('No local v1.1 ledger. Skipping raw checks.')
        return
    db = service.db
    users = db.sql('SELECT customer_id,city,experiment_group FROM users').df()
    orders = db.sql("SELECT customer_id,store_id,dt,gmv,discount,delivery_fee,rider,pack FROM post WHERE hr<4").df()
    orders['net'] = .22*(orders.gmv-orders.discount)+orders.delivery_fee-orders.rider-orders.pack
    orders['dt'] = orders.dt.dt.strftime('%Y-%m-%d')
    actual = orders.groupby(['store_id','dt']).net.sum().rename('actual')
    check = openings.join(actual, on=['store_id','dt'])
    assert (check.actual.fillna(0)-2300-check.cm).abs().max() < 1e-6
    users = users.join(orders.groupby('customer_id').net.agg(['sum','size']),on='customer_id').fillna(0)
    assert len(users) == 42000 and (users['size'] == 0).sum() == 33032
    for city, entries in users.groupby('city'):
        paid = entries[entries.experiment_group == 'control']
        v = d['cities'][city]
        rent = len(openings[openings.city == city])*2300
        near(entries['sum'].sum()-rent, v['observed'])
        near(entries['sum'].sum()-rent+25*(entries['size'].sum()-paid['size'].sum()), v['static'])
        near(paid['sum'].mean()*len(entries)-rent, v['paid'])
        near(paid['size'].mean()*len(entries), v['paidOrders'])
        near(v['paid']+1.96*paid['sum'].std()*len(entries)/sqrt(len(paid)),v['hi'])
    print('PASS fee policy projections recomputed with pandas on 42,000 assigned users')

    # One synthetic paid opening, never written to source files or study results.
    q = "SELECT margin, orders FROM economics WHERE city='Mumbai' AND band='Night'"
    before, n = db.execute(q).fetchone()
    db.execute("BEGIN")
    try:
        db.execute("INSERT INTO calendar VALUES ('Mumbai','EMPTY', DATE '2026-09-28',1,2300)")
        after, n2 = db.execute(q).fetchone()
        assert before-after == 2300 and n == n2
    finally:
        db.execute('ROLLBACK')
    assert db.execute(q).fetchone() == (before,n)
    print('PASS empty night in Q06 economics adds exactly INR 2300 of cost. Transaction rolled back.')


if __name__ == '__main__':
    run()
