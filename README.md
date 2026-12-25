# Night Owl · Zippto

**Should Zippto keep midnight operations and waive the delivery fee?** Across 56 nights, contribution after store costs was −₹6,31,513.43. The randomized fee waiver increased night orders per assigned user by 14.85% while cutting variable contribution by ₹12.48 per user. The experiment identifies the fee effect. It cannot establish the impact of closing stores.

[Read the six-page report](outputs/Night_Owl_Report.pdf) · [12 questions and SQL](outputs/answers.json) · [AI assistance and verification](AI_USAGE.md)

## A three-minute review

1. **Decision brief → Costs.** Trace ₹113.71 of revenue to a ₹21.52 loss per order. Open Q06 for the query.
2. **Paid pilot → Mumbai.** The same-volume calculation shows +₹38,228. Applying the paid group's behaviour gives −₹6,086. Open the two four-week periods to assess stability. Bengaluru is the more promising pilot.
3. **Store hours.** Compare 30% and 60% cost savings. Closing nights in Gurugram and Hyderabad only helps under the stated assumptions if more than 48.63% of store costs disappear.
4. **Store calendar.** Inspect 28 October at SHYD02. It is the only positive opening in those two cities. Use the week button to check that store’s seven-day performance.
5. **Ask Owl.** Try “Compare Mumbai and Bengaluru margin per order” or “Q12”. In Evidence & SQL, open the query or download all twelve results together.

## Open the project

Use Python 3.12. Open a terminal in the directory containing this README and run the following Windows commands one at a time.

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m streamlit run app.py
~~~

On macOS or Linux, use python3.12 -m venv .venv and .venv/bin/python. The database, fonts, and dashboard need no external API keys. In both modes, the sidebar opens the source, parameters and SQL behind the Overview.

## Where the numbers come from

* **Order-level SQL.** If data/raw/orders.csv exists in the project folder or one directory above, the service checks all nine local file hashes. A mismatch stops loading. sql/prepare.sql builds the cleaned DuckDB ledger in memory. For each selection, sql/selection.sql recalculates metrics at the requested grain, including the weekly series and city or store peers. The active data is a fixed historical snapshot.
* **Aggregate SQL.** When local raw files are absent, DuckDB executes sql/summary.sql against outputs/metrics.csv. Its distinct buyer counts and repeat counts were computed separately at each supported combination. Week totals must never be added to estimate unique customers. This mode supports hosting without publishing raw records.
* **Fixed outputs.** Experiment statistics, the answer register, paid projections, store calendar, forecast, hourly analysis and scenario baselines are build outputs. The PDF is a separately reviewed snapshot. Launch app.py for the interactive dashboard.
* **UI and service.** app.py connects a two-way Streamlit component to backend.py. ui/core.js holds navigation, responses and state. ui/app.js handles events. ui/views.js includes the metric definitions, guided questions and scenario calculations. ui/charts.js builds the SVG plots. Only aggregate values and approved SQL text reach the browser. The server accepts typed filter parameters, never a SQL string from the user.

## Reproduce and check

Run from the folder containing build.py with Python 3.12. Stop the app before rebuilding and restart afterwards so that the cached database is refreshed.

~~~powershell
python -X utf8 -u build.py
python test_backend.py
python test_policy.py
~~~

Use the environment's python.exe explicitly if it is not activated. source_data.py retrieves only the v1.1 archive and question file specified by the brief. It verifies both SHA-256 hashes, ZIP integrity and exact agreement between the two question files. Cached copies in data/official.zip and data/questions.txt work offline. Never publish data/. Read outputs/source.json for the URLs and hashes.

1. sql/prepare.sql converts time to IST, standardizes cities, removes duplicated events, links refunds, builds the night calendar and calculates contribution. check.py prints query intermediate results. sql/answers.sql contains the answer register.
2. build.py validates keys, costs, source format, refunds, calendar and joins, then checks Q01–12 via a separate pandas implementation in verify.py. Avoid optimized Python mode, which disables assertions.
3. analysis.py compares randomized groups at the customer level, checks observable balance, tests a change in weekly effects and backtests a 28-day demand projection.
4. test_backend.py checks 405 city, period, experiment group and week combinations including peer rows. With the raw source present it also compares order-level SQL with published summary results. Changing definitions or input requires rechecking the narrative, report and baseline figures.
5. test_policy.py checks all 896 openings against receipts, recreates the paid scenario from customer totals and exercises the zero-order cost rule in the economics view. It rolls back the synthetic opening. Raw checks require a local verified source.

## Decision methods

- **Observed results** follow the supplied prices and the 56-night calendar. sql/openings.sql reconstructs each receipt. Individual days are descriptive and some have few orders.
- **₹25 with unchanged orders** adds ₹25 for each waived fee. This describes arithmetic at fixed demand and basket mix.
- **₹25 from controls** in policy.py uses all assigned controls in each city, including users with zero orders. The estimate equals average variable contribution in that arm multiplied by total assigned customers in the city, less scheduled store costs. The city estimates add up to the network projection. Intervals use a customer-level standard error scaled by the assigned population. Network variances add across distinct cities. The four-week periods each use the same customers and half the scheduled cost. Their intervals are correlated.
- **Limits** include stable capacity, service and customer behaviour, no interference and unadjusted exploratory city comparisons. The experiment tested a fee, so closing stores, future demand and long-term habits require separate evidence. Refund sensitivity subtracts refunded GMV in full as a stress test outside Q06.
- **All-hours contribution** adds day and night within each randomized user before calculating group differences. This retains covariance. Frequency lift uses a log ratio interval. The weekly effect change compares weeks 7–8 against weeks 1–2 within each user. The two forecast tests overlap, so their error estimates are descriptive.

## Explore

- **Overview** filters delivered orders by city, store, band, week and assignment. Select a metric to graph all eight weeks, or a week in the chart to filter. The CSV export contains the selection and eight reference weeks.
- **Unit economics** shows both city and store results. The gap between 04:00 and 06:00 corresponds to zero deliveries in the file.
- **Fee experiment** includes assigned nonbuyers. Confidence intervals use customer-level errors. Cohort comparisons are observational.
- **Scenario lab** replaces actual delivery fees with a user-specified fee. It keeps the basket and variable cost mix fixed. Demand and cost changes are assumptions. Each scenario also compares the four cities. The dot represents the selected volume.
- **Demand forecast** shows two overlapping backtests and the last-week baseline.
- **Ask Owl** routes a bounded set of English and Hinglish terms to read-only queries or Q1–Q12. It handles one metric for a city, a store or two named cities at a time. Check the returned scope. Multi-week ranges and some filtered study questions are unsupported. It has no external LLM dependency.
- **Evidence & SQL** includes the data quality ledger, queries, checks, source details and an example of an AI error. **CFO memo** explains the recommendation. outputs/Night_Owl_Report.pdf has the one-page memo followed by methods, the fee study, answers, SQL and policy tests.

## Interpretation

Night is 00:00 inclusive to 04:00 exclusive IST. Launch was 28 September 2026 at 00:00 IST. Refunds ending in -R reduce net GMV and count toward the refund rate. Contribution follows the cost sheet, using 0.22 × (GMV − discount) + delivery fee − rider − packaging − night store cost. Every enabled store pays ₹2,300 for each of 56 nights. None of 896 openings were idle in this release. The ledger allocates a busy night's fixed cost over all its orders before filtering. The build stops if idle nights appear, so group comparisons would require a policy for assigning their shared cost.

## Hosting

For Streamlit Community Cloud, the repository root should contain app.py, backend.py, requirements.txt, ui/, sql/, outputs/ and the build sources. Choose app.py and Python 3.12. Keep the app public and check dashboard filters and both downloads in a logged-out browser. Keep data/, .venv/, caches and personal files out of Git. See AI_USAGE.md for help received and verification limits.

DM Sans is bundled under the SIL Open Font License. Lucide icon notices are in ui/Lucide-LICENSE.txt. The owl and courier illustration are local SVG artwork.
