"""Exercise both modes using known study totals and all filter combinations."""
import itertools
import json
import math
from backend import DEFAULT, Engine, OUT, local_source


def run():
    study = json.loads((OUT / 'study.json').read_text(encoding='utf8'))
    source = local_source()
    db = Engine(None)
    raw = Engine(source) if source else None
    cases = 0
    # One query for each city, band, arm and week returns its entire store peer set.
    for city, band, arm, week in itertools.product(
            ['*', *sorted(db.cities)], ('*', 'Night', 'Day'), ('*', 'control', 'free_delivery'), range(9)):
        p = dict(city=city, store='*', week=week, arm=arm, band=band)
        a = db.select(p)['values']
        if raw:
            b = raw.select(p)['values']
            assert b.keys() == a.keys(), p
        for k, row in a.items():
            other = study['metrics'][k+'|'+arm+'|'+band]
            assert len(row)==len(other)==12
            assert all(math.isclose(x,y,abs_tol=1e-6,rel_tol=0) for x,y in zip(row,other)), (k,p)
            if raw:
                assert all(math.isclose(x,y,abs_tol=1e-6,rel_tol=0) for x,y in zip(row,b[k])), (k,p)
        cases += 1
    for engine in [db] + ([raw] if raw else []):
        m = engine.select(DEFAULT)['values']['*|*|0']
        assert m[0]==29343 and round(m[4]-m[5],2)==-631513.43
        chosen = engine.select(dict(DEFAULT,city='Bengaluru',store='SBEN01',week=2))['values']
        assert len(chosen)==12
        assert 'Bengaluru|SBEN01|8' in chosen
        assert 'Bengaluru|SBEN02|2' in chosen
        for patch in [dict(week=9), dict(arm='x'), dict(city='Mumbai',store='SBEN01'), dict(band='Other')]:
            try:
                engine.select(dict(DEFAULT,**patch))
            except ValueError:
                continue
            raise AssertionError('Invalid input accepted')
    print('PASS',cases,'selections checked against the saved build.', 'Order-level SQL checked.' if raw else 'Run build.py for raw checks.')


if __name__=='__main__':
    run()
