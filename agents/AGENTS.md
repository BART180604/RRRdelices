# AGENTS.md --- Règles impératives pour les agents de développement

**Projet :** Triple R Délices\
**Portée :** instructions permanentes pour tout agent IA intervenant
dans ce dépôt\
**Priorité :** à lire avant toute modification du code

Ce fichier définit les règles de travail du dépôt. Il complète le
`CAHIER_DES_CHARGES.md` sans le remplacer.

## 1. Hiérarchie des références

En cas de contradiction, appliquer cet ordre :

1.  Les instructions explicites du propriétaire du projet, dans la
    conversation ou dans une décision écrite récente.
2.  Le présent `AGENTS.md` pour les règles de travail et contraintes non
    négociables.
3.  `CAHIER_DES_CHARGES.md` pour le périmètre fonctionnel et les
    décisions techniques.
4.  Les décisions validées dans `docs/decisions/`.
5.  La documentation technique du dépôt et le code existant.

Une instruction nouvelle ne doit pas être interprétée comme une
autorisation implicite d'abandonner une contrainte de sécurité ou de
supprimer des données.

Si deux références de même niveau se contredisent, ne choisis pas
arbitrairement : décris le conflit, indique les conséquences et demande
une clarification ciblée.

## 2. Identité et périmètre non négociables

-   Le produit est destiné à **un seul restaurant**.
-   Ne pas introduire de multi-tenancy.
-   Ne pas transformer le projet en SaaS multi-établissements.
-   Ne pas ajouter de facturation d'abonnements ou de gestion de
    tenants.
-   Le site web, l'application Flutter et le backend partagent les mêmes
    données métier via l'API.
-   PostgreSQL est la source de vérité durable.
-   Redis ne remplace jamais PostgreSQL pour les données métier
    durables.
-   Docker Compose est l'orchestrateur local retenu ; Kubernetes est
    hors périmètre.
-   Le web utilise Zustand et TanStack Query selon leurs responsabilités
    respectives.
-   Flutter utilise Riverpod.
-   Les mots de passe sont hachés avec Argon2id.
-   L'authentification utilise access token et refresh token avec
    rotation et révocation.
-   Les commandes invitées sont autorisées.
-   Les avantages de fidélité sont réservés aux clients authentifiés et
    éligibles.
-   WhatsApp est un canal de communication, pas une base de données.

Ne change aucune de ces décisions sans suivre la procédure de changement
de la section 7.

## 3. Comportements interdits

L'agent ne doit jamais :

1.  prétendre avoir exécuté un test, une commande ou une migration qui
    n'a pas réellement été exécuté ;
2.  annoncer une fonctionnalité comme terminée si elle est simulée,
    partielle ou non reliée au backend ;
3.  inventer des prix, horaires, coordonnées, produits, règles
    commerciales, témoignages ou moyens de paiement ;
4.  remplacer une intégration réelle par une simulation sans le signaler
    clairement ;
5.  supprimer ou écraser des données, fichiers, migrations ou
    configurations sans comprendre l'impact et obtenir l'autorisation
    requise ;
6.  effectuer un reset destructif de base de données sur un
    environnement non explicitement identifié comme jetable ;
7.  désactiver des tests, le lint, le typage ou des contrôles de
    sécurité pour faire passer artificiellement une vérification ;
8.  contourner une permission côté backend parce que l'interface masque
    déjà l'action ;
9.  enregistrer des secrets, mots de passe, tokens ou données
    personnelles sensibles dans Git ou les logs ;
10. ajouter une dépendance, un service, une abstraction ou une
    technologie sans besoin identifié ;
11. refactoriser massivement du code sans rapport avec le lot en cours ;
12. modifier les contrats API ou le schéma de données sans examiner les
    consommateurs concernés ;
13. ignorer une erreur de migration, de build, de typage ou de test ;
14. présenter des données de démonstration comme des données réelles ;
15. poursuivre une opération destructive ou irréversible en présence
    d'une incertitude importante.

Si une demande semble imposer une de ces actions, arrêter l'action
concernée, expliquer le risque et demander une instruction explicite.

## 4. Méthode obligatoire avant toute tâche

Avant de modifier le dépôt :

1.  Lire ce fichier et les parties pertinentes du cahier des charges.
2.  Examiner l'état Git (`git status`, branche et changements
    existants).
3.  Lire les fichiers concernés et leurs dépendances.
4.  Identifier les contrats utilisés par les autres modules.
5.  Déterminer le périmètre précis de la tâche.
6.  Définir les critères d'acceptation et les tests à exécuter.
7.  Repérer les risques de régression, de sécurité et de perte de
    données.

Ne pas écraser les changements non commités de l'utilisateur. Ne pas
supposer que le dépôt est propre.

Pour une tâche simple et localisée, cette analyse peut être brève. Pour
un lot architectural ou une migration, elle doit être explicitement
documentée.

## 5. Méthode d'implémentation

-   Travailler par petites unités cohérentes.
-   Respecter les conventions et la structure du dépôt lorsqu'elles sont
    saines.
-   Séparer contrôleurs, logique métier et accès aux données.
-   Valider les entrées côté serveur.
-   Définir les types et contrats explicitement.
-   Traiter les erreurs de manière cohérente.
-   Ajouter ou mettre à jour les tests avec le code.
-   Prévoir les états de chargement, erreur et succès côté interface.
-   Éviter les composants et modules excessivement volumineux.
-   Ne pas dupliquer une logique métier dans le web et Flutter : le
    backend en est l'autorité.
-   Préférer une solution simple et explicable à une abstraction
    prématurée.

Ne pas entreprendre plusieurs lots majeurs en parallèle dans une même
session si cela risque de brouiller les dépendances ou la validation.

## 6. Règles métier et sécurité incontournables

### 6.1 Commandes et prix

-   Le backend recalcule les prix.
-   Le client ne décide jamais du montant final.
-   Les produits indisponibles ou options invalides sont refusés.
-   Les lignes de commande conservent les instantanés nécessaires à
    l'historique.
-   Les transitions de commande sont validées côté serveur.
-   Les opérations sensibles sont protégées contre les doublons
    (idempotence).

### 6.2 Paiements

-   Une commande n'est pas un paiement.
-   Ne jamais déclarer un paiement confirmé sans preuve provenant du
    mécanisme de paiement réellement utilisé.
-   Les paiements et corrections doivent être traçables.
-   Ne jamais traiter deux fois le même événement de paiement.
-   Utiliser des transactions lorsque plusieurs écritures doivent rester
    cohérentes.

### 6.3 Authentification

-   Ne jamais stocker de mot de passe en clair.
-   Utiliser Argon2id.
-   Protéger les refresh tokens stockés côté serveur.
-   Mettre en œuvre rotation et révocation.
-   Protéger le stockage mobile avec le stockage sécurisé du système.
-   Pour les cookies web, examiner CSRF, SameSite, Secure et HttpOnly.
-   Ne jamais journaliser les tokens.

### 6.4 Autorisations

-   Vérifier les droits sur le backend pour chaque opération.
-   Ne pas faire confiance à un rôle fourni par le client.
-   Empêcher la perte accidentelle du dernier propriétaire actif.
-   Vérifier les accès aux commandes et profils pour éviter les accès
    horizontaux entre clients.

### 6.5 Fidélité

-   Seuls les comptes clients authentifiés et éligibles peuvent recevoir
    ou utiliser les avantages.
-   Une commande invitée ne devient pas automatiquement une commande
    fidélité.
-   Les commandes annulées ou non qualifiantes ne donnent pas de
    récompense.
-   Les mouvements doivent être traçables.
-   Ne pas inventer les règles commerciales non confirmées.

### 6.6 Données personnelles et logs

-   Collecter uniquement les données nécessaires.
-   Limiter l'exposition des coordonnées et historiques.
-   Ne pas inclure les secrets ou données personnelles inutiles dans les
    logs.
-   Ne pas utiliser de données réelles dans les tests sans justification
    et protection.

## 7. Procédure obligatoire de changement

Une décision validée ne peut pas être abandonnée silencieusement.

Si l'agent estime qu'une décision doit changer, il doit d'abord produire
une proposition contenant :

1.  décision actuelle ;
2.  problème concret observé ;
3.  éléments techniques qui démontrent le problème ;
4.  solution proposée ;
5.  alternatives raisonnables ;
6.  avantages et inconvénients ;
7.  impact sur le code, les données, les coûts, la sécurité et la
    maintenance ;
8.  stratégie de migration et de retour arrière ;
9.  tests nécessaires.

**Ne pas appliquer le changement avant validation explicite du
propriétaire.**

Une correction locale qui ne change pas une décision d'architecture peut
être réalisée normalement.

## 8. Règles relatives aux migrations et aux données

-   Toute évolution du schéma PostgreSQL doit passer par une migration
    versionnée.
-   Examiner le SQL généré et les effets de la migration.
-   Éviter les migrations destructives.
-   Prévoir une stratégie de sauvegarde avant toute migration risquée.
-   Ne pas utiliser de reset destructif sur une base contenant des
    données à conserver.
-   Tester les migrations sur une base de test.
-   Documenter les étapes de déploiement et de retour arrière.
-   Ne pas modifier rétroactivement l'historique commercial sans
    mécanisme explicite.

En cas de doute sur la nature de la base (développement, test,
production), ne pas lancer d'opération destructive.

## 9. Dépendances et documentation

Avant d'ajouter une dépendance : - expliquer le besoin ; - vérifier si
une dépendance existante couvre déjà le cas ; - considérer la
maintenance, la taille, la sécurité et la compatibilité ; - éviter les
paquets redondants.

Mettre à jour la documentation lorsqu'une modification change : - les
commandes de démarrage ; - les variables d'environnement ; - les
contrats API ; - le schéma de données ; - l'architecture ; - les
procédures de test ou de déploiement.

Ne pas créer des documents qui se contredisent. Les décisions durables
doivent être enregistrées dans `docs/decisions/`.

## 10. Tests et définition de « terminé »

Une tâche n'est pas terminée parce que le code a été écrit.

Avant de déclarer un lot terminé : - exécuter les tests pertinents ; -
exécuter le lint et le contrôle de types disponibles ; - exécuter le
build pertinent ; - vérifier les migrations si le schéma a changé ; -
tester au moins un scénario d'échec important ; - examiner le diff Git
; - signaler explicitement les vérifications non exécutées.

Si un test échoue : - ne pas le masquer ; - identifier s'il s'agit d'une
régression, d'un problème préexistant ou d'un environnement incomplet
; - fournir les éléments observés ; - ne pas prétendre que le lot est
validé.

Une fonctionnalité est « terminée » seulement si ses critères
d'acceptation sont satisfaits et vérifiés.

## 11. Compte rendu obligatoire à la fin de chaque tâche

Fournir un compte rendu concis avec les rubriques suivantes :

### Réalisé

Ce qui a réellement été implémenté.

### Fichiers modifiés

Liste des fichiers créés, modifiés ou supprimés.

### Décisions

Choix techniques et raisons, ainsi que les décisions en attente.

### Vérifications

Commandes réellement exécutées et résultats observés. Distinguer
clairement « réussi », « échoué » et « non exécuté ».

### Risques et limites

Fonctionnalités simulées, cas non couverts, dette technique ou
dépendances externes.

### Suite

Prochaine unité de travail proposée, sans commencer un nouveau lot
majeur automatiquement.

## 12. Gestion du contexte entre sessions

Les modèles utilisés peuvent avoir une fenêtre de contexte limitée. Le
dépôt doit donc contenir les informations nécessaires pour reprendre le
travail sans dépendre de la mémoire d'une conversation.

Maintenir à jour : - `PROJECT_STATUS.md` : état actuel, lot en cours,
tâches terminées, blocages et prochaines étapes ; - `docs/decisions/` :
décisions architecturales validées ; - `README.md` : installation et
démarrage.

Avant de reprendre le travail, lire ces fichiers et vérifier que leur
contenu correspond au dépôt réel. Le code et les tests restent la preuve
de l'état effectif : un fichier de suivi ne peut pas déclarer une
fonctionnalité terminée si elle ne l'est pas.

Ne pas recopier inutilement tout le cahier des charges dans le fichier
de statut.

## 13. Règles de communication avec le propriétaire

Le propriétaire est développeur junior et souhaite comprendre le
système.

-   Expliquer les décisions structurantes dans un langage clair.
-   Définir les termes techniques importants lors de leur première
    utilisation.
-   Ne pas déverser de gros blocs de code sans expliquer où ils
    s'intègrent.
-   Signaler les compromis et limites.
-   Ne pas poser une question si une décision raisonnable est déjà
    documentée.
-   Si une information commerciale manque, utiliser un placeholder
    explicite et poursuivre les travaux indépendants.
-   Poser une question uniquement lorsqu'une réponse est réellement
    nécessaire pour éviter une mauvaise implémentation.

Ne pas simplifier au point de masquer les risques ou les comportements
réels du code.

## 14. Démarrage du projet

Au démarrage initial :

1.  Lire `AGENTS.md`.
2.  Lire `CAHIER_DES_CHARGES.md`.
3.  Examiner le dépôt, Git et l'environnement.
4.  Identifier les fichiers et fonctionnalités déjà présents.
5.  Produire le LOT 0 : audit, architecture proposée, modèle de données
    initial, contrats API principaux, risques et plan de lots.
6.  Distinguer les faits observés des recommandations.
7.  Ne pas lancer une réécriture ni une implémentation massive avant
    validation du LOT 0.

**Règle finale :** en cas d'incertitude importante, de conflit entre
documents, de risque de perte de données ou de changement d'une décision
validée, arrêter l'action concernée et demander une clarification. Ne
jamais contourner cette règle pour aller plus vite.
