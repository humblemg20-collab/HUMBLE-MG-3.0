# Correctif session persistante — hors LOT 5

Base publique : V138 @115 (deployed-actuel a653b4d), Login.html identique à la base de production hors fins de lignes. Le portail digital.afrigreen24.com livrait hmg-digital.js?v=36 sans persistance au moment de la vérification. Patch indépendant : aucun changement de Security.js, Api.js, relay PHP, configuration Supabase, autorisations ou données.

- Stockage navigateur d'un enregistrement versionné limité aux jetons d'accès/renouvellement, expiration et marqueur local de session. Aucun mot de passe, profil ou jeton dans URL/logs. L'accès reste contrôlé par le RPC serveur existant ; pas de mode hors ligne avec données privées mises en cache par ce correctif.
- Écran de chargement initial, restauration silencieuse et renouvellement avant expiration, au besoin sur retour au premier plan. Une seule requête de renouvellement simultanée par onglet ; Web Locks entre onglets lorsqu'il est disponible. Un changement de compte ou une déconnexion dans un autre onglet bloque l'ancien cockpit.
- Échec réseau : conservation de la session et bouton Réessayer. Révocation reconnue au renouvellement : effacement et formulaire normal. Le relay actuel renvoie un refus générique : si open est refusé pour une autre raison, aucune donnée privée n'est montée ; choix de réessayer ou changer de compte. Les écritures RPC ne sont jamais rejouées automatiquement.
- Déconnexion : suppression locale, tentative de révocation Supabase scope local (réseau/validité du jeton nécessaires). Les invitations et la récupération de mot de passe gardent leurs parcours dédiés, avec suppression locale après changement de mot de passe.
- Les jetons sont accessibles aux scripts de la même origine (localStorage), pas des cookies HttpOnly. Utiliser sur appareil de confiance ; les paramètres Supabase existants, les restrictions de stockage, la navigation privée et l'effacement des données navigateur peuvent imposer une reconnexion. Sans Web Locks, protection par onglet et vérification du dernier jeton, mais pas de garantie de sérialisation inter-onglets.
- Aucun changement des délais de session côté Supabase. L'ouverture du cockpit reste une lecture authentifiée de la base ; le temps de synchronisation n'est pas éliminé.

## Recette isolée

14/14 scénarios Node, 6/6 Chrome avec profil isolé persistant et six processus successifs. Le test Chrome utilise l'index et le JavaScript Hostinger corrigés, les véritables APIs de stockage/DOM et un transport réseau simulé. Le premier lancement appelle le login une fois ; le deuxième zéro ; après expiration un renouvellement, zéro login ; après révocation aucun accès privé et formulaire normal. Aucun appel Supabase réel, aucune modification de données ni déploiement.

## Reproduction du patch Hostinger

Sauvegarder les deux fichiers publics actuellement déployés et vérifier que leur structure correspond à la base v36. Puis :
```
node tools/build-session-host-patch.cjs <dossier-base> <dossier-patch>
node tests/session-persistence.test.cjs
node tests/session-browser-acceptance.cjs <dossier-patch>
```

Le générateur extrait le même moteur de session de Login.html. Il conserve la configuration publique et les fonctions d'invitation/récupération du portail, produit index.html et hmg-digital.js seulement, et change le paramètre de version de l'asset. Déployer séparément après autorisation, avec sauvegarde exacte des fichiers originaux. Pour Apps Script, reporter uniquement Login.html sur la release privée exacte V138, pas la branche LOT5 ni les stubs publics. Vérifier après mise en ligne une ouverture, fermeture et réouverture sur l'appareil réel, puis déconnexion. Les modifications de production n'ont pas été réalisées.
