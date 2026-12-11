# Recette des correctifs HUMBLE AI

Base: deployed-actuel, V136 / Apps Script version 113, 08d9b2a4ead1a3b6a81a21600883a618d3168324.
Development branch only. No Apps Script push or deployment.

## 01 - Persistent conversational working memory
Cause: browser history limited to 600 characters per message, intent history truncated, only a few old archive extracts, and cancellations not archived consistently.

Changes: recover the latest twelve complete archived messages within a 60,000-byte budget; prefer the saved server thread over client history; structured incremental working memory cached by archive revision; preserve literal draft/plan references, source-linked entities and reported card lifecycle events. Use the model for routing and summarization. Old card states and Gmail references are not authorizations, and every real action still requires its existing confirmation path. No new routing regex. Protected meeting and attachment flows remain outside the scope of this fix. Mail-derived archive detection relies on existing Gmail citation markers; not a comprehensive provenance system.

Validation on the complete public-safe baseline: 92 offline tests across seven suites (13 new memory unit tests, 10 conversation integration tests including one additional full archive test, 69 other regression tests). All passed. JavaScript and inline scripts compiled. Tests mock Apps Script, provider and Gmail; no real user data, email or calendar mutation. The V136 test fixture was adapted to load the actual new memory module and assert the new history budget, retaining the nine previous test cases. Previous V132 fixture updates and V133–V136 tests restored from the private local release test suites, without private installation sources.

Remaining before production: isolated runtime recipe with real Luna behavior, persistence/reload, prospect follow-up and plan transformation; measure latency and API usage of the additional structured memory call; reconcile the two installation-specific files with the exact private snapshot. Fixes 02–13 not yet implemented. No deployment without explicit approval.

## 02 - Ambiguous instructions and explicit conversation constraints

Cause: the intent classifier had only question/action modes, and archived assistant assumptions could be reused as prohibitions without an explicit user rule.

Changes: a typed clarify route returns one short discriminating question before any action preview or new data consultation. Malformed clarification outputs are normalized to a safe, read-only clarification. The classifier identifies explicit retain/revoke operations using literal quotes from the latest user message, and the server validates the operation, scope, source and active identifier. The conversation archive stores bounded rule events on user messages only; replay derives active and revoked rules, independently of generated summaries. A later explicit correction identified by the classifier removes the active rule before subsequent advice or preview. A server-confirmed "Contraintes de ce fil" panel displays the active rules after save and reload. Rules are local to the thread, never permissions, proof of execution or an exemption from confirmation. No routing keywords or regex added.

Validation: 16 new simulated tests for ambiguous recipient wording, fail-closed routing, literal rule evidence, invalid/atomic edits, correction and reload, action preview without send, consent revocation, mail isolation, compatible archival and UI receipt. All 92 previous tests still pass (108 total). Test fixtures and prompt examples use fictional recipients.

Limits/decisions: maximum 8 active conversation rules and 4 edits per turn; classifier maximum output raised from 400 to 1100 tokens for the additional structured fields (actual consumption not measured). Semantic identification of an explicit confirmation or contradiction is still delegated to Luna; simulated tests validate routing and server controls, not its real-language accuracy. A retained rule is not an authoritative business fact or action authorization. The separate recipient-from-email-body send capability belongs to fix 03. Real Luna and browser functional acceptance remain pending. No Apps Script push or deployment.
