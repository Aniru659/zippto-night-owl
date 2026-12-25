import duckdb,re
from pathlib import Path
def load():
    con=duckdb.connect()
    con.execute(Path('sql/prepare.sql').read_text())
    return con
def answers(con):
    return [(sql.strip(),con.sql(sql).df()) for sql in re.split(r'-- Q\d+\n', Path('sql/answers.sql').read_text())[1:]]
if __name__=='__main__':
    c=load()
    for q in ["select count(*),count(distinct order_id) from events","select count(*),countif(n=0),min(n),max(n),sum(n),sum(rent) from nights","from economics","select arm,count(*),sum(orders),sum(cm),avg(orders),avg(cm),avg((orders>0)::int) from assigned group by arm","select city,band,count(*),avg(variable_cm) from post group by all", "select arm,delivery_fee,count(*) from post where band='Night' group by all","select wk,arm,count(*) from post where band='Night' group by all order by 1,2"]:
        print(c.sql(q).df().to_string(index=False))
    for s,d in answers(c):print(d.to_string(index=False))
