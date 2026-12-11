# LOT 4 — Intelligence adaptative et maîtrise des coûts

Base : branche lot2-autocorrection, c73b493. Production V138 (@115) non modifiée. Les recettes isolées LOT 1 (@3) et LOT 2 (@4) restent inchangées.

## 4.1 — Modèles et tarifs vérifiés (11 décembre 2026)

Cause : modèle de génération unique, classifieur configurable séparément, comptabilité connue uniquement pour Luna.

Configuration Apps Script (propriétés du script, jamais des instructions utilisateur) :
- HMG_MODEL_LIGHT = gpt-6-luna (défaut).
- HMG_MODEL_HEAVY = gpt-6.1-terra (défaut). gpt-6.2-sol est accepté en HEAVY ; gpt-6-luna est également accepté pour limiter les coûts si LIGHT est Luna.
- LIGHT accepte Luna ou Terra, tous deux compatibles avec effort none. HEAVY ne peut être moins coûteux que LIGHT. Sol ne peut pas être LIGHT, car il ne prend pas en charge effort none.
- Une configuration inconnue ou incohérente est bloquée avant tout appel. L'ancien HMG_INTENT_MODEL ne permet plus de contourner LIGHT.
- Un seul fournisseur : OpenAI Responses API ; store=false, JSON strict existant, service_tier=default (Standard), pas de second fournisseur.

Tarifs Standard USD / 1 M tokens, contexte court :
| Modèle | Entrée | Cache relu | Écriture 30 min | Écriture 12 h | Sortie |
|---|---:|---:|---:|---:|---:|
| gpt-6-luna | 0.10 | 0.01 | 0.125 | 0.25 | 0.50 |
| gpt-6.1-terra | 1.00 | 0.05 | 1.25 | 2.50 | 5.00 |
| gpt-6.2-sol | 2.00 | 0.10 | 2.50 | 5.00 | 10.00 |

Au-delà de 272 000 tokens d'entrée : entrée/cache x2, sortie x1,5. Les tokens de raisonnement sont inclus dans la sortie. Tarifs vérifiés dans la documentation officielle :
- https://developers.openai.com/api/docs/models/gpt-6-luna
- https://developers.openai.com/api/docs/models/gpt-6.1-terra
- https://developers.openai.com/api/docs/models/gpt-6.2-sol
- https://developers.openai.com/api/reference/resources/responses/methods/create

Décision : Terra, deux fois moins cher que Sol sur les entrées/sorties ordinaires, mais dix fois plus cher que Luna. Ce choix par défaut concerne uniquement la branche candidate.

## 4.2 — Classifier selon la complexité, pas les mots

Le classifieur strict ajoute complexity=light|heavy. Le niveau est propagé dans la configuration locale du tour, y compris les reprises du LOT 2 et les relectures de contexte. Aucun nouveau routage regex/lexical. Classifieur, résumé glissant et extraction des leçons restent LIGHT. Les workflows de traitement déjà déterminés (analyse de réunion ou fichier, briefing, étude, préparation de rendez-vous, rapport) utilisent HEAVY pour leur analyse. Les commandes locales sans besoin de modèle restent locales. Une classification manquante retombe prudemment en LIGHT ; le niveau ne donne aucune autorisation d'écriture.

## 4.3 — Réservations et plafonds

LIGHT effort none : plafonds spécifiques existants préservés (classifieur 1600, résumé 1200, réponse usuelle 4000, orchestration au plus 9000). HEAVY effort medium : plafond adapté au profil, maximum 12000. L'envoi effectif choisit le modèle et fixe le corps final avant réservation, sous le verrou du ledger, dans les appels unitaires et les lots parallèles de réunion.

Plafond mensuel estimé inchangé : 5 USD. Dès 4 USD consommés/réservés, ou si une réservation HEAVY dépasserait 4 USD, basculement LIGHT. Refus avant réseau si le budget restant ne couvre pas la réservation. Tous les jobs parallèles sont réservés ensemble ou refusés sans réservation partielle. Estimation prudente en octets, tarif d'écriture cache 12 h et majorations longs contextes. Une réponse sans usage fiable ou avec service_tier inattendu conserve sa réserve ; pas de nouvelle tentative automatique du fournisseur. Le coût mensuel reste une estimation locale et non une garantie de la facture du fournisseur (notamment détails cache non rapportés, pièces jointes, éventuels tarifs régionaux). Le plafond du projet fournisseur reste une protection complémentaire. Les grands fichiers peuvent être refusés plus tôt par cette réservation conservatrice.

## 4.4 — Journal et interface

Journal HMG_OPENAI_USAGE : modèle réellement demandé, profil, niveau demandé et exécuté, effort, service tier rapporté, raison d'un basculement, réserve, tokens entrants/cache/écritures/sortie/raisonnement et estimation connue. Aucun texte de conversation ni clé. Réconciliation avec le tarif du modèle de la réservation, même si les propriétés changent pendant l'appel. Les anciennes dépenses du ledger sont conservées ; les compteurs par niveau commencent au LOT 4.

Dans les paramètres propriétaire : lecture seule des modèles, montant mensuel, pourcentage, état adaptatif/LIGHT imposé, appels et coûts par niveau, réserves non réconciliées. Actualisation par RPC authentifiée et dans le panneau de diagnostic conversationnel.

## 4.5 — Recette et comparaison

- 255 tests hérités + 23 tests de politique modèle/prix/benchmark + 2 tests de propagation dans le flux réel de préparation/reprise = 280 PASS, aucune suite en échec.
- Chrome réel, page locale fictive avec RPC simulé : 8/8 contrôles hérités et 4/4 contrôles nouveaux (affichage, passage à 80 %, données non exécutables, erreur de lecture).
- Syntaxe des fichiers modifiés vérifiée.
- Suite des 20 questions fictives : tests/lot4-benchmark-cases.json. Elle fixe 12 scénarios attendus LIGHT et 8 HEAVY avec les critères de contrôle. Test hors ligne : les décisions du classifieur sont simulées, mais le décodage, le routage, la réservation et la réconciliation utilisent le code candidat. Ne valide pas l'intelligence réelle du classifieur.

Simulation à trace identique pour comparer la mécanique de coût : 20 classifications + 20 générations ; chaque appel a 4000 tokens d'entrée (1024 relus, 1000 écrits 30 min) et 600 de sortie. Aucun appel réseau. Les valeurs sont des hypothèses et non des mesures.

| Stratégie | Total estimé | Moyenne / question |
|---|---:|---:|
| Luna partout (référence) | 0.02532 USD | 0.001266 USD |
| LIGHT/HEAVY (12/8) | 0.07048 USD | 0.003524 USD |
| Classifieur Luna, génération Terra partout | 0.13822 USD | 0.006911 USD |

Cache simulé : 25,6 % des tokens d'entrée. Le mix augmente le coût face à Luna seul ; l'objectif est d'améliorer les tâches complexes tout en évitant Terra pour les tâches simples. Les coûts réels, la qualité, les appels supplémentaires liés aux lectures/reprises, la latence et le taux de cache doivent être mesurés.

## Acceptation réelle restante

Aucune clé de recette disponible lors du dernier contrôle de la page LOT 2 (openaiReady=false). Aucun appel facturé n'a été exécuté pour le LOT 4, aucune donnée réelle touchée. Après autorisation de déploiement isolé et configuration d'une clé de recette :
1. Rejouer les 20 questions du fichier de scénarios sur la version de référence LOT 2 et la candidate LOT 4, mêmes données fictives et état initial ; consignes, mémoire et confirmation préservées, aucune carte exécutée sur des données réelles.
2. Enregistrer pour chaque question : classe attendue/obtenue, modèle de chaque appel, pertinence de la réponse/carte, nombre d'appels, latence, tokens entrée/cache/sortie/raisonnement, coût estimé et réservations non réconciliées.
3. Calculer totaux, coût moyen et part de tokens cache ; distinguer un test froid d'un test chaud. Contrôler le seuil 80 % avec un ledger fictif, pas en dépensant artificiellement 4 USD.
4. Recette réelle propriétaire, acceptation et déploiement de production séparés. LOT 3 non clôturé, LOT 1/2 tests Luna encore en attente et autocorrection hors calendrier encore limitée. Ce lot ne prétend pas résoudre ces points.

Commandes locales : node tests/lot4-model-policy.test.cjs ; node tests/lot2-proposal-repair.test.cjs ; node tests/lot4-browser-acceptance.cjs (CHROME_PATH facultatif).
