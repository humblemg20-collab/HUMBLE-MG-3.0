# V142 real acceptance harness (staging only)

Built from deployed baseline bafe98b / Apps Script @119. Case catalogue follows the mission acceptance table (13 cases); the 20 benchmark questions are inherited from LOT4. The intermediate turns of cases 7 and 9 are reconstructed and the contact in case 7 is synthetic. Cases 3 and 12 are blocked until a dedicated test mailbox is available.

The runner uses the actual hmAgentAsk_ and hmMemory_ server paths; records responses, proposals, state revisions, per-turn latency, provider token accounting and estimated USD. It does not confirm actions. Case 1 requires morning execution, case 4 requires three real clock windows and confirmation, case 6 requires confirmation of standing rules, cases 9-11 depend on unfinished lots, and case 13 has no measured pre-V142 baseline. No real acceptance passes are claimed.

Build: node scripts/build-recipe-v142.cjs --check; then pass the existing isolated staging directory, immutable production snapshot and a new output directory. Owner-only manifest with no Gmail or send-mail scope, known staging project guard, distinct synthetic sheet, disabled trust and Gmail, no production private sources. Provider key must be configured separately in staging; no production credential was copied. The stage budget ledger is separate from production and costs are estimates from usage, not invoices.

Offline checks passed: catalogue, 20 benchmark questions, project and owner gates, unknown sheet refusal, actual state validator, usage delta and redaction, UI syntax, no external/commit call. No live OpenAI calls yet. Production @119 unchanged.

## Priority 1 - Gmail suspended

Owner decision: cases 3 and 12 are suspended. Benchmark prompts 8 and 9 are replaced with calendar and general planning questions; this revised set is not directly comparable to the original 20. The other 11 case IDs remain in the catalogue. Cases 6, 9-11 and clock-specific repetitions still require further work.

The owner-only web runner initializes synthetic state, prepares a fresh calendar for each run, checks both configured models with real structured-response requests, then replays cases sequentially. A staging-only password field permits initial configuration of a dedicated API key without exposing or exporting it; existing keys are never replaced. Model check results, token deltas and timings are stored in the private trace sheet. A running or uncertain trace prevents an automatic duplicate.

Only case 4 can commit automatically: exact synthetic prayer mission, exact date, two specified fixture deliverables, no mixed/external plan; verifies the actual saved state. All other actions remain proposal-only. New runs reset the synthetic calendar but retain historical conversation traces. No production code, credentials or Gmail scopes changed.

Offline validation passed. Live model checks and real acceptance results remain pending until authorized Google web execution and provider configuration are verified. Costs are estimates from provider token usage, not invoices.
