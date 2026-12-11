# LOT 5 — Boucle d'autonomie — recette technique

## Statut et périmètre

Branche candidate dérivée de lot4-intelligence (1cf900d). Aucun déploiement Apps Script ni modification de données réelles. Production V138 (@115) non modifiée par ce travail.

Le cahier des charges mentionne 119 actions. Le registre de départ contient 126 entrées; le nouveau type de plan confirmé porte le total à 127. La boucle native couvre 31 contrats métier existants : 6 actions calendrier, 6 validations/réouvertures de mission, livrable ou Daily Pilot, 3 actions de livrables, la priorité du jour, 2 créations Daily Pilot, 13 actions financières. Les 95 autres entrées restent sur les parcours historiques. Ce n'est pas encore la couverture universelle prévue au LOT 5.

## 5.1 — Contrats natifs

- Responses API : read_data (jusqu'à 4 requêtes par appel), propose_changes (1 à 20 opérations internes), ask_user. Schémas stricts, un outil à la fois, store=false.
- Classifieur sémantique existant : l'intention et la complexité continuent de décider; aucun nouvel aiguillage par mots-clés. Le choix de la boucle est sémantique. Les contrats hors périmètre conservent leur chemin spécialisé; HMG_AUTONOMY_ENABLED=false désactive la nouvelle voie.
- Les lectures utilisent les sources autorisées et le registre existant, avec révision de référence. Les réunions détaillées doivent avoir été identifiées. Les archives pouvant contenir du Gmail nécessitent son consentement. Gmail direct, pièces jointes et autres lectures spécialisées ne sont pas incluses.
- Plan interne : simulation sur copie, validation réelle de chaque étape, carte détaillée avant/après, aucune écriture pendant la préparation. Les actions dépendantes voient l'état simulé des étapes précédentes. Un seul enregistrement après confirmation, sur jeton lié au propriétaire, à la révision, au jour, à l'action et au résultat attendu, avec durée de validité de cinq minutes. Rejeu, annulation et modification refusés; le mode confiance ne s'applique pas au plan natif.
- Les créations et déplacements contrôlent les disponibilités; les modifications de missions reprennent les protections conservatrices du mode confiance. Les actions financières modifient seulement la comptabilité interne, jamais un compte bancaire. Les suppressions financières déjà prévues dans les contrats existants exigent la confirmation.
- Les mails, consignes permanentes et actions externes ne sont pas combinés dans cette transaction interne. Il faut développer une orchestration de confirmations et de reçus distincte avant de les inclure sans promesse trompeuse d'atomicité.

## 5.2 — Boucle bornée

- Au plus cinq appels de modèle dans la boucle, hors classifieur initial et préparation éventuelle du contexte. Limite de 240 secondes depuis le début du tour, vérifiée avant et après chaque appel; Apps Script ne peut pas interrompre un UrlFetch bloquant en cours.
- Limite de 180 000 octets cumulés des requêtes effectivement réservées, plafond de 25 000 tokens de sortie réservés; comptage des tokens effectivement retournés séparé. Ce n'est pas un plafond exact de tokens d'entrée calculés par un tokenizer.
- Le LOT 4 reste le point de contrôle du budget de 5 USD, seuil LIGHT à 80 %. Si le modèle doit changer au milieu d'une continuation native, arrêt sûr avant le nouvel appel pour ne pas transmettre un raisonnement chiffré incompatible. Un nouveau tour peut reprendre en LIGHT. Le basculement transparent intra-boucle reste à développer et tester.
- Deux corrections après une proposition initiale refusée. Le serveur fournit un champ, un motif et les créneaux libres lorsque pertinents. Les corrections doivent conserver la portée et les contraintes valides. Une information manquante peut être complétée; les valeurs non calendaires déjà déclarées sont protégées de manière conservatrice.
- Proposition partielle limitée aux créations calendaires distinctes vérifiées, avec signalement des éléments bloqués et demande de contrôle de leurs dépendances. Aucun plan partiel mixte ou externe.
- Arrêt en cas de perte d'autorisation, de changement de jour ou de dépassement des limites. En cas de changement de révision, nouvelle proposition nécessaire.

## Recette exécutée

- node tests/lot5-autonomy.test.cjs : 22 tests ciblés (VM Node, vraies fonctions du serveur et validateur de l'état, transport OpenAI, horloge et stockage simulés).
- Ensemble des suites *.test.cjs : 302 assertions de test PASS, 0 suite en échec.
- node tests/lot1-browser-acceptance.cjs : 8/8.
- node tests/lot4-browser-acceptance.cjs : 4/4.
- Les contrôles Chrome sont les recettes locales héritées, pas une recette dédiée du nouveau panneau de confirmation; le nouveau raccordement client est contrôlé statiquement.
- Aucun appel OpenAI réel, aucun coût généré, aucune clé ajoutée. La validation réelle des function_call/function_call_output avec Luna/Terra, la carte native en navigateur sur Apps Script et le comportement de la transaction sur Google Sheets restent à réaliser dans un environnement isolé.
- Le registre complet, les lectures et validations réelles des outils spécialisés, le mélange Gmail/consignes, ainsi que l'extension des diagnostics et de la correction aux autres modules restent ouverts. Le LOT 5 est donc une première implémentation testée, non intégralement livré ni validé en production.

## Extension 5.1 — Contrats internes (deuxième itération)

- 47 nouveaux contrats métiers, total 78 sur les 126 entrées initiales. Réutilisation des validateurs et règles des planificateurs existants : 20 contrats Vision/OKR/Traguardo, 12 routines/Daily Pilot, 3 livrables sans fichier, 3 revues, 2 préférences de notification, 7 actions calendrier (séries exactes, missions à plusieurs livrables, édition, associations et rappels).
- Simulations sur copie côté serveur, identifiants déterministes, conservation des preuves et de l’historique KR, contrôles des conflits sur les séries et règles, résultat vérifié avec la validation intégrale de l’état. Le client et le serveur partagent la liste des types admis. Le fichier AutonomyAdapters.js transpose des planificateurs qui étaient auparavant exclusivement dans le navigateur ; ces deux implémentations devront rester synchronisées.
- 33 tests ciblés au total (11 nouveaux scénarios multi-contrats, incluant la création d’un projet puis ses liens dans le même lot). Les appels fournisseurs et le stockage restent simulés. Les suppressions calendaires nouvelles et l’extension de leur portée restent au LOT 7.
- Le périmètre externe (Gmail, consignes, fichiers, archives, restaurations, invitations, notifications externes), quelques contrats internes et la recette réelle restent ouverts. La documentation précédente décrit le premier état de 31 contrats, cette section le met à jour.

## Extension 5.2 — plans mixtes (87/126 contrats)

- 78 contrats internes peuvent participer à une seule sauvegarde atomique. Neuf contrats externes supplémentaires (six Gmail, trois consignes permanentes) utilisent des tickets individuels protégés par le ticket parent. Le registre comporte 127 entrées en incluant le wrapper autonomy_plan.
- L'ordre est explicite : sauvegarde interne d'abord, puis effets externes dans l'ordre affiché. Une seule confirmation propriétaire, mais aucune atomicité ni annulation distribuée entre Sheets, Gmail et PropertiesService. Si un effet échoue, les suivants ne démarrent pas ; les reçus distinguent confirmé, inconnu et non lancé.
- Consentement Gmail, intention explicite de lecture/brouillon/envoi/gestion et ID source vérifié ; destinataire canonique. Une action Gmail par message et une consigne explicitement autorisée par carte. Les tickets enfants ne sont pas exposés au client ni utilisables via RPC autonome.
- Le serveur refuse les plans trop volumineux pour conserver les reçus. En cas de coupure, la dernière trace peut être conservée dans les propriétés ; aucun panneau de reprise ni relance automatique. Un envoi incertain doit être vérifié avant toute nouvelle demande.
- Recette simulée : 41 tests ciblés LOT5, 321 tests de régression réussis, aucune suite en échec. Aucun appel Gmail/OpenAI réel, aucune modification de production. Les nouveaux parcours de carte mixte restent à tester dans le navigateur connecté et avec les vrais modèles.
- 39 contrats d'origine restent hors du moteur natif. Aucun déploiement Apps Script.

## Extension 5.3 — contrats internes, mémoire et notifications (107/126)

- 13 contrats internes supplémentaires : administration (6), Skills (5), clôture anticipée et replanification (2). Total interne : 91. Les règles et validateurs existants restent la référence ; aucune écriture à la prévisualisation. AutonomyMore.js contient les adaptations sans DOM. La suppression du Skill courant est bloquée, et les brouillons locaux manuels doivent être enregistrés/annulés avant confirmation.
- 7 contrats externes supplémentaires : notes (2), suppression d'archives (2), notifications lues (2), retrait d'appareil (1). Total externe : 16. AutonomyAux.js utilise les opérations privées existantes, vérifie les identités/révisions et conserve les reçus du plan parent. La suppression de l'archive courante reste interdite. Le retrait serveur d'un appareil n'annule pas nécessairement son abonnement local dans le navigateur.
- Le test push conserve son parcours dédié : l'ancien contrôle du navigateur courant, de la permission de notification et de l'abonnement ne doit pas être contourné par le moteur serveur.
- Correction partielle : propose_changes reçoit independentGroups, une partition des indices déclarée par le modèle, ou [] si les opérations dépendent entre elles. Le serveur teste chaque groupe seul puis avec les groupes acceptés ; il conserve l'ordre d'origine, ne coupe pas un groupe et affiche les opérations bloquées. Une partition invalide ou [] bloque la proposition partielle. Les plans externes restent exclus de cette récupération partielle. Pour la compatibilité des anciens tests sans ce champ, les créations indépendantes gardent l'ancien parcours. L'indépendance métier déclarée doit être vérifiée par le propriétaire dans la carte.
- Les horaires flexibles de nouveaux contrats calendaires peuvent être corrigés sans changer leur durée, leurs dates ou leurs livrables. Les horaires imposés restent fixes.
- Recette simulée : 54 tests ciblés LOT5, 334 tests de régression PASS, zéro suite en échec. Aucun appel OpenAI, Gmail, push ou changement de données réelles.

### Contrats restant hors de la boucle native (19)

- LOT7 : delete_mission, delete_mission_series, stop_mission_recurrence, delete_historical_occurrence, change_mission_recurrence (la modification de série peut supprimer des occurrences).
- Génération/instantané de rapport : generate_report, close_performance_review. Il faut préserver les rapports existants, leur rendu et les données figées.
- Exports locaux : export_archived_thread, export_meeting_archive, export_cockpit_backup.
- Fichiers et restauration : set_deliverable_file, import_skill_source, prepare_cockpit_restore, restore_cockpit_backup. Le contenu local et sa confirmation séparée ne sont pas remplacés par des valeurs inventées par le modèle.
- Accès et navigateur : invite_user, send_test_notification, set_overview_indicators.
- Orchestrateurs spécialisés : orchestrate_actions, strategic_day_plan (composites existants, non contrats élémentaires de mutation).

Ces 19 contrats gardent leurs parcours spécialisés. Ils ne sont pas comptés comme intégrés au moteur natif et ne sont pas combinables avec les 107 via ce nouveau plan. LOT5 demeure partiellement réalisé au regard de la couverture universelle et de la recette réelle. Les tests de navigateur connecté, OpenAI Luna/Terra, coût réel et vérification sur Sheets isolé restent à exécuter. Ne pas déployer sans accord distinct du propriétaire.

## Extension 5.4 — rapports, exports, invitations et étapes navigateur (119/126)

- 91 contrats internes atomiques, 21 opérations externes serveur, 7 étapes navigateur raccordées. Les 7 contrats locaux ne sont pas des écritures atomiques avec les autres : une seule étape locale terminale par carte, préparée avant confirmation, revérifiée après la réponse serveur. Une restauration complète doit être confirmée seule. Pas d'invitation et de panneau local concurrents ; au plus une invitation et un téléchargement par carte.
- Rapports : période canonique fixée à la préparation ; génération après confirmation, sur la révision sauvegardée. Le moteur PDF existant conserve ses contrôles et son budget IA. Export d'archive sur identifiant/révision exacts ; transcription originale exigée pour une réunion. Un export peut échouer après les étapes précédentes (p. ex. transcription absente ou erreur PDF) : reçu partiel, arrêt des suivantes. Maximum 2 Mo pour l'export texte composé. Le téléchargement est demandé au navigateur, jamais déclaré physiquement vérifié.
- Invitation : adresse exacte provenant des messages du propriétaire, contrôle d'absence de compte, revalidation et protection onlyNew sous verrou. Le lien privé est retourné au panneau Compte, pas au reçu persistant ni au modèle. Une invitation confirmée ne garantit pas la remise de l'email.
- Étapes navigateur : prepare_cockpit_restore, set_overview_indicators, send_test_notification, set_deliverable_file, import_skill_source, close_performance_review, restore_cockpit_backup. Réutilisation des aperçus et validations existants. Sélection des fichiers dans le navigateur, contrôles de taille et de secrets existants, permission push locale, préparation du texte et du bilan. La cible doit déjà exister. Une signature lie l'aperçu détaillé et la préparation à la confirmation ; si les étapes précédentes changent la cible ou le rendu, l'étape locale est arrêtée et le résultat partiel affiché. Le reçu serveur ready_local signifie autorisé mais pas exécuté ; le résultat navigateur complète le reçu conversationnel. Les octets de fichier ne sont pas transmis au modèle par ce nouveau mécanisme.
- Basculement adaptatif : si la réservation refuse un changement de modèle, un seul redémarrage LIGHT est permis dans le même tour, avec les données et diagnostics déjà obtenus, sans les éléments de raisonnement chiffrés du modèle précédent. Les limites de temps, appels, budget et corrections restent en vigueur. Un second changement arrête le tour. Ce parcours est testé sur transport simulé, pas avec les vrais modèles.
- Propositions partielles : groupes internes indépendants uniquement ; pas de récupération automatique d'une proposition mixte externe rejetée. Les effets externes déjà confirmés ne sont pas annulables. Les confirmations serveur et les écritures client terminales ne constituent pas une transaction distribuée.
- Recette finale : 66 tests spécifiques LOT5, 346 tests PASS sur toutes les suites Node (0 suite en échec) ; 19/19 Chrome isolés (8 LOT1, 4 LOT4, 7 nouveaux LOT5). Le nouveau test Chrome exécute les véritables fonctions de carte/confirmation, le FileReader et le formulaire de source, avec état/RPC et rendu de bilan simulés. Il vérifie la conservation de la cible, la désactivation de confirmation avant préparation et les reçus partiels. Aucun accès aux données réelles, appel API, envoi d'email, notification réelle ni déploiement.
- 7 entrées de registre restent hors des 119 contrats raccordés : les cinq suppressions/modifications de récurrences réservées au LOT7 (delete_mission, delete_mission_series, stop_mission_recurrence, delete_historical_occurrence, change_mission_recurrence), et les deux composites historiques orchestrate_actions et strategic_day_plan. Le premier peut être exprimé comme liste plate d'opérations couvertes ; le second garde sa recette de plan stratégique spécialisée. Aucun des deux n'est compté comme contrat raccordé.
- Le code LOT5 est prêt pour recette isolée, pas pour déclaration d'acceptation réelle : validation API Luna/Terra, coût réel, transactions Sheets et parcours connectés restent à effectuer avant autorisation de production. L'objectif de combinaison universelle est encore limité par les exceptions ci-dessus. Ne pas déployer sans accord distinct.
