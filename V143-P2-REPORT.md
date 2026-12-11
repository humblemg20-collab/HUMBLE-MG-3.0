# V143 P2 - Semantic calendar responses and timing

P1 real campaign confirmed both synthetic prayer deliverables (revision 4 to 5), but the next appointment question produced a calendar aggregate summary. Source inspection identified the exact summary in VisualIntelligence.js and early return in hmAgentAskCore_. Classifier output was not logged in P1, so the exact decision remains inferred.

P2 makes calendar aggregate display supplementary: the read path answers the actual question; a card is attached only for successful unrestricted calendar count/stats evidence for the matching dates and revision. Other report paths unchanged. Classifier and organization read guidance distinguish event lookup from aggregate. Calendar/orchestration conflict guidance applies to the non-autonomy path too; no change to mutation permissions or fixed-event protection. No keyword router added.

Internal recipe-only diagnostics record classification, route, preflight/context times and per-provider reservation, fetch, decode, settlement, tokens and request bytes, plus general read timings. Public RPC still strips diagnostics argument. No user text or credentials in timing records.

Offline: 21 response/visual tests and all 22 suites pass (357 PASS lines); compiled shell unchanged. Conflict alternatives remain to be demonstrated on real provider. No reduction in context size implemented before timing evidence. Gmail and production unchanged.
