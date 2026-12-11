# LOT 2 — Recette technique (autocorrection et mode confiance)

Base : lot1-fiabilite, 84ae59b. Aucun déploiement du LOT 2.

## Réalisé
- Normalisation des propositions du modèle pour les contrats calendrier et les créations orchestrées : heures usuelles, livrable/type/domaine par défaut, fin par défaut de 60 minutes (ou durée proposée valide), champs supplémentaires ignorés selon le schéma.
- Validation serveur des créneaux, cibles et dates ; au maximum deux reprises de génération après une proposition invalide, avec diagnostic structuré et créneaux vérifiés. Une proposition valide ne déclenche pas de reprise. Politique horaire classifiée par le modèle, fixe par défaut. Les reprises conservent le périmètre et les contraintes valides ; si elles les modifient, refus prudent.
- Question ciblée si le conflit ne peut être résolu ; proposition partielle explicite pour les lots de créations indépendantes, avec motifs des éléments non préparés. Les lots mixtes restent atomiques.
- Mode confiance propriétaire, désactivé par défaut, activable avec consentement explicite dans les paramètres. Actions simples admissibles : création (mission/rendez-vous), créneau libre, déplacement, modification et réorganisation. Le serveur contrôle révision, jeton, état et conflits ; opérations sensibles, liées, validées, récurrentes, mixtes, mails et suppressions restent manuelles. Une action confirmée est accompagnée d'un bouton Annuler visible 10 secondes ; fenêtre serveur de 30 secondes pour la latence. L'annulation est limitée aux événements concernés et refusée si une autre révision a été enregistrée. Pas de relance automatique d'une écriture incertaine.

## Recette
- 221 tests hors ligne hérités du LOT 1 + 22 tests ciblés de réparation + 12 tests mode confiance = 255 réussis, aucune suite en échec.
- 8/8 contrôles Chrome hérités du LOT 1 réussis.
- Services Apps Script, Google Sheets et fournisseur IA simulés pour les nouveaux tests ; aucune donnée réelle modifiée, aucun appel facturé. Le contrôle Chrome existant ne teste pas le bouton mode confiance de bout en bout.
- Le budget existant reste appliqué. Deux reprises maximum par boucle de réparation, pas de mesure réelle du coût ou de la latence ; classification et autres appels du flux restent distincts.

## Limites / à valider
La normalisation et la réparation automatique couvrent les contrats calendrier pris en charge, et non tous les validateurs client/serveur des autres modules. Les lots partiels ne sont autorisés que pour les créations, pas pour les lots mixtes ; les dépendances métier entre créations doivent être vérifiées par le propriétaire. Une durée explicite absente de la réponse du modèle ne peut pas être déduite avec certitude par le serveur : la conformité réelle du modèle à la demande reste à tester. Le mode confiance est volontairement limité aux opérations réversibles sur les événements simples. La recette réelle Luna/Apps Script du LOT 1 reste en attente, tout comme celle du LOT 2. Production V138 inchangée ; staging LOT 1 inchangé. Pas de validation de livraison en production sans accord séparé.
