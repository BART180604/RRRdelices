# PROJECT_STATUS.md --- État du projet

> Fichier de reprise entre sessions. Il décrit l'état observé du dépôt,
> pas l'état souhaité.\
> L'agent doit le mettre à jour à la fin de chaque lot ou changement
> significatif.

## 1. Informations générales

-   **Projet :** Triple R Délices
-   **Statut :** LOT 0 validé par le propriétaire. LOT 1 implémenté et vérifié sur la branche `lot-1-fondation`, en attente de revue.
-   **Lot en cours :** LOT 1 --- Fondation technique
-   **Dernière mise à jour :** 26 décembre 2026
-   **Branche Git :** `lot-1-fondation`
-   **Commit de référence :** aucun commit existant

## 2. État réel

  Élément               État                  Preuve / remarque
  --------------------- --------------------- ----------------------------------------------
  Frontend Next.js      Fondations présentes  Frontend Next.js non suivi, fondations visuelles améliorées
  Application Flutter   Absente               Aucun fichier Flutter présent
  Backend Fastify       Implémenté            Socle Fastify/TS, erreurs, logs, CORS, rate-limit
  PostgreSQL            Configuré             Prisma + première migration `RestaurantConfig`
  Prisma                Configuré             Schéma et migration SQL versionnée
  Redis                 Dégradé facultatif    Connexion paresseuse, healthcheck non bloquant
  Docker Compose        Vérifié               PostgreSQL, Redis et backend démarrés
  Tests                 Vérifiés              Backend : 15 tests unitaires + 3 tests d'intégration ; frontend : lint/build réussis
  Git                   Initialisé            Branche `main`, aucun commit ; remote `origin` configuré (https://github.com/BART180604/RRRdelices.git), contenu distant non vérifié
  Skills                Partiellement fourni  `agents/skills/audit-site-7-regles` présent, non actif dans la session ; 8 skills externes : audit initial non revérifié sur disque
  Références            5 fichiers JPEG       `references/` : provenance, droits et usage à confirmer
  Documentation LOT 0   Validée               LOT 0 validé par le propriétaire

Ne pas remplacer « Non audité » par « Terminé » sans preuve.
Le LOT 1 est implémenté sans module métier ni endpoint métier.

## 3. Lots

  Lot                                         Statut             Résultat / référence
  ------------------------------------------- ------------------ ----------------------
  LOT 0 --- Audit et architecture             Validé par le propriétaire
  LOT 1 --- Fondation technique               Implémenté et vérifié
  LOT 2 --- Authentification et permissions   Non commencé       
  LOT 3 --- Catalogue et site public          Non commencé       
  LOT 4 --- Commandes                         Non commencé       
  LOT 5 --- Application Flutter               Non commencé       
  LOT 6 --- Opérations                        Non commencé       
  LOT 7 --- Fidélité et communication         Non commencé       
  LOT 8 --- Stabilisation et déploiement      Non commencé       

## 4. Décisions validées

-   Première version pour le Bénin ; **XOF** devise de référence, sans sous-unité dans les paiements courants ; fuseau métier initial **`Africa/Porto-Novo`**.
-   Produit pour un seul restaurant.
-   Next.js / React / TypeScript pour le web.
-   Flutter / Dart pour le mobile.
-   Fastify / TypeScript pour le backend.
-   PostgreSQL et Prisma pour la persistance.
-   Redis pour les usages temporaires justifiés.
-   JWT access + refresh avec rotation et révocation.
-   Argon2id pour les mots de passe.
-   Docker Compose ; Kubernetes hors périmètre.
-   Zustand + TanStack Query pour le web.
-   Riverpod pour Flutter.
-   Commande invitée autorisée.
-   Fidélité réservée aux clients authentifiés et éligibles.
-   WhatsApp comme canal de communication, jamais comme base de données.

Toute évolution de ces décisions suit la procédure de `AGENTS.md`.

**RECOMMANDATION non encore validées** (détail et classement complet dans
`docs/architecture/LOT_0_CORRECTIONS.md`, C1–C25) : montants `*_xof`
entiers `BIGINT` / `bigint` / chaîne JSON (`BigInt.parse()` Flutter) sans
système multi-devises ; `RestaurantConfig.id SMALLINT CHECK (id=1)` ;
`IdempotencyRecord` durable à transaction unique `(operation, actor_scope, key)`
avec identité invité `GuestOrderSession` (cookie `__Host-` opaque, pré-init
via `/guest-session/init`, **jamais le téléphone**) ;
`RefreshSession` à deux FK nullables + `CHECK` SQL et index RBAC justifiés ;
`Payment` ledger append-only + remboursements plafonnés + `PaymentStatus`
calculé ; distinction paiement manuel local vs fournisseur externe (non
intégré V1) ; `OrderTrackingToken` option B (hash seul, renvoi explicite, CSP
/ retrait fragment / pas de `localStorage`, pas de secret réversible, rotation
par coexistence de versions de clés, pas de ré-hachage) ;
invariant `PICKUP` ⟺ 0 `Delivery` / `DELIVERY` ⟺ 1 `Delivery` par triggers
`BEFORE` + contraintes différées et ordre `Order` → `Delivery` ;
Redis auxiliaire non bloquant (`/health/ready` : DB obligatoire, Redis facultatif) ;
LOT 1 minimal.

## 5. Décisions en attente

À confirmer avant développement métier : - orthographe publique
définitive du nom ; - identité visuelle et usage des 5 JPEG de
`references/` ; - menu et prix réels ; - moyens de paiement et preuves
de saisie manuelle ; - règles commerciales de fidélité ; - zones et
frais de livraison ; - identifiant et méthode d'auth du compte client ;
- mécanisme auth web (cookies + CSRF vs Bearer) ; - états et transitions
exactes des commandes et livraisons ; - annulation (`VOID` vs `REFUND`),
preuves de confirmation manuelle et de remboursement, surpaiement ; -
durée des tokens et rétention des sessions / `GuestOrderSession` (30 j
proposés, pré-init `/guest-session/init`) / `IdempotencyRecord` (≥ 72 h
proposés) / liens de suivi (30 j proposés) ; - `OrderTrackingToken` :
option A (AES-256-GCM) vs option B (hash seul + renvoi explicite,
recommandée) et politique de renvoi/transmission du lien, rotation HMAC
(coexistence de versions, pas de ré-hachage) ; - choix d'un fournisseur
de paiement externe (non retenu V1) et règles commerciales associées ;
- politique de conservation ; - liste définitive des skills frontend
à activer ; - usage des 5 JPEG de `references/`.

Ne pas laisser une décision en attente bloquer les travaux indépendants.

## 6. Problèmes et risques connus

  - **Contenu distant non vérifié** --- gravité : moyenne --- le remote
    `origin` est configuré vers https://github.com/BART180604/RRRdelices.git
    mais la branche locale `main` n'a aucun commit et le distant n'a pas
    été inspecté ; impact : aucune référence distante confirmée ; action :
    confirmer la branche et le contenu distant avant tout push.
  - **LOT 0 validé** --- le propriétaire a explicitement autorisé le
    démarrage du LOT 1 ; impact : la fondation peut être développée ;
    action : conserver les décisions validées et suivre la procédure de
    changement pour toute évolution.
  - **Dossier de référence mal placé** --- gravité : faible --- les
    documents sont sous `agents/`, pas à la racine ; impact :
    divergence avec la mission initiale ; action : ne pas déplacer
    silencieusement, décider de la structure finale.
  - **Skill non actif** --- gravité : faible --- `agents/skills` n’est pas
    un emplacement de découverte OpenCode ; impact : aucun skill
    annoncé automatiquement ; action : valider une configuration
    explicite ou déplacer sous `.agents/skills`.
  - **Frontend non suivi** --- gravité : moyenne --- les fondations Next.js
    sont présentes dans `frontend/` mais ne sont pas encore suivies par Git ;
    impact : elles peuvent être perdues ou non synchronisées ; action :
    valider et committer séparément avant le LOT 2.
  - **Risques structurants corrigés sur papier** --- gravité : haute si
    ignorés --- argent flottant/décimal forcé ou multi-devises
    prématuré, idempotence Redis seule ou clé sans périmètre d'acteur,
    réponse de session invitée perdue → duplication d'intention (C23),
    rotation HMAC par ré-hachage incorrect (C24), identité invité
    dérivée du téléphone (C19), `Payment.status` mutable et
    sur-remboursement (C21), fuite du token de suivi / secret
    réversible AES-256-GCM (C20), opération externe présentée comme
    réussie sans vérification (C25), `Delivery` fictive pour un retrait
    ou non verrouillée sous concurrence (C22), singleton `id='default'`,
    sessions sans FK, `Africa/Abidjan`, Redis bloquant le readiness ;
    impact : doublons, perte d'intégrité, fuite de secrets ou erreurs de
    lieu ; action : respecter `ARCHITECTURE.md`, `DATA_MODEL.md`,
    `API_CONTRACTS.md` et `LOT_0_CORRECTIONS.md` dès LOT 1/2/4/6, avec
    migrations SQL personnalisées relues et testées (dont tests
    concurrents Order/Delivery et remboursements).

## 7. Prochaine action

**Action suivante :** revoir le LOT 1 implémenté, puis démarrer le LOT 2
uniquement après validation de la fondation.

Ne pas commencer un lot ultérieur avant d'avoir obtenu la validation
nécessaire du LOT 1.
