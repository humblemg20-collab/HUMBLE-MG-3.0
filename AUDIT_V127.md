# V127 — Audit hardening candidate

Base: V125, commit 0300e05 (PRs #1 through #4). This branch is a review candidate, not an Apps Script deployment.

## Scope
- Gmail: separate opt-in, exact original From, strict single-recipient MIME, server-canonical preview, five-minute single-use proposal, durable in-flight send/draft guard, exact draft send, verified reference markers, bounded reads with explicit partial coverage.
- Calendar: authoritative server agenda; server-issued preview and one-use revision-bound execution of reorganize_day; same occurrence and item IDs; sensitive operations remain allowed with warning; original objective attribution retained across date changes.
- Briefing: atomic claim, separate worker and reminder triggers, generic push, metadata-only Gmail access if consented, deadline checks between calls.
- AI-first: no automatic local conversational proposal on provider failure; manual forms remain.

## Offline tests
Run `node tests/v127-hardening.test.cjs`. Fixtures are fictitious; no Gmail/OpenAI or Apps Script requests. Tests are not a substitute for an Apps Script staging run.

## Before deployment
1. Review the stacked branches and compare the candidate to the real Apps Script HEAD. Never replace private legacy/planning data with the public stubs.
2. Run the functional recipe in a private staging project, including actual Gmail MIME threading and draft behavior, login/owner checks, exact Google Sheet persistence and UI synchronization.
3. Reconcile objective and OKR reports beyond the updated vision KR calculation. Review existing legacy actions that still use client-side confirmation (not covered by the new calendar RPC).
4. Confirm scope approval in editor using hmMailAuthorizeFromEditor_, then opt in to Gmail from Notifications.
5. Reinstall notifications triggers once through the existing control: reminders every minute and an independent briefing worker every five minutes.
6. Verify real runtime and trigger quotas. The worker isolates reminder scheduling; it cannot force an in-flight Apps Script HTTP call to finish.

## Operational limitations
- Gmail list is deliberately bounded, not full-mailbox pagination. The model receives coverage flags.
- An uncertain Gmail send/draft remains blocked for that original message and operation until manually reconciled. A dedicated reconciliation UI and ledger retention policy remain to be designed.
- Rare or ambiguous mailbox formats and overlong subjects are rejected; use Gmail directly.
- Separate Gmail consent does not erase previously archived conversations.
- No repository history rewrite or visibility change is part of this branch. Review two historical email literals identified in SetupRecette.js.
