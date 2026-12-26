# Triple R Délices --- Cahier des charges

**Version :** 1.2\
**Statut :** Référentiel fonctionnel et technique initial\
**Date :** 26 décembre 2026\
**Projet :** Plateforme numérique d'un restaurant unique

> **Règle de lecture :** ce document définit le périmètre, les besoins
> et les décisions déjà retenues. Les éléments explicitement marqués « à
> confirmer » ne doivent pas être inventés par l'agent.

## 1. Présentation du projet

### 1.1 Contexte

Triple R Délices souhaite disposer d'une plateforme numérique pour
présenter son restaurant, recevoir des commandes et organiser ses
opérations quotidiennes.

Le produit comprend : - un site web public destiné aux clients ; - une
application mobile Flutter destinée au propriétaire et au personnel ; -
un backend central qui expose les fonctionnalités métier ; - une base de
données unique faisant autorité.

### 1.2 Objectifs

La plateforme doit permettre de : 1. présenter le restaurant et son menu
; 2. recevoir des commandes en ligne ; 3. accepter les commandes des
visiteurs sans création obligatoire de compte ; 4. gérer les commandes
depuis l'application mobile ; 5. suivre la préparation, le paiement et
la livraison ; 6. conserver un historique fiable ; 7. gérer les clients
enregistrés ; 8. proposer un programme de fidélité aux clients
authentifiés ; 9. faciliter la communication, notamment par WhatsApp ;
10. s'adapter à une personne seule ou à une petite équipe.

### 1.3 Périmètre explicite

Il s'agit d'un produit conçu pour **un seul restaurant**.

Ne pas introduire de multi-tenancy, de gestion d'abonnements SaaS, de
facturation de plusieurs établissements ou de fonctionnalités
d'administration d'une plateforme multi-restaurant. Le système peut
conserver une entité `Restaurant` si elle facilite la configuration,
mais cela ne justifie pas une architecture multi-tenant.

## 2. Principes directeurs

-   **Simplicité opérationnelle :** chaque fonctionnalité doit répondre
    à un besoin réel.
-   **Une seule source de vérité :** le backend et PostgreSQL font
    autorité pour les données métier.
-   **Sécurité côté serveur :** les contrôles importants ne reposent
    jamais uniquement sur l'interface.
-   **Progressivité :** développer par lots cohérents et vérifiables.
-   **Traçabilité :** les opérations importantes doivent pouvoir être
    expliquées et auditées.
-   **Pas de données inventées :** les informations commerciales
    inconnues restent configurables ou signalées comme manquantes.
-   **Maintenabilité :** préférer du code lisible, testé et documenté
    aux abstractions prématurées.

## 3. Architecture cible

### 3.1 Vue générale

  -----------------------------------------------------------------------
  Partie                  Technologie retenue     Responsabilité
  ----------------------- ----------------------- -----------------------
  Site public             Next.js, React,         Expérience client et
                          TypeScript              commande en ligne

  Application mobile      Flutter, Dart           Opérations du
                                                  restaurant

  Backend                 Fastify, TypeScript,    Règles métier et accès
                          API REST                aux données

  Base de données         PostgreSQL              Persistance durable

  ORM                     Prisma                  Accès typé à PostgreSQL
                                                  et migrations

  Cache / temporaire      Redis                   Cache et données
                                                  temporaires justifiées

  Authentification        JWT access + refresh    Sessions du personnel
                                                  et des clients

  Hachage des mots de     Argon2id                Protection des mots de
  passe                                           passe

  Conteneurs              Docker Compose          Environnement
                                                  reproductible

  État web                React + Zustand +       État local, état client
                          TanStack Query          et données serveur

  État Flutter            Riverpod                État et injection de
                                                  dépendances
  -----------------------------------------------------------------------

Toute proposition de remplacement doit passer par la procédure de
changement définie dans `AGENTS.md`.

### 3.2 PostgreSQL

PostgreSQL est la base principale parce que les données du domaine sont
fortement relationnelles : commandes, lignes, produits, options,
paiements, clients, utilisateurs et mouvements de fidélité.

Exigences : - utiliser des clés primaires et étrangères cohérentes ; -
définir les contraintes d'intégrité nécessaires ; - créer des index à
partir des requêtes réellement utilisées ; - utiliser des transactions
pour les opérations métier composées ; - stocker les montants avec un
type décimal adapté, jamais en virgule flottante ; - gérer les dates et
fuseaux horaires de manière cohérente ; - versionner les changements de
schéma avec Prisma Migrate.

MongoDB n'est pas retenu comme base principale pour cette première
version. MySQL reste une alternative techniquement viable, mais aucun
changement n'est justifié à ce stade.

### 3.3 Prisma

Prisma est l'ORM retenu. Il ne doit pas masquer la compréhension du
modèle relationnel.

L'agent doit : - maintenir un schéma Prisma lisible ; - créer des
migrations versionnées ; - ne pas modifier manuellement la base en
dehors des migrations sans procédure documentée ; - séparer les accès
aux données des règles métier ; - documenter les choix de relations,
contraintes et index importants.

### 3.4 Redis

Redis est prévu dès le départ dans l'environnement Docker, mais son
usage doit rester ciblé.

Cas d'usage possibles : - limitation du nombre de tentatives de
connexion ; - cache du menu public ; - données temporaires avec
expiration ; - codes de vérification temporaires ; - verrous ou
coordination temporaire lorsque nécessaire ; - files de tâches si un
besoin asynchrone réel apparaît.

Redis ne doit jamais être l'unique stockage durable d'une commande, d'un
paiement ou d'une donnée financière. Toute donnée mise en cache doit
avoir une stratégie d'expiration et d'invalidation documentée.

### 3.5 Docker Compose

Docker Compose doit permettre de démarrer les services nécessaires au
développement, au minimum PostgreSQL, Redis et le backend. Le frontend
web peut également être intégré au compose si cela simplifie réellement
le workflow.

Kubernetes est hors périmètre de cette version.

Flutter sera exécuté et testé séparément sur un appareil Android
physique lorsque possible.

## 4. Utilisateurs, comptes et autorisations

### 4.1 Personnel

Rôles initiaux envisagés : - `OWNER` : propriétaire, contrôle complet
; - `MANAGER` : gestion opérationnelle ; - `CASHIER` : commandes et
encaissements ; - `COOK` : préparation ; - `DELIVERY` : livraisons.

Une même personne peut exercer plusieurs fonctions. Le modèle
d'autorisation doit donc permettre de cumuler les rôles ou permissions
sans créer plusieurs comptes pour une même personne.

Les permissions sont vérifiées par le backend. Masquer une action dans
l'interface n'est pas une mesure de sécurité.

Le système doit empêcher la désactivation ou suppression accidentelle du
dernier propriétaire actif.

### 4.2 Clients invités

Un visiteur doit pouvoir commander sans créer de compte.

Parcours minimal : 1. consulter le menu ; 2. sélectionner les produits
et options ; 3. renseigner son nom et son numéro de téléphone ; 4.
choisir livraison ou retrait ; 5. renseigner les informations
nécessaires ; 6. vérifier le récapitulatif ; 7. confirmer la commande ;
8. recevoir une référence et un moyen sécurisé de suivi.

Une commande invitée est associée à des coordonnées de contact, mais ne
doit pas provoquer la création artificielle d'un compte client
authentifié.

### 4.3 Clients authentifiés

La création d'un compte client est facultative. Un client connecté
pourra, selon les fonctionnalités livrées : - consulter et modifier les
informations autorisées de son profil ; - retrouver ses commandes
associées à son compte ; - consulter ses avantages de fidélité ; -
utiliser une récompense lorsqu'il remplit les conditions.

Ne jamais associer automatiquement l'historique d'un invité à un compte
uniquement sur la base d'un numéro de téléphone. Une vérification
explicite est nécessaire.

## 5. Authentification et sécurité

### 5.1 Jetons

Utiliser : - un access token de courte durée ; - un refresh token de
durée plus longue et configurable.

Valeurs initiales proposées, à confirmer lors de l'implémentation : -
access token : 10 à 15 minutes ; - refresh token : 7 à 30 jours.

Le système doit prévoir : - renouvellement ; - rotation des refresh
tokens ; - révocation des sessions ; - détection de réutilisation d'un
refresh token déjà remplacé ; - déconnexion ; - gestion des erreurs
d'expiration.

Les refresh tokens persistés côté serveur doivent être protégés (par
exemple stockés sous forme de hash), et non conservés en clair.

Pour le web, utiliser des cookies `HttpOnly`, `Secure` en production et
une politique `SameSite` adaptée. Documenter la protection CSRF lorsque
le mécanisme de cookies l'exige.

Pour Flutter, utiliser un stockage sécurisé fourni par le système
d'exploitation via une bibliothèque maintenue. Ne pas stocker les
secrets dans de simples préférences.

### 5.2 Mots de passe

Utiliser Argon2id avec des paramètres adaptés à l'environnement. Les
mots de passe ne doivent jamais être enregistrés en clair, journalisés
ou transmis par WhatsApp.

Prévoir une limitation des tentatives de connexion, notamment via Redis,
ainsi qu'une politique de réponse qui ne révèle pas inutilement si un
compte existe.

### 5.3 Sécurité générale

-   Valider les entrées côté serveur.
-   Vérifier l'autorisation sur chaque opération protégée.
-   Ne jamais faire confiance aux prix ou totaux envoyés par le
    navigateur.
-   Protéger les secrets dans les variables d'environnement.
-   Ne jamais committer de vrais secrets.
-   Ne pas exposer de données personnelles dans les logs.
-   Appliquer des limites de taille et de fréquence aux endpoints
    sensibles.
-   Utiliser HTTPS en production.
-   Prévoir des sauvegardes et une procédure de restauration testée.

## 6. Catalogue et menu

Le menu est administrable par les personnes autorisées.

Fonctionnalités : - catégories ; - produits/plats ; - description ; -
prix ; - images ; - options, variantes et suppléments ; - disponibilité
; - activation/désactivation ; - ordre d'affichage.

Les changements de disponibilité doivent être reflétés sur le site
public après invalidation ou expiration du cache.

Les prix et la disponibilité sont recalculés ou vérifiés côté backend au
moment de la validation d'une commande.

## 7. Commandes

### 7.1 Panier

Le panier permet : - ajouter et retirer des produits ; - modifier les
quantités ; - sélectionner les options ; - afficher un récapitulatif ; -
calculer un total indicatif.

Le backend recalcule toujours le prix à partir des données fiables du
catalogue. Il refuse les quantités invalides, options incompatibles et
produits indisponibles.

### 7.2 Cycle de vie

Définir une machine à états explicite (ensemble des états et transitions
autorisées). Les états exacts seront proposés au LOT 0 puis validés
avant implémentation.

Le backend doit refuser les transitions illégales. Chaque changement
important conserve au minimum l'auteur, la date, l'ancien état, le
nouvel état et, si nécessaire, un motif.

### 7.3 Fiabilité

Prévoir des mécanismes d'idempotence pour éviter qu'une requête répétée
crée plusieurs commandes ou enregistrements de paiement.

Les lignes de commande conservent un instantané des informations
commerciales au moment de l'achat : nom du produit, prix appliqué,
options, quantité et autres éléments nécessaires à la compréhension
historique. Une modification future du menu ne doit pas réécrire les
anciennes commandes.

## 8. Paiements et caisse

Une commande et un paiement sont deux objets distincts.

Le système doit pouvoir représenter les états non payé, partiellement
payé, payé, remboursé ou autre état justifié par les règles retenues.

Fonctionnalités envisagées : - enregistrement d'un paiement ; - montant
; - moyen de paiement ; - date ; - auteur ou origine de l'opération ; -
référence externe si disponible ; - historique des paiements et
remboursements.

Ne pas annoncer une intégration Mobile Money comme fonctionnelle tant
qu'un fournisseur réel, ses API et ses tests n'ont pas été intégrés. Une
saisie manuelle doit être clairement distinguée d'une confirmation
automatique par un prestataire.

Les opérations financières doivent être protégées contre les doubles
traitements et conserver une trace d'audit.

## 9. Livraison et retrait

Prévoir : - mode de réception : livraison ou retrait ; - coordonnées
nécessaires ; - adresse et instructions si livraison ; - frais éventuels
configurables ; - livreur assigné si applicable ; - état de livraison
; - historique des changements.

Le système doit fonctionner avec un seul livreur, plusieurs livreurs ou
le propriétaire lui-même. Ne pas imposer une organisation d'équipe qui
n'existe pas.

## 10. Application mobile Flutter

L'application est l'outil opérationnel du propriétaire et du personnel.

Écrans et capacités à prévoir progressivement : - connexion et
déconnexion ; - tableau de bord opérationnel ; - liste et détail des
commandes ; - préparation ; - paiements et caisse ; - livraisons ; -
catalogue et disponibilité ; - fiches clients ; - historique ; -
invendus et pertes ; - paramètres autorisés.

L'interface doit être utilisable rapidement, lisible sur téléphone et
adaptée à une utilisation quotidienne. Les erreurs réseau, états de
chargement et actions réussies doivent être visibles.

Riverpod est la solution de gestion d'état retenue. Ne pas ajouter BLoC
au même projet sans justification explicite et validation du changement.

## 11. Site web public

Pages et parcours prévus : - accueil et présentation ; - menu et
catégories ; - détail d'un produit ; - panier ; - validation de commande
; - confirmation ; - suivi sécurisé ; - création/connexion facultative
d'un compte client ; - profil et fidélité lorsque livrés.

Le site doit être responsive, accessible et performant sur des
connexions mobiles variables.

Les données commerciales réelles (horaires, coordonnées, menu, prix,
zones de livraison) ne doivent pas être inventées. Utiliser des
placeholders clairement identifiés tant qu'elles ne sont pas fournies.

## 12. Fidélité

Le programme de fidélité est réservé aux clients authentifiés.

Il doit être configurable, mais ses règles commerciales définitives
restent à confirmer avec le restaurant.

Paramètres potentiels : - nombre de commandes qualifiantes ; - montant
minimal ; - type et valeur de la récompense ; - expiration ; -
conditions d'utilisation ; - limites d'utilisation.

Une commande annulée ou non qualifiante ne doit pas générer de
récompense. Les règles de qualification doivent être explicites et
testées.

Prévoir un historique append-only des mouvements (les événements sont
ajoutés plutôt que modifiés silencieusement). Toute correction doit
produire un mouvement compensatoire traçable.

Le programme doit être conçu sans inventer de seuil ou de pourcentage.
Les commandes invitées ne comptent pas automatiquement ; une association
vérifiée à un compte est nécessaire avant toute attribution.

## 13. WhatsApp et communication

### Première version

Privilégier les fonctionnalités simples : - bouton de contact ; - lien
WhatsApp avec message prérempli ; - partage manuel d'informations de
commande ; - saisie dans l'application des commandes reçues par WhatsApp
ou téléphone.

Une commande reçue dans une conversation doit pouvoir être enregistrée
dans le système pour être suivie comme les autres.

### Évolution éventuelle

L'intégration WhatsApp Business Cloud API pourra être étudiée
ultérieurement. Ne pas simuler une intégration officielle avec un simple
lien. Les notifications automatiques ne seront annoncées comme
opérationnelles qu'après intégration et tests réels.

## 14. Invendus et pertes

Prévoir une saisie simple : - produit concerné ; - quantité ; - date ; -
motif ; - personne ayant enregistré l'opération.

Un système complet de stock, recettes, coûts matière ou prévision de
production n'est pas imposé dans la première version. Il ne sera ajouté
que si un besoin réel est confirmé.

## 15. Modèle de données initial à étudier

Entités candidates : - `StaffUser` ; - `Role` / `Permission` ; -
`Customer` ; - `CustomerAccount` ou mécanisme équivalent ; - `Category`
; - `Product` ; - `ProductOption` ; - `Order` ; - `OrderItem` ; -
`OrderStatusHistory` ; - `Payment` ; - `Delivery` ; - `LoyaltyRule` ; -
`LoyaltyTransaction` ; - `WasteRecord` ; - `AuditLog` ; -
`RefreshSession` ou équivalent.

Cette liste n'est pas un schéma définitif. L'agent doit examiner les
cardinalités, contraintes, règles de suppression, index et besoins
d'historisation avant de créer les migrations.

Ne pas créer de tables uniquement pour donner une impression de
sophistication. Chaque entité doit avoir une responsabilité métier
claire.

## 16. Gestion de l'état des interfaces

### Web

-   `useState` / hooks React : état local d'interface.
-   Zustand : état global côté client, par exemple panier et
    préférences.
-   TanStack Query : données serveur, cache, synchronisation et
    invalidation.
-   React Hook Form et Zod peuvent être utilisés pour les formulaires et
    validations.

Ne pas recopier toutes les données du backend dans Zustand. Ne pas
ajouter Redux Toolkit en parallèle sans raison démontrée.

Redux Toolkit pourra être étudié dans un exercice séparé, mais n'est pas
une dépendance de l'application à ce stade.

### Flutter

Utiliser Riverpod pour l'état et l'injection de dépendances. Garder
séparés les widgets, modèles, services API et règles de présentation.

## 17. Qualité, tests et exploitation

Prévoir : - tests unitaires des règles métier ; - tests d'intégration
avec PostgreSQL et Redis lorsque concernés ; - tests API ; - tests des
permissions ; - tests des transitions de commande ; - tests des
paiements et de l'idempotence ; - tests du programme de fidélité ; -
tests des cas d'échec ; - vérifications de formatage, lint et typage.

Les tests ne doivent pas dépendre de données de production. Les
migrations doivent être testées sur une base de test propre.

La documentation doit inclure : - instructions d'installation Linux ; -
démarrage Docker Compose ; - variables d'environnement requises ; -
migrations et réinitialisation de l'environnement de développement ; -
tests ; - documentation API ; - architecture et décisions techniques ; -
procédure de sauvegarde/restauration.

## 18. Contraintes matérielles

Le poste de développement dispose de ressources limitées. L'agent doit
: - limiter les services simultanés ; - éviter les outils ou processus
lourds non nécessaires ; - ne pas exiger l'émulateur Android ; -
privilégier le test sur téléphone Android physique ; - fournir des
commandes adaptées à Linux ; - éviter les dépendances superflues.

## 19. Identité visuelle

L'interface doit refléter l'identité réelle du restaurant, et non un
tableau de bord SaaS générique.

Priorités du site : - identité visuelle cohérente ; - photographies
pertinentes ; - menu lisible ; - commande rapide ; - conception
mobile-first ; - contrastes et typographie soignés.

Priorités de l'application : - efficacité opérationnelle ; - lisibilité
; - actions principales accessibles ; - navigation simple ; - états de
chargement, succès et erreur explicites.

Le logo, les couleurs, les photos et les contenus réels seront fournis
ou confirmés par le restaurant. Ne pas les inventer.

## 20. Découpage prévisionnel

### LOT 0 --- Audit et architecture

-   examiner le dépôt et l'environnement ;
-   identifier ce qui existe réellement ;
-   relever les versions et dépendances ;
-   définir les modules et limites ;
-   proposer le modèle de données ;
-   proposer les contrats API ;
-   identifier les risques et décisions manquantes ;
-   produire un plan de lots et critères d'acceptation.

**Aucune implémentation massive à ce stade.**

### LOT 1 --- Fondation

-   backend Fastify ;
-   PostgreSQL et Prisma ;
-   Redis ;
-   Docker Compose ;
-   configuration ;
-   gestion des erreurs ;
-   validation ;
-   logs ;
-   premiers tests.

### LOT 2 --- Authentification et permissions

-   comptes du personnel ;
-   Argon2id ;
-   access/refresh tokens ;
-   rotation et révocation ;
-   sessions ;
-   rôles et permissions ;
-   tests.

### LOT 3 --- Catalogue et site public

-   catégories et produits ;
-   options ;
-   disponibilité ;
-   API du menu ;
-   pages publiques.

### LOT 4 --- Commandes

-   panier ;
-   commande invitée ;
-   comptes clients facultatifs ;
-   calcul serveur ;
-   suivi sécurisé ;
-   historique ;
-   idempotence.

### LOT 5 --- Application Flutter

-   structure ;
-   connexion ;
-   stockage sécurisé ;
-   Riverpod ;
-   client API ;
-   tableau de bord ;
-   commandes.

### LOT 6 --- Opérations

-   préparation ;
-   paiements ;
-   caisse ;
-   livraisons ;
-   clients ;
-   historique ;
-   pertes et invendus.

### LOT 7 --- Fidélité et communication

-   règles de fidélité ;
-   mouvements et récompenses ;
-   WhatsApp ;
-   saisie des commandes externes.

### LOT 8 --- Stabilisation et déploiement

-   tests complets ;
-   sécurité ;
-   sauvegardes/restauration ;
-   optimisation ;
-   configuration de production ;
-   documentation finale.

L'ordre pourra être ajusté uniquement si une dépendance technique ou un
risque démontré le nécessite. Tout changement doit être documenté.

## 21. Informations commerciales à confirmer

Avant la mise en production, confirmer : - orthographe officielle du nom
; - logo et identité visuelle ; - adresse et coordonnées ; - horaires
; - menu et prix ; - zones et frais de livraison ; - moyens de paiement
; - règles de fidélité ; - composition de l'équipe ; - procédures de
préparation et de livraison.

Les informations manquantes ne doivent pas être fabriquées. Elles ne
bloquent pas les travaux techniques qui peuvent avancer sans elles.

## 22. Définition générale de réussite

Le produit sera considéré comme fonctionnel lorsque : 1. un client peut
consulter le menu ; 2. il peut passer une commande en tant qu'invité ;
3. le backend enregistre une commande cohérente ; 4. le personnel la
retrouve dans Flutter ; 5. le personnel peut la traiter selon les
transitions autorisées ; 6. le paiement et la livraison sont suivis
correctement ; 7. le client peut consulter un statut sans accéder aux
données d'autrui ; 8. les opérations sont historisées ; 9. les tests
critiques passent ; 10. les données peuvent être sauvegardées et
restaurées.

**Instruction finale :** commencer par le LOT 0. Ne pas coder l'ensemble
du produit avant l'audit, la proposition d'architecture et la validation
des décisions structurantes.
