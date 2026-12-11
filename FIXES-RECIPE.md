# Recette des correctifs HUMBLE AI

Base: deployed-actuel, V136 / Apps Script version 113, 08d9b2a4ead1a3b6a81a21600883a618d3168324.
Development branch only. No Apps Script push or deployment.

## 01 - Persistent conversational working memory
Cause: browser history limited to 600 characters per message, intent history truncated, only a few old archive extracts, and cancellations not archived consistently.

Changes: recover the latest twelve complete archived messages within a 60,000-byte budget; prefer the saved server thread over client history; structured incremental working memory cached by archive revision; preserve literal draft/plan references, source-linked entities and reported card lifecycle events. Use the model for routing and summarization. Old card states and Gmail references are not authorizations, and every real action still requires its existing confirmation path. No new routing regex. Protected meeting and attachment flows remain outside the scope of this fix. Mail-derived archive detection relies on existing Gmail citation markers; not a comprehensive provenance system.

Validation on the complete public-safe baseline: 92 offline tests across seven suites (13 new memory unit tests, 10 conversation integration tests including one additional full archive test, 69 other regression tests). All passed. JavaScript and inline scripts compiled. Tests mock Apps Script, provider and Gmail; no real user data, email or calendar mutation. The V136 test fixture was adapted to load the actual new memory module and assert the new history budget, retaining the nine previous test cases. Previous V132 fixture updates and V133–V136 tests restored from the private local release test suites, without private installation sources.

Remaining before production: isolated runtime recipe with real Luna behavior, persistence/reload, prospect follow-up and plan transformation; measure latency and API usage of the additional structured memory call; reconcile the two installation-specific files with the exact private snapshot. Fixes 02–13 not yet implemented. No deployment without explicit approval.
