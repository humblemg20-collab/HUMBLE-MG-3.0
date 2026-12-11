# V143 P0 - Reliability candidate

Baseline: production V142 Apps Script @119 / bafe98b. Real synthetic V142 run: 44 turns, 43 technically successful, 106 provider calls including two smoke calls, estimated USD 0.114254. Three proposals, zero confirmed calendar modifications.

P0.1: confirmed decoder replaced malformed clarification with an unrelated recipient prompt. Preserve the actual question, strip mutation metadata, and allow one independent classifier review only for empty non-mail clarification. Genuine ambiguity remains clarification.

P0.2: confirmed scope rejection terminated the repair loop immediately. Return original operations and the prior issue to the model within the existing maximum of two repairs, retaining the exact scope validator, confirmation and budget guards. Add explicit instruction to read existing mission identity/date and use whole-mission contract where requested. The initial malformed operations in the real run were not captured; exact root field remains unverified. Record last actual model and level in autonomy results.

P0.3: general read retries at most twice on invalid structured outputs. Existing dedicated workflows retain their original retry policy. Exact malformed output from V142 was not captured. No parsing guesses, invented data or permission expansion.

Validation: 105 focused simulated tests passed; all 22 offline suites passed (352 PASS lines; browser tests are isolated fixtures). All server JS syntax checks and compiled shell check passed. Five new test cases. No live Gmail or production writes. No change to Mail.js or dedicated Gmail settings.

Real model rerun still required; none of the P0 functional fixes is claimed validated on OpenAI yet. Costs may increase on recovery paths and must be measured against the baseline. Production remains V142.
