# Lot 1 — Fiabilite de base

Base: V138 @115, deployed-actuel a653b4d. No production deployment. Existing private installation substitutes preserved.

## 1.1 / 1.2 — Conversation and ambiguity
Already deployed in V138. Restored the release regression suites, including rolling memory and standing rules. Live model acceptance pending.

## 1.3 — Source-verified Gmail contacts
Cause: legacy replies force the notification sender rather than the contact in its body. Ported Fix 03, manually reconciled classifier and action registry with V138 standing rules, recent references and server mission confirmation. Integrated owner signature behavior from Fix 08 without rewriting reused drafts. Tests: 22 mail cases, 20 identity/signature cases and 136 V138 cases, all 178 passed. Updated the identity test fixture to exercise the actual standing-rule payload rather than the old standalone identity injection. Mocked Gmail/model; bounded source text and verified IDs only, no real send. Live acceptance pending. Default Gmail draft is an action type, not a separate dropdown.
