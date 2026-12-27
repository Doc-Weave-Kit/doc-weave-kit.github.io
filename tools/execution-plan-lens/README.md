# ExecutionPlanLens

[Open the tool](https://doc-weave-kit.github.io/tools/execution-plan-lens/) · [Doc Weave Kit](https://doc-weave-kit.github.io/)

A browser-local execution-plan viewer and diagnostic aid. V1 supports SQL Server ShowPlan XML only. No SQL is executed, no database credentials are requested, and imported plans are neither uploaded nor persisted.

## Use

1. In SSMS save an estimated or actual execution plan as a .sqlplan file, or copy the full ShowPlan XML. Estimated plans can also be obtained with SET SHOWPLAN_XML; actual runtime details may be available from SET STATISTICS XML. Use these commands only in the appropriate SQL Server session and follow normal execution precautions.
2. Open or drop a file into the single execution-plan input, or paste XML and click Analyze. Enable **Compare with another plan** to show the optional Plan B input and compare two plans. Turning comparison off hides B and its results without discarding the imported plan; Clear removes both plans and returns to single-plan mode. Load example follows the selected mode. Select a statement when the document contains multiple query plans.
3. Pan and zoom the operator tree, search operator/table/index/expression text, select operators and locate warnings. Switch node metrics between rows, local estimated cost, CPU, max thread elapsed and logical reads.
4. Compare statement metrics, operator frequencies and unambiguous operator signatures. Export a full diagram as SVG or bounded-size PNG, or a text report. The included examples are synthetic, not benchmark results.

## Architecture

- engine.js: database-neutral adapter registry, normalized statement/operator model, tree layout, diagnostics and plan comparison.
- sqlserver.js: the only registered V1 adapter; validates ShowPlan namespace, parses XML with native DOMParser, extracts scoped operator attributes, runtime counters, predicates, warnings, object references and statement metrics.
- app.js: browser workspace and interaction; shared site CSS/JS manage theme and language.
- example.js: synthetic demonstration fixtures.
- tests.html / tests.js: standalone browser-native smoke/regression suite (open via a static HTTP server).

Future PostgreSQL/MySQL adapters can register their own detect/parse functions. Preserve engine-level common units (rows, milliseconds, KB, pages), null for absent metrics, stable per-plan node keys, ordered children, diagnostic codes and dialect-specific raw properties. Extend the normalized model and view capability descriptors when a new database requires different metrics or graph shapes; do not equate incompatible metrics merely because their names match. The current UI exposes SQL Server-specific details and is not a finished multi-dialect UI.

## Interpretation and limitations

- Estimated cost is an optimizer estimate, not measured execution time. Node local cost is the reported estimated CPU plus I/O cost, not a share of wall time.
- Runtime rows/CPU/read counters are sums of available per-thread values only when all captured counters contain the metric; operator elapsed is the maximum captured thread elapsed. Do not sum operator times to obtain total query time. Statement metrics are read from statement/query-plan metadata.
- The cardinality diagnostic compares estimated rows per execution with actual rows divided by reported executions only for a single runtime counter with a positive execution count. Parallel aggregation or missing counters produce no ratio. The 10× threshold is a heuristic, not proof of a performance problem.
- Missing-index, spill and conversion warnings are evidence to investigate, not automatic index or SQL recommendations. No optimization SQL is emitted.
- Plan comparison uses statement selection and unique operator signatures, not local NodeId values; ambiguous matches are excluded. It is not a full semantic tree-edit comparison. Verify query, parameter, data, hardware and capture-mode comparability.
- XML input is limited to 25 MB and 2,500 operators across the document, with operator nesting capped at 200. DTD/entity declarations are rejected. Detail tables are bounded; original XML stays in the editor. PNG output is size-limited. Only ShowPlan XML containing relational query plans is accepted; no guarantee of complete coverage of every version-specific ShowPlan extension. XML parsing currently runs synchronously.
- Synthetic fixtures and mocked DOM checks are not real database performance tests. Test against representative actual plans and browser/device combinations before relying on diagnostics.

## References

- [Logical and Physical Showplan Operator Reference](https://learn.microsoft.com/en-us/sql/relational-databases/showplan-logical-and-physical-operators-reference)
- [SET SHOWPLAN_XML](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-showplan-xml-transact-sql)
- [SET STATISTICS XML](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-statistics-xml-transact-sql)
- [Save an execution plan in XML format](https://learn.microsoft.com/en-us/sql/relational-databases/performance/save-an-execution-plan-in-xml-format)
