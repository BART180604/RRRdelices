# PROJECT_STATUS.md --- État du projet

> Fichier de reprise entre sessions. Il décrit l'état observé du dépôt,
> pas l'état souhaité.\
> L'agent doit le mettre à jour à la fin de chaque lot ou changement
> significatif.

## 1. Informations générales

-   **Projet :** Triple R Délices
-   **Statut :** backend LOT 4 + LOT 6 implémenté et vérifié (endpoints actifs sur `localhost:3002`), en attente de validation propriétaire ; LOT 3 et LOT 7 (écrans/mockups) restent à la charge du propriétaire.
-   **Lot en cours :** LOT 4 + LOT 6 (backend) --- implémenté, non committé
-   **Dernière mise à jour :** 27 décembre 2026
-   **Branche Git :** `lot-2-auth-otp-jwt`
-   **Commit de référence :** `9a44aae` (dernier commit de la branche ; changements LOT 4/6 non committés)

## 2. État réel

  Élément               État                  Preuve / remarque
  --------------------- --------------------- ----------------------------------------------
  Frontend Next.js      Auth OTP branchée    Parcours login/register relié au backend ; menu, `track` et `orders` encore statiques (`src/data/menu.ts`) ; TanStack Query absent de `package.json`
  Application Flutter   Absente               Aucun fichier Flutter présent
  Backend Fastify       LOT 4 + LOT 6 actifs  Socle + commandes/idempotence/suivi/paiements/livraisons ; catalogue et zones vides (0 ligne semée)
  PostgreSQL            Configuré             3 migrations appliquées (`RestaurantConfig`, auth, `20261227194137_orders_payments`)
  Prisma                Configuré             Schéma + migration SQL versionnée ; dérive intentionnelle : FK composite `(origin_payment_id, order_id)` en SQL personnalisé
  Redis                 Dégradé facultatif    Connexion paresseuse, healthcheck non bloquant
  Docker Compose        Vérifié               PostgreSQL, Redis et backend reconstruits et sains (`localhost:3002` répond `201` à `/guest-session/init`)
  Tests                 Vérifiés 27/12        Backend : 15 tests unitaires + 25 tests d'intégration (sérialisés, `fileParallelism: false`) ; frontend : lint/build réussis
  Fichier `.env` local  Créé (non committé)   Copie de `.env.example` à la racine, nécessaire à `npm run test:integration`, ignoré par Git
  Git                   Branche LOT 2         `lot-2-auth-otp-jwt` ; 5 commits ; changements LOT 4/6 non committés ; remote `origin` configuré
  Skills                Partiellement fourni  `agents/skills/audit-site-7-regles` présent, non actif dans la session ; 8 skills externes : audit initial non revérifié sur disque
  Références            7 fichiers JPEG       `references/` : provenance, droits et usage à confirmer
  Documentation LOT 0   Validée               LOT 0 validé par le propriétaire

Ne pas remplacer « Non audité » par « Terminé » sans preuve.
Le LOT 1 est implémenté sans module métier ni endpoint métier.
Les endpoints LOT 4/6 sont actifs mais ne peuvent créer de commande réelle tant que le
catalogue et les zones de livraison ne sont pas renseignés par le propriétaire.

## 3. Lots

  Lot                                         Statut             Résultat / référence
  ------------------------------------------- ------------------ ----------------------
  LOT 0 --- Audit et architecture             Validé par le propriétaire
  LOT 1 --- Fondation technique               Implémenté et vérifié
  LOT 2 --- Authentification et permissions   Revu (bug corrigé, tests ajoutés) ; validation propriétaire À CONFIRMER
  LOT 3 --- Catalogue et site public          Organisé dans `docs/architecture/LOT_3_TODO.md`, non commencé
  LOT 4 --- Commandes                         Implémenté et vérifié ; validation propriétaire À CONFIRMER (`docs/architecture/LOT_4_6_TODO.md`)
  LOT 5 --- Application Flutter               Non commencé       
  LOT 6 --- Opérations                        Implémenté et vérifié ; validation propriétaire À CONFIRMER (`docs/architecture/LOT_4_6_TODO.md`)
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
  - **SMTP réel non configuré** --- gravité : haute pour la production ---
    le backend accepte `SMTP_URL`/`SMTP_FROM`, mais aucun fournisseur réel
    n'a été testé ; impact : les OTP ne peuvent pas être livrés en production ;
    action : fournir un fournisseur SMTP réel et tester la livraison.
  - **Catalogue et zones vides** --- gravité : bloquante pour la mise en service ---
    aucune ligne commerciale n'a été semée ; `POST /orders` renvoie
    `422 PRODUCT_UNAVAILABLE` tant que le propriétaire n'a pas renseigné
    produits/prix/zones ; impact : endpoints prêts mais aucune commande réelle
    possible ; action : saisir les données réelles sans les inventer.
  - **Cookie invité `Secure`** --- gravité : moyenne en local HTTP --- le navigateur
    n'envoie pas `__Host-guest_sid` hors HTTPS ; impact : la session invité doit
    être testée via HTTPS (ou `app.inject` en tests) ; action : prévoir HTTPS en
    préproduction/production.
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

**Action suivante :** validation propriétaire du backend LOT 4 + LOT 6, puis
renseignement des données commerciales réelles (catalogue, prix, zones/frais,
preuves de paiement, règles d'états) avant brancher les écrans `track`/`orders`
au backend. Les changements LOT 4/6 restent **non committés** : ne pas committer
ni pusher sans instruction explicite.

La validation formelle du LOT 2 reste **À CONFIRMER** (revue effectuée :
15 tests unitaires + 11 tests d'intégration au vert, bug de révocation de
famille sur réutilisation du refresh corrigé).

L'inventaire des écrans frontend a été transmis au propriétaire pour la
création des maquettes (l'agent ne produit pas les maquettes).
