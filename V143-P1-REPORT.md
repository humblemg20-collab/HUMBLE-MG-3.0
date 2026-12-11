# V143 P1 - Calendar evidence and reproducibility

V143 P0 real campaign: 7/7 technical, 5/7 functional (proposal/read stage); prayer validation still failed; no trace of the actual read_data query or returned rows. The model referred to a catalog. Inspection proves catalog is a source/path index, while calendar includes past hours and completed occurrences. Exact cause of the real failed retrieval remains unconfirmed.

Changes: explicit tool/source semantics, server date in tool guide, full-date calendar query guidance, hints for catalog/empty/partial calendar results, verified-slot conflict alternatives guidance without silently expanding action scope. No keyword router or change to permission/confirmation guards. Read diagnostics opt-in only via internal server argument; public hmAgentAsk RPC explicitly strips the fourth argument. Diagnostics cover bounded calendar data and exclude mail-derived turns.

Offline: exact two-item synthetic mission tested at 00:30, 09:45, 23:30 with actual calendar reader and confirmation contract, mocked provider/storage. Catalog/empty-query and diagnostic opt-in checks. 70 autonomy tests; 22/22 suites, 355 PASS lines; compiled shell unchanged. No live OpenAI or Gmail calls.

Next real campaign must verify stored fixture evidence, model read_data source/filters/results, actual commit of both fixture deliverables, and cost/duration against V143 P0. Conflict alternatives and reduction of redundant calls are guidance only; not yet demonstrated. Production stays V142.
