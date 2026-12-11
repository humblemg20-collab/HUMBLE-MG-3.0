# Lot 1 — Fiabilite de base

Base: V138 @115, deployed-actuel a653b4d. No production deployment. Existing private installation substitutes preserved.

## 1.1 / 1.2 — Conversation and ambiguity
Already deployed in V138. Restored the release regression suites, including rolling memory and standing rules. Live model acceptance pending.

## 1.3 — Source-verified Gmail contacts
Cause: legacy replies force the notification sender rather than the contact in its body. Ported Fix 03, manually reconciled classifier and action registry with V138 standing rules, recent references and server mission confirmation. Integrated owner signature behavior from Fix 08 without rewriting reused drafts. Tests: 22 mail cases, 20 identity/signature cases and 136 V138 cases, all 178 passed. Updated the identity test fixture to exercise the actual standing-rule payload rather than the old standalone identity injection. Mocked Gmail/model; bounded source text and verified IDs only, no real send. Live acceptance pending. Default Gmail draft is an action type, not a separate dropdown.

## 1.4 — Response, visualization, action
Cause: classifier could select a factual report for a request to reorganize, and client rendered visual instead of text. Ported Fix 04 on the V138-based branch; preserve standing-rule offers, mission server previews, archive and card replacement. Added structured actionRequested signal to interactive read-only profiles, one independent reclassification of the same original user request; only an explicitly classified action may generate a confirmed proposal, never a write. Uncertain second classification asks one question. Automated read-only paths do not acquire an execution capability. 19 focused tests including 3 new recovery tests; 197 total pass. Live Luna and UI acceptance pending. Added no regex routing.

## 1.5 — Heure Europe/Rome et validation Daily Pilot
- Horloge civile dynamique côté navigateur, horodatage cohérent côté serveur et nouvelle demande si passage de minuit pendant la préparation. Les mois de facturation UTC et les calculs de dates civiles à partir d'une date explicite sont conservés.
- Validation Daily Pilot : une carte, une occurrence exacte, un livrable implicite et son journal, une écriture confirmée; conservation des preuves et refus d'une occurrence future, ambiguë ou obsolète. Pas de modification de données avant confirmation.
- Tests hors ligne : 23 tests de validation dont six nouveaux, 203 PASS cumulés. Essai du vrai navigateur et de Luna encore requis; les dates de sélection manuelle d'une page peuvent rester inchangées jusqu'à une nouvelle sélection.

## 1.6 — Récupération bornée des erreurs et préparation des rendez-vous
- Reclassification sémantique Gmail existante conservée. JSON invalide, réponse incomplète ou requête invalide : une nouvelle tentative au maximum, même schéma strict, plafond de sortie de 6500 jetons au lieu de 4000; jamais de relance automatique d'une écriture.
- Refus de source Gmail/rendez-vous : une correction dans le périmètre autorisé, partagée avec le budget de récupération JSON. Préparation: calendrier, historique des réunions, mémoire, métadonnées Gmail liées au rendez-vous et extraits du seul Skill sélectionné. Les refus des autres lectures restent bloquants. Les codes de diagnostic ne sont plus affichés dans les erreurs conversationnelles traitées; journaux techniques sans contenu des échanges.
- 18 tests ciblés, 221 PASS cumulés (fournisseur IA, Gmail, stockage simulés). Aucun coût réel mesuré, aucune donnée réelle modifiée, aucun déploiement. Recette réelle avec Luna et confirmation du propriétaire encore nécessaires.
