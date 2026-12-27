# PLAN D'IMPLÉMENTATION — Triple R Délices (LOT 0, revue technique finale)

> Statut : **LOT 0 validé ; LOT 1 implémenté ; LOT 2 authentification OTP/JWT implémenté sur `lot-2-auth-otp-jwt`**.
> Date : 26 décembre 2026 (revue technique finale du LOT 0).  
> Règle : un lot = livrable vérifiable. Pas de lot suivant sans critères du lot courant satisfaits.  
> Cohérent avec `ARCHITECTURE.md`, `DATA_MODEL.md`, `API_CONTRACTS.md`, `FRONTEND_SKILLS_AUDIT.md`, `LOT_0_CORRECTIONS.md`.

## 0. Prérequis transverses (tous lots)

- Lire `agents/AGENTS.md`, `agents/CAHIER_DES_CHARGES.md`, `agents/PROJECT_STATUS.md` avant chaque session ; consulter `docs/decisions/` pour les décisions validées.
- Examiner `git status` avant toute modification ; travailler sur une branche de lot ; commits petits et cohérents (quand le propriétaire demandera de committer).
- Ne jamais committer `.env`/secrets ; fournir `.env.example` (valeurs factices) avec `DATABASE_URL`, `REDIS_URL`, `PORT`, `BUSINESS_TIMEZONE`, `REFRESH_TOKEN_SECRET`, `TRACKING_TOKEN_SECRET_V1` (rotation versionnée, **aucune clé de chiffrement réversible** en option B), `IDEMPOTENCY_SCOPE_SECRET` (HMAC du cookie invité).
- **Montants `*_xof`** : PostgreSQL `BIGINT`, TypeScript `bigint`, JSON chaîne entière (`"1500"` = 1 500 XOF), Flutter `String` → `BigInt.parse()` validé ; jamais `float`/`double`/`Number()` sur un montant ; **aucun système multi-devises en v1** (`currency_code = 'XOF'` informatif).
- Idempotence des opérations sensibles : **`IdempotencyRecord` PostgreSQL** à transaction unique (`operation`, `actor_scope`, `key`), jamais Redis seul ni `idem:` dans Redis ; identité invité `GuestOrderSession` (cookie `__Host-` opaque serveur, **jamais le téléphone**).
- Fuseau métier `Africa/Porto-Novo` configurable ; stockage UTC.
- Redis = **dépendance auxiliaire non bloquante** ; `/health/ready` distingue PostgreSQL obligatoire (`503` si absent) et Redis facultatif (`200 degraded`).
- Migrations versionnées ; SQL personnalisé (`CHECK`, triggers) relu et testé sur base de test ; jamais de `migrate reset` sur base non jetable (AGENTS §8).
- Chaque lot inclut : code + tests pertinents + doc mise à jour + mise à jour `agents/PROJECT_STATUS.md`.
- Vérification standard : lint, typecheck, tests, build ; signaler explicitement toute vérification non exécutée (AGENTS §10).

## LOT 0 — Audit, architecture et corrections (CETTE MISSION)
**Objectif** : auditer le dépôt réel, cadrer l'architecture et produire les documents de référence corrigés.
- **Tâches**
  - [x] Lire `AGENTS.md`, `CAHIER_DES_CHARGES.md`, `PROJECT_STATUS.md`.
  - [x] Auditer dépôt, Git, environnement, skills, `references/`.
  - [x] Réviser `ARCHITECTURE.md` et `DATA_MODEL.md` (entiers `*_xof` XOF, `RestaurantConfig` singleton `SMALLINT`, idempotence durable précise, ledger `Payment`, `OrderTrackingToken`, concurrence `Delivery`, index RBAC, `RefreshSession` FK-safe, `Africa/Porto-Novo`, UTC).
  - [x] Aligner `API_CONTRACTS.md` et `FRONTEND_SKILLS_AUDIT.md`.
  - [x] Réviser `IMPLEMENTATION_PLAN.md` (LOT 1 minimal, LOT 2/4/6 corrigés, tests concurrents).
  - [x] Produire / mettre à jour `LOT_0_CORRECTIONS.md` (C1–C11 + revue finale C12–C18, classement des décisions).
  - [x] Mettre à jour `agents/PROJECT_STATUS.md` **sans déclarer LOT 0 validé**.
- **Dépendances** : aucune.
- **Critères d'acceptation** : documents présents et cohérents entre eux, faits / recommandations / à confirmer distingués, aucune implémentation ni migration.
- **Vérifications** : inspection des fichiers + `git status`.
- **Risques** : décisions commerciales manquantes (normal) ; validation du propriétaire requise avant LOT 1.

## LOT 1 — Fondation technique minimale
**Objectif** : socle local exécutable et vérifiable, **sans modèle métier complet ni abstractions prématurées** (AGENTS §2/§3).
- **Tâches**
  1. Initialiser `backend/` : Fastify + TypeScript strict, structure `config/`, `plugins/`, `common/` (erreurs centralisées, utilitaire `*_xof` en `BigInt`, logs), `modules/` vide ou minimal.
  2. `docker-compose.yml` minimal : PostgreSQL, Redis, backend ; `.env.example` ; `README.md` de démarrage Linux.
  3. Validation de l'environnement au démarrage (fail fast) : `DATABASE_URL`, `REDIS_URL`, `PORT`, `BUSINESS_TIMEZONE` (`Africa/Porto-Novo`), secrets ; `currency_code` reste la constante informative `XOF` (pas de `CURRENCY_CODE` multi-devises).
  4. Plugins : Prisma, **Redis optionnel** (connexion paresseuse / dégradée sans faire échouer le démarrage), CORS strict, rate-limit de base dégradé, gestion centralisée des erreurs, logs JSON structurés (pino) avec `requestId` et redaction (mots de passe, `Authorization`, `X-Tracking-Token`, `raw_token`, `trackingUrl`, corps sensibles).
  5. Healthchecks `/health/live` et **`/health/ready` distinguant dépendances obligatoires et facultatives** : PostgreSQL absent → `503` ; Redis absent → `200` avec `{ "status": "degraded", "dependencies": { "postgres": "up", "redis": "down" } }`.
  6. **Première migration réellement nécessaire** : `RestaurantConfig` singleton minimal avec **`id SMALLINT PRIMARY KEY` + `CHECK (id = 1)`** (exception documentée à la convention UUID, garantie physique d'au plus une ligne) + `CHECK (currency_code = 'XOF')`, `timezone` (`Africa/Porto-Novo` initial, configurable), `currency_code`, `created_at`, `updated_at`. Aucune valeur commerciale inventée ; **aucune table métier** (`Order`, `Payment`, `RefreshSession`, `IdempotencyRecord`) à ce stade. Valide le pipeline Prisma Migrate + migration SQL personnalisée et fournit la configuration devise/fuseau.
  7. Scripts : `dev`, `test`, `lint`, `typecheck`, `build`, `migrate`.
  8. Tests d'intégration socle : `/health/live`, `/health/ready` avec PostgreSQL seul (`200 degraded`), sans PostgreSQL (`503`), connexion Redis, échec propre si variable d'environnement absente, vérification du `CHECK (id = 1)` (insertion `id = 2` ou seconde ligne `id = 1` rejetée) et `CHECK (currency_code = 'XOF')`.
- **Fichiers/modules** : `backend/*`, `docker-compose.yml`, `.env.example`, `README.md`.
- **Dépendances** : **validation explicite du LOT 0 révisé par le propriétaire**.
- **Critères d'acceptation** : `docker compose up` démarre ; `/health/ready` OK avec Redis opérationnel ou en mode dégradé ; migration s'applique sur base vierge de test ; lint/typecheck/tests/build passent ; aucun secret commité.
- **Risques** : épinglage des versions à faire au LOT 1 (Node 20.19.4 et Docker 29.2.1 observés) ; ressources machine limitées (3 services max).

## LOT 2 — Authentification & permissions (sessions et RBAC corrigés)
**Objectif** : accès staff sécurisé, sessions à intégrité référentielle réelle.
- **Statut** : implémenté pour revue ; SMTP réel à tester.
- **Tâches**
  1. Modèle : `StaffUser`, `Role`, `Permission`, `RolePermission`, `StaffUserRole`, **`RefreshSession` avec `staff_user_id` et `customer_account_id` nullables + `CHECK` SQL d'exclusivité** en migration personnalisée (jamais `subject_type`/`subject_id` sans FK) ; `replaced_by_id` auto-référence, `family_id` indexé, `UNIQUE(token_hash)`, `revoked_at`.
  2. **Index RBAC justifiés** : PK `(staff_user_id, role_id)` sur `StaffUserRole` et PK `(role_id, permission_id)` sur `RolePermission` pour le chemin chaud ; index `(role_id, staff_user_id)` sur `StaffUserRole` pour la garde dernier OWNER ; **pas d'index inverse sur `RolePermission` en v1**.
  3. Argon2id, politique mot de passe, login staff, rate-limit (Redis dégradé si indisponible), réponses neutres.
  4. JWT access court + refresh opaque stocké **uniquement hashé** (HMAC-SHA256) ; **rotation transactionnelle** (`revoked_at` + `replaced_by_id` + insertion même `family_id`) ; **révocation de toute la famille sur réutilisation** ; logout ; expiration ; purge selon rétention à confirmer.
  5. Pré-handler auth + RBAC `requirePermission` vérifiant les permissions côté serveur à chaque route protégée ; endpoints staff/users/roles.
  6. **Garde « dernier OWNER actif »** en transaction avec `SELECT ... FOR UPDATE` soutenu par l'index `(role_id, staff_user_id)`, non exprimable par simple `CHECK`.
  7. Audit des actions sensibles sans secrets/PII.
- **Dépendances** : LOT 1.
- **Critères d'acceptation** : login/refresh/logout fonctionnels ; aucune session orpheline possible (FK + CHECK en base) ; réutilisation de refresh → révocation famille ; dernier OWNER protégé ; aucun secret logué.
- **Tests** : auth succès/échec, contrainte CHECK (0 ou 2 FK rejetées), rotation, refresh réutilisé (révocation famille), permission manquante, dernier OWNER, tentative d'insertion de session sans compte existant (FK rejetée).

## LOT 3 — Catalogue & site public
**Objectif** : menu administrable + site public lisible (sans checkout complexe).
- **Tâches**
  1. `Category`, `Product`, `ProductOptionGroup`, `ProductOption` : prix entiers `BIGINT` **`base_price_xof` / `price_delta_xof`** (`CHECK >= 0`), **sans `currency_code` dupliqué ni échelle multi-devises**.
  2. API catalogue public + admin, cache Redis TTL court avec invalidation (accélérateur facultatif).
  3. Seed de démo **clairement marqué** (aucun prix/horaire réel inventé).
  4. `web/` Next.js App Router + TS strict, mobile-first, tokens couleur à partir d'assets réels quand fournis (sinon placeholders explicites), TanStack Query ; montants en chaînes entières `*_Xof` formatées à l'affichage.
  5. Pages accueil, menu/catégories, fiche produit ; accessibilité de base.
  6. Skills de **revue** uniquement (`regle-60-30-10`, `audit-site-7-regles`, `analyse-logo` si logo fourni), sans installation automatique (voir `FRONTEND_SKILLS_AUDIT.md`).
- **Dépendances** : LOT 1 ; LOT 2 pour admin catalogue.
- **Critères d'acceptation** : menu public alimenté par DB ; changement de disponibilité reflété ; responsive ; aucune information commerciale inventée.
- **Risques** : absence d'assets réels (`references/` à qualifier) ; ne pas sur-animer.

## LOT 4 — Commandes, idempotence durable, suivi et argent entier
**Objectif** : création de commande fiable et anti-doublon **durable**, base compte client, cohérence `Order`/`Delivery` sous concurrence.
- **Tâches**
  1. **`GuestOrderSession` + `IdempotencyRecord` durables** : `GuestOrderSession` (UUID serveur, `token_hash` HMAC d'un cookie opaque `__Host-guest_sid` `HttpOnly`/`Secure`/`SameSite=Strict`, `token_key_version`, `created_at`/`expires_at`/`last_seen_at`/`revoked_at`, TTL 30 j proposé, `Order.guest_session_id`) — **le téléphone n'est jamais une identité** ; `UNIQUE(operation, actor_scope, key)` avec `actor_scope = GUEST:<GuestOrderSession.id>` (ou `STAFF:<id>` / `CUSTOMER:<id>`), `request_hash` normalisé, `status` `IN_PROGRESS|SUCCEEDED` (`FAILED` uniquement pour récupération exceptionnelle), `response_json` redacté sans `trackingUrl`, `resource_id`, `completed_at` ; `INSERT ... ON CONFLICT DO NOTHING` + opération + `UPDATE SUCCEEDED` dans **une seule transaction** ; pas de statut `FAILED` ni de `409 IDEMPOTENCY_IN_PROGRESS` en chemin normal ; récupération exceptionnelle monitorée ; rétention ≥ 72 h et TTL session **À CONFIRMER**. Endpoint de pré-initialisation `POST /guest-session/init` (génération du cookie séparément de la commande, sans `Idempotency-Key`) pour éviter la duplication d'intention si la réponse HTTP contenant le cookie est perdue.
  2. Modèle : `Order`, `OrderItem`, `OrderItemOption`, `OrderStatusHistory`, `OrderTrackingToken`, `CustomerAccount` minimal, **`Delivery` à invariant d'existence garanti en base**.
  3. Calcul serveur en **`BigInt`** des champs `*_xof` (`total_xof = subtotal_xof + delivery_fee_xof - discount_xof`, `line_total_xof`, `price_delta_xof`) avec `CHECK` SQL ; instantanés ; aucun montant accepté du client.
  4. **Invariant `Order`/`Delivery` (7 cas, `DATA_MODEL.md` §3.13.1)** : `PICKUP` ⟺ **0 `Delivery`** ; `DELIVERY` ⟺ **exactement 1 `Delivery`** (`UNIQUE(order_id)` seul est insuffisant). Ordre de verrous uniforme **`Order` → `Delivery`** ; migration SQL versionnée avec triggers `BEFORE INSERT OR UPDATE ON Delivery` (verrou `Order FOR UPDATE`, rejet si `<> 'DELIVERY'`), `BEFORE UPDATE OF order_id ON Delivery` (réaffectation interdite), `BEFORE DELETE ON Delivery` (suppression physique ordinaire interdite), `BEFORE UPDATE OF fulfillment_mode ON Order` (rejet `DELIVERY` → `PICKUP` si `Delivery` existe), et **triggers de contrainte `DEFERRABLE INITIALLY DEFERRED`** sur `Order` et `Delivery` vérifiant au `COMMIT` le comptage exact ; aucun endpoint de mutation de `fulfillment_mode` ni de suppression `Delivery`.
  5. **`OrderTrackingToken` option B (invité uniquement, hash seul)** : `raw_token` 32 octets aléatoires, `token_hash = HMAC-SHA256(TRACKING_TOKEN_SECRET_V<n>, "tracking:"||raw_token)` (+ `UNIQUE`, `token_key_version`, **aucun `token_encrypted`**), `expires_at`/`revoked_at` (30 j proposés) ; `trackingUrl` par **fragment HTTPS** sur la création initiale uniquement, jamais dans `IdempotencyRecord.response_json`, logs ou `AuditLog` ; **rejeu idempotent sans `trackingUrl`** ; `POST /orders/:reference/tracking-link/resend` (session invité créatrice) génère un nouveau token sans révoquer les précédents ; rotation HMAC par coexistence de versions de clés (vérification avec `token_key_version` stockée, **pas de ré-hachage**) ; `GET /orders/:reference` par en-tête `X-Tracking-Token` seul (CORS Fastify, redaction pino) ; page `/suivi` avec **CSP stricte sans script tiers**, retrait du fragment via `history.replaceState` avant tout appel réseau, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, **pas de `localStorage`/`sessionStorage`/cookie** ; client authentifié via `/me/orders` + ownership.
  6. Machine à états `OrderStatus` validée avant implémentation (proposition `DATA_MODEL.md` §4), transitions vérifiées en transaction et historisées.
  7. Web : panier Zustand versionné, checkout, confirmation, suivi ; montants `*_Xof` en chaînes entières, `BigInt` côté calculs si besoin.
- **Dépendances** : LOT 2, LOT 3.
- **Critères d'acceptation** : double soumission (séquentielle et concurrente) ne crée qu'une commande ; deux invités avec le même téléphone isolés ; perte Redis sans effet fonctionnel ; aucun calcul flottant ; `PICKUP` ⟺ 0 `Delivery`, `DELIVERY` ⟺ 1 `Delivery` sur toute transaction commitée ; triggers différés et verrous rejettent toute incohérence concurrente ; suivi invité isolé et sans secret réversible ni fuite.
- **Tests d'intégration obligatoires** :
  - **identité invité / idempotence (C23)** : endpoint `POST /guest-session/init`, cookie `__Host-guest_sid` opaque, deux invités même téléphone → isolation, pré-initialisation puis commande, perte de la réponse d'init → nouvelle session orpheline sans duplication de commande, réessai même navigateur + même clé → 1 commande, expiration/révocation → pas de restitution croisée, idempotence concurrente, clé réutilisée, `actor_scope` différent, rollback, rejeu après crash post-`COMMIT` **sans `trackingUrl`**, absence de secret dans `response_json`/logs, perte Redis ;
  - **suivi option B** : rejeu sans `trackingUrl` ni nouvelle ligne, renvoi explicite → nouveau token actif sans invalider le précédent, révocation → `404` neutre, rotation HMAC versionnée, CSP `/suivi`, retrait du fragment, pas de `localStorage`/logs/`Referer` ;
  - **`Order`/`Delivery` — 7 cas** : (1) création `DELIVERY` sans `Delivery` → échec au `commit()`, (2) suppression de `Delivery` → `BEFORE DELETE` + filet différé, (3) `DELIVERY`→`PICKUP` → rejet, (4) `PICKUP`→`DELIVERY` sans `Delivery` atomique → échec au `commit()`, (5) deux créations concurrentes → 1 ligne, (6) course `UPDATE fulfillment_mode` vs écriture `Delivery` → jamais `PICKUP + Delivery`, (7) changement `order_id` → rejet ; `delivery_fee_xof = 0` en retrait ;
  - calcul `BigInt`, options incompatibles, contraintes SQL, transitions illégales, ownership.

## LOT 5 — Application Flutter (base opérationnelle)
**Objectif** : outil staff connecté aux commandes réelles.
- **Tâches**
  1. `mobile/` Flutter + Riverpod, structure `data/domain/presentation`, router, thème lisible.
  2. Client API unique avec intercepteur access/refresh (file d'attente sur refresh concurrent), `flutter_secure_storage`.
  3. Écrans : login, tableau de bord simple, liste/détail commande, changement de statut autorisé.
  4. États chargement / erreur / vide / succès ; montants `String` → validation → **`BigInt.parse()`** → calculs `BigInt`, jamais `double`.
  5. Config base URL par flavor simple ; test sur téléphone Android physique (pas d'émulateur exigé).
- **Dépendances** : LOT 2, LOT 4.
- **Critères d'acceptation** : login/refresh/logout ; commandes réelles visibles ; statut modifié selon transitions autorisées ; aucun token en clair.
- **Tests** : `flutter test` sur auth/client/mapping (dont conversion sécurisée `*_Xof`) ; test manuel physique à signaler.

## LOT 6 — Opérations : ledger financier append-only et livraison
**Objectif** : encaissement et livraison traçables, sans confondre les statuts.
- **Tâches**
  1. **`Payment` ledger append-only** : `kind` (`ATTEMPT|CONFIRMED|FAILED|VOID|REFUND`), `amount_xof` `BIGINT > 0` (XOF unique, sans sous-unité ni `currency_code` par ligne), `origin_payment_id`, `method`, `is_manual_confirmation`, auteur/preuve/`reason`, `UNIQUE (id, order_id)` + **FK composite** `(origin_payment_id, order_id)` empêchant tout rattachement inter-commandes, `UNIQUE` partiel `(origin_payment_id) WHERE kind IN ('CONFIRMED','FAILED','VOID')` (**un seul résultat terminal par `ATTEMPT`**), `CHECK`s de preuve et de traçabilité, triggers de cohérence d'origine et d'immutabilité (`UPDATE`/`DELETE` interdits). `ATTEMPT` créé d'abord, résultat terminal = nouvelle ligne de même montant ; correction = nouvelle ligne liée. Distinction V1 : **paiement manuel local uniquement** (`is_manual_confirmation = TRUE` + auteur + preuve) ; aucun fournisseur externe intégré (champs `provider`/`provider_reference`/`provider_evidence_json`/`provider_event_id` optionnels, non exploités V1). Aucune opération externe n'est présentée comme réussie sur la seule base d'une réponse non vérifiée.
  2. **Remboursements partiels multiples** : `REFUND.origin_payment_id` → `CONFIRMED` uniquement (hors index partiel terminal) ; plafond cumulé `0 < amount_xof <= origin.amount_xof - SUM(REFUND)` protégé par ordre de verrous `Order FOR UPDATE` → `Payment FOR UPDATE` jusqu'au `COMMIT` **et** trigger `BEFORE INSERT ON Payment WHEN NEW.kind='REFUND'` (sérialisation sous `READ COMMITTED` + écriture directe) ; `SUM(bigint)` en `numeric` / service en `BigInt` ; rejet → `ROLLBACK` complet ; `net_collected_xof = SUM(CONFIRMED) - SUM(REFUND)` sans double comptage.
  3. **`PaymentStatus` calculé à la lecture** par ordre de priorité (`DATA_MODEL.md` §4) ; aucune transition automatique de `OrderStatus` sans règle validée ; distinction **annulation de commande** (`Order.status`) / `FAILED` / `VOID` (avant confirmation) / `REFUND` (après confirmation).
  4. Enregistrement de paiement et remboursement protégés par `IdempotencyRecord` + transactions ; saisie manuelle explicitement marquée et distinguée d'une confirmation prestataire ; **`AuditLog` dans la même transaction que chaque `INSERT` dans `Payment`** (acteur, `order_id`, `payment_id`, `kind`, `amount_xof`, `origin_payment_id`, `reason`/preuve redactée).
  5. **`DeliveryStatus` dédié** (`PENDING → ASSIGNED → IN_TRANSIT → DELIVERED | FAILED`, `CANCELLED` selon règle validée), uniquement sur les lignes `Delivery` existantes ; assignation compatible 1 livreur / plusieurs / propriétaire.
  6. UI Flutter : préparation, encaissement, remboursement, livraison, historique ; `WasteRecord` ; `AuditLog` sur actions sensibles.
- **Dépendances** : LOT 5 (et LOT 4 pour `Order`/`Delivery`/`IdempotencyRecord`).
- **Critères d'acceptation** : paiement/remboursement sans doublon ni sur-remboursement (y compris concurrence) ; statuts `OrderStatus`, `PaymentStatus`, `DeliveryStatus` distincts et cohérents ; aucune `Delivery` créée pour un retrait ; ledger immuable ; permissions respectées ; audit complet.
- **Tests** : idempotence paiement/remboursement, création `ATTEMPT` + second résultat terminal rejeté (`409`), origine `REFUND` non-`CONFIRMED` ou inter-commande rejetée, plusieurs `REFUND` partiels avec plafond (ex. `1500` → `500` → `400` → reste `600`, `601` rejeté), **deux remboursements concurrents**, rollback complet sur rejet, `netCollectedXof` sans double comptage, dérivation `PaymentStatus` en `BigInt`, immuabilité `Payment`, séparation annulation/`FAILED`/`VOID`/`REFUND`, permissions par rôle, audit.

## LOT 7 — Fidélité & communication
**Objectif** : fidélité fiable + WhatsApp simple (canal, pas base de données).
- **Tâches**
  1. `LoyaltyAccount` / `LoyaltyTransaction` append-only ; mutations protégées par `IdempotencyRecord` + `UNIQUE(loyalty_account_id, order_id, type)`.
  2. Comptes authentifiés éligibles uniquement ; aucune commande invitée créditée automatiquement ; `REVERSE` compensatoire sur annulation ; seuils/récompenses **configurés uniquement après confirmation** (aucune règle inventée).
  3. Bouton WhatsApp + message prérempli + saisie manuelle traçable des commandes reçues par WhatsApp/téléphone (`source` dédiée, `Idempotency-Key`).
- **Dépendances** : LOT 4, LOT 6.
- **Critères d'acceptation** : aucun crédit pour invité/non-éligible/annulé ; double crédit impossible ; lien WhatsApp fonctionnel avec numéro configuré.
- **Risques** : règles commerciales non fournies (bloquant fonctionnel, pas technique).

## LOT 8 — Stabilisation & déploiement
**Objectif** : qualité, sécurité, sauvegarde, préparation mise en service.
- **Tâches**
  1. Durcissement sécurité (headers, CORS prod, secrets dont rotation `TRACKING_TOKEN_ENCRYPTION_KEY`, rate-limits, revue permissions et redaction logs/Referer/analytics).
  2. Sauvegarde/restauration PostgreSQL testée et documentée.
  3. Performance (N+1, cache menu, images, bundle web), revue skills d'audit sur contenu réel.
  4. Documentation finale : runbook, env, migrations (dont SQL personnalisé), backup, incidents.
  5. Vérification end-to-end des parcours critiques.
- **Dépendances** : lots précédents.
- **Critères d'acceptation** : checklist sécurité/backup OK ; tests critiques verts ; restauration exécutée sur environnement de test.

## Découpage en micro-tâches (recommandation d'exécution)
- 1 PR/tâche = 1 module ou 1 endpoint + ses tests + sa doc.
- Ordre interne LOT 1 : `docker-compose.yml` → squelette Fastify → config env → Prisma + migration `RestaurantConfig` (`SMALLINT id=1` + `CHECK`) → Redis optionnel → health (DB obligatoire / Redis dégradé) → tests.
- Ordre interne LOT 4 : `GuestOrderSession` + `IdempotencyRecord` → modèle `Order`/`Delivery` + migration SQL (triggers `BEFORE` et contraintes différées) + 7 tests → service calcul `BigInt` → création commande → `OrderTrackingToken` option B + renvoi explicite + CSP `/suivi` → UI panier/checkout.
- Toujours finir par : `git status`, tests exécutés, mise à jour `agents/PROJECT_STATUS.md`.

## Définition de « prêt à démarrer LOT 1 »
- [ ] Le propriétaire **valide explicitement le LOT 0 révisé** et `docs/architecture/LOT_0_CORRECTIONS.md`.
- [ ] Décisions `RECOMMANDATION` structurantes acceptées ou amendées (`*_xof` `BIGINT` XOF sans multi-devises, `RestaurantConfig.id SMALLINT CHECK (id=1)`, `IdempotencyRecord` à transaction unique avec `GuestOrderSession` (jamais téléphone), ledger `Payment` + `PaymentStatus` calculé, `OrderTrackingToken` option B (hash seul + renvoi explicite), `RefreshSession` 2 FK + CHECK et index RBAC, `Order`/`Delivery` à invariant d'existence par triggers différés, `/health/ready` DB obligatoire / Redis non bloquant, LOT 1 minimal).
- [ ] Décisions `À CONFIRMER` non bloquantes pour le LOT 1 identifiées comme telles (auth web/client, statuts exacts, règles commerciales, usage des 5 JPEG).
- [ ] Aucune implémentation, migration ou dépendance lancée avant cette validation.
