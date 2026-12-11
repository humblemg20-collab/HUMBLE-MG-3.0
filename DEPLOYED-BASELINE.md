# Deployed baseline - V141 / Apps Script version 118

Verified on 2026-12-11. The active web app is version 118 (V141 - Startup instrumentation). All 66 Apps Script sources match the private release after line-ending normalization.

The public branch matches 64 sources after line-ending normalization. PlanningDec07.js and SetupRecette.js retain audited public substitutes because production originals contain private installation data. Local clasp configuration is excluded. Do not deploy the public tree without reconciling these private sources and configuration.

V141 adds startup timing only (Code.js and Login.html). Five offline scenarios passed. A single user-reported opening took 7 seconds versus an earlier 11 seconds; the cause of the variation is not established. Server logs require GCP project configuration.
