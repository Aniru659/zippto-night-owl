"""Read-only analytical service. Each request gets its own DuckDB cursor."""
import base64
import json
import time
from pathlib import Path
import duckdb
from source_data import digest, ZIP_SHA

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "outputs"
DEFAULT = dict(city="*", store="*", week=0, arm="*", band="Night")


def snapshot():
    """Small, shared study results. No individual customer records go to the client."""
    study = json.loads((OUT / "study.json").read_text(encoding="utf8"))
    study.pop("metrics")
    study["report"] = base64.b64encode((OUT / "Night_Owl_Report.pdf").read_bytes()).decode()
    study["source"] = json.loads((OUT / "source.json").read_text(encoding="utf8"))
    return study


def local_source():
    # A V3 subfolder can reuse the original participant's verified download.
    for path in (ROOT / "data/raw", ROOT.parent / "data/raw"):
        if (path / "orders.csv").is_file():
            return path
    return None


class Engine:
    def __init__(self, raw):
        self.db = duckdb.connect(config={"threads": 3})
        self.study = snapshot()
        self.stores = {r["store_id"]: r for r in self.study["stores"]}
        self.cities = {r["city"] for r in self.stores.values()}
        if raw is not None:
            manifest = self.study["source"]
            if manifest["sha256"] != ZIP_SHA:
                raise ValueError("Unexpected source. Check the v1.1 file manifest.")
            for f, expected in manifest["files"].items():
                if digest((raw / f).read_bytes()) != expected:
                    raise ValueError(f"{f} differs from the checked v1.1 release. Rebuild with build.py.")
            sql = (ROOT / "sql/prepare.sql").read_text(encoding="utf8")
            self.db.execute(sql.replace("data/raw/", raw.as_posix().replace("'", "''") + "/"))
            if self.db.execute("SELECT count(*) FROM ledger").fetchone()[0] != self.study["audit"]["post_count"]:
                raise ValueError("Ledger and study differ. Rebuild the study.")
            self.mode = "orders"
            self.query = (ROOT / "sql/selection.sql").read_text(encoding="utf8")
        else:
            self.mode = "summary"
            self.query = (ROOT / "sql/summary.sql").read_text(encoding="utf8")
        # The scenario lab uses all 56 nights as a fixed baseline in either mode.
        self.db.execute("CREATE TABLE cube_data AS FROM read_csv_auto(?)", [str(OUT / "metrics.csv")])
        rows = self.db.execute("""
            SELECT city_key, shop, orders, gmv, refunds, revenue, variable,
                   fixed, ontime, buyers, repeats, discounts, fees, riders
            FROM cube_data WHERE week_key=0 AND variant='*' AND period='Night'
            ORDER BY 1,2""").fetchall()
        self.study["baseline"] = {city+"|"+store: list(m) for city, store, *m in rows}
        self.study["mode"] = self.mode
        self.study["query"] = self.query

    def select(self, params):
        if not isinstance(params, dict) or params.keys() != DEFAULT.keys():
            raise ValueError("Invalid filter keys")
        city, shop = params["city"], params["store"]
        if not all(isinstance(params[x], str) for x in ("city", "store", "band", "arm")):
            raise ValueError("Invalid filter")
        if city != "*" and city not in self.cities:
            raise ValueError("Unknown city")
        if shop != "*" and self.stores.get(shop, {}).get("city") != city:
            raise ValueError("Invalid store or city")
        if params["band"] not in ("*", "Day", "Night") or params["arm"] not in ("*", "free_delivery", "control"):
            raise ValueError("Unknown group")
        if type(params["week"]) is not int or not 0 <= params["week"] <= 8:
            raise ValueError("Unknown week")
        t = time.perf_counter()
        with self.db.cursor() as cur:
            rows = cur.execute(self.query, params).fetchall()
        # Convert decimals only at the display boundary.
        values = {f"{c}|{s}|{w}": [float(x) for x in v] for c,s,w,*v in rows}
        return dict(filters=params, values=values, ms=round((time.perf_counter()-t)*1000,1))
