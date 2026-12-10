# V132 — Consolidation V131 + audit V127

Branch: audit/v132-consolidated. Integrates the six new PRs (#5–#10) without merging into main or deploying production.

## Implemented
- Keeps V127 Gmail owner/consent, single-recipient original From, canonical preview, one-use action and replay protections.
- New meeting preparation and debrief worker, separately scheduled from reminders and briefing. Atomic meeting reservation, up to 4 completed preparations/day, one model-backed preparation per invocation. Gmail meeting lookup uses a server-bound literal appointment phrase, max 90 days, metadata only, and separate Gmail consent. Choose the active Closing Skill explicitly by ID in Notifications.
- Call transcription stops on close, pagehide and visibility change; no sending/dictation while listening; bounded restart and error handling. Browser recognition service behavior still needs browser verification.
- V129 memory receipt uses the confirmed count; navigation waits for save chain. Real browser concurrency needs verification.
- Living profile: distinct opt-in, automatic study disabled by default, atomic reservation, serialized edits, active lessons never silently evicted, proposed lessons cite server-derived source references (at least three observations; partial results not generalized). Revocation prevents future model use; prior conversations/lessons remain unless removed. Exact normalized rejected text protected, not semantic paraphrases. Provenance is not a guarantee of correct interpretation.
- Vision → System: up to 20 actions in the existing contract. All-creation batches (new and recurring missions) use server-owned preview, canonical state computation, one-use revision-bound confirmation and single write. Checks all recurrence dates, existing and new overlaps, elapsed times, J+20 horizon, and max 4h of newly scheduled work/day. Server agenda returns explicit completeness and up to 21 days for orchestration. Default model planning horizon remains two weeks. Mixed legacy batches still use their previous browser-based simulation and state write contract; dependency semantics are not machine-verifiable yet. Do not describe this as universal server confirmation.
- Automatic meeting preparations default to disabled (0 minutes); user can select 60 minutes or another allowed value. Study requires explicit profile consent and weekly toggle.
- Reminders every minute; briefing, meetings and profile each every 5 minutes. Reinstall triggers once after deployment; monitor quota/overlap.

## Offline recipe
```
node tests/v127-hardening.test.cjs
node tests/v132-consolidation.test.cjs
```
23 + 16 = 39 passing offline tests. No real Gmail or OpenAI calls. Actual Apps Script persistence, OAuth, browser lifecycle, UI sync, runtime quotas, model routing and evidence quality require private staging. No public private planning/closing sources. Compare against production before deploying.
