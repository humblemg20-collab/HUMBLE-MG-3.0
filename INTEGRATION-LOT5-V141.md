# Integration LOT5 + V141 - candidate V142

Base production: 5411a0b (V141 Apps Script @118). Lot5 head: 924d7ff. One merge conflict in Code.js: preserve V141 boot/login timings and compiled rendering, integrate the LOT5 RPC allowlist including scoped wrappers. Login.html unchanged. IndexCompiled.html regenerated from merged sources; generator added and check passes.

Offline verification: 22/22 suites passed (19 Node, 3 Chrome isolated fixtures); 347 PASS output lines in Node including grouped boot scenarios; Chrome 19/19; all server JS syntax checks passed; compiled shell check passed. No real OpenAI/Gmail calls or user-data modifications.

LOT5 scope per LOT5-RECIPE.md: 119/126 original contracts (91 internal, 21 external server, 7 terminal browser). Seven exceptions remain. Not a real-world acceptance certificate.

Production still V141; this is a candidate only. Before deployment, reinsert the exact private PlanningDec07.js and SetupRecette.js and local configuration from immutable @118. Real acceptance must use isolated data and explicit confirmations, no live email sending or destructive changes by default. Record actual response time, model, input/cache/output tokens and cost. No deployment without separate approval.
