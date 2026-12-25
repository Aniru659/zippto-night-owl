# AI assistance and checks

AI assistance covered schema inspection, draft SQL and Python, the dashboard, the statistics and the working report. Review the code and results personally before use. The final business judgement belongs to the participant.

## A real failure during development

An exploratory pandas pass used full-row drop_duplicates and then indexed by order_id to match refunds. It removed just 1,133 duplicates and the non-unique index raised InvalidIndexError. For instance, O0000129 appears as Mumbai at 01:39:24Z and as mumbai at 07:09:24 IST. They represent one event. Deduplicating after canonical city and time conversion removes 3,702 excess rows. This accounts for an additional 2,569 rows. The build stops if distinct normalized payloads still share an ID.

## Checks to reproduce

* O0165897 crosses midnight into 28 September local time. Convert before launch filtering.
* O0306630 has GMV ₹397.47 and a separate ₹369.65 refund. Net GMV is ₹27.82. Assign the refund to the original sale.
* The SQL and independent pandas paths agree to 0.000001. Both still rely on the chosen definitions. The organizer’s private answer key was unavailable.
* For the experiment, excluding users with no sales changes the estimand. Keep all 42,000 assignments. Interpret the fee effect separately from the decision to open stores.
* The dashboard lookup uses a deterministic register of verified answers. It may suggest a broad match to a narrow question. Read the matched question before interpreting a result.

## Dashboard revision

AI assisted with the visual design, original courier artwork, Streamlit component, DuckDB service, scenario calculator and tests. A browser test caught a plotting error. There were no orders placed during hours 04 and 05. Dividing by zero had broken the hourly line. The chart now leaves a gap, with the missing observation explained. Recheck the graph under Unit economics.

Ask Owl is a local guided query interface. Its rules can misunderstand an ambiguous phrase. It displays the location, hour band, week and group it used. It does not send queries to an external language model. Free-form model output never supplies the reported numbers.


## Decision review

AI also helped create the store calendar, customer-level scenarios and practice material. A flat-demand scenario suggested a ₹38,228 surplus for Mumbai. Applying observed control contribution per assigned user changed the projection to −₹6,086, with a range crossing zero. The revised decision is a controlled test, with both assumptions visible. The second calculation still relies on stable customer behaviour at rollout.

The pandas check in test_policy.py rebuilds the projection from cleaned order rows and all assigned users. A separate transaction adds a synthetic zero-order opening to the calendar, checks the ₹2,300 reduction in total margin and rolls back. This artificial row never enters the report totals.

## Release checks

In the original guided chat, asking for Indore returned a network total, even though Indore is absent from the source. A request for weeks 3 to 5 could be interpreted as week 3. The revised interface declines these cases and asks for a supported scope. It uses fixed rules, so always check the displayed scope before relying on a result.
