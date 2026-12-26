# ARCHITECTURE — Triple R Délices (LOT 0, revue technique finale)

> Statut : **LOT 0 validé par le propriétaire ; architecture de référence pour le LOT 1**.
> Date : 26 décembre 2026 (revue technique finale du LOT 0)  
> Sources : `agents/AGENTS.md`, `agents/CAHIER_DES_CHARGES.md`, `agents/PROJECT_STATUS.md`, inspection du dépôt.  
> Le classement `VALIDÉ / RECOMMANDATION / À CONFIRMER` est défini à la section 12.

---

## 1. Faits observés (audit du dépôt)

### 1.1 Arborescence et Git
- **Contenu réel (hors `.git`)** :
  - `agents/AGENTS.md`, `agents/CAHIER_DES_CHARGES.md`, `agents/PROJECT_STATUS.md`
  - `agents/skills/audit-site-7-regles/` (1 `SKILL.md` + 8 fichiers de référence)
  - `references/` : **5 fichiers JPEG** (`detail1.jpeg`, `detail2.jpeg`, `me.jpeg`, `WhatsApp Image 2026-12-26 at 10.37.57.jpeg`, `WhatsApp Image 2026-12-26 at 10.37.58.jpeg`). Le contenu visuel de ces images n'a pas été interprété : leur provenance et leur usage (logo, photo, identité) restent **à confirmer** ; elles ne doivent pas être utilisées comme données commerciales validées.
  - `docs/architecture/` : `ARCHITECTURE.md`, `DATA_MODEL.md`, `API_CONTRACTS.md`, `FRONTEND_SKILLS_AUDIT.md`, `IMPLEMENTATION_PLAN.md`, `LOT_0_CORRECTIONS.md` ; `docs/decisions/` (vide).
- **Aucun code applicatif** : pas de `backend/`, `web/`, `mobile/`, `docker-compose.yml`, `package.json`, `pubspec.yaml`, `prisma/`, `.env*`, ni tests.
- **Git** : branche `main`, **aucun commit** ; `git log` échoue (`exit 128`) ; remote `origin https://github.com/BART180604/RRRdelices.git` configuré (état distant non vérifié). Fichiers non suivis : `agents/`, `docs/`, `references/`.
- **Écart documentaire** : les trois documents de pilotage sont sous `agents/`, pas à la racine. Aucun déplacement silencieux effectué.

### 1.2 Environnement local (commandes `--version` réellement exécutées)
| Outil | Version observée |
|---|---|
| Node.js | v20.19.4 |
| npm / pnpm / yarn | 11.11.1 / 12.16.1 / 1.22.22 |
| Docker / Compose | 29.2.1 / v2.40.2-desktop.1 |
| Git | 2.53.0 |
| Flutter / Dart | 3.41.7 stable / 3.11.5 |
| `psql` (client) | 18.7 |
| `redis-server` | 8.0.5 |

Ces versions ne prouvent pas que PostgreSQL ou Redis sont démarrés. Les versions des dépendances applicatives (Fastify, Next.js, Prisma, etc.) ne sont pas encore fixées : elles seront épinglées au LOT 1.

### 1.3 Skills frontend (constat)
- Dans le dépôt : uniquement `agents/skills/audit-site-7-regles`.
- Le clone local `/tmp/alexdesigner007-skills-audit` observé lors de la première mission n'est **plus présent** lors de cette révision. Les conclusions sur les 8 skills externes reposent sur l'audit documentaire précédent (`docs/architecture/FRONTEND_SKILLS_AUDIT.md`) et le `SKILL.md` relu localement ; elles ne sont pas ré-vérifiées sur disque dans cette session. Voir `FRONTEND_SKILLS_AUDIT.md` pour les limites.

---

## 2. Principes non négociables (VALIDÉ — AGENTS.md / cahier des charges)

- **Faits explicites du propriétaire** : première version cible le **Bénin** ; devise de référence **XOF** (sans sous-unité dans les paiements courants) ; fuseau métier initial **`Africa/Porto-Novo`** ; un seul restaurant.
- **Un seul restaurant**, aucune multi-tenancy, aucun SaaS ni facturation d'abonnements. `RestaurantConfig` est un singleton de configuration, pas une entité multi-établissements.
- **Backend Fastify/TS = autorité unique** : règles métier, calcul des montants, permissions, transitions, fidélité. Web et Flutter ne dupliquent pas la logique métier.
- **PostgreSQL = source de vérité durable** ; **Redis = dépendance auxiliaire et facultative** (cache menu, rate-limit dégradé, coordination éphémère). Redis ne détient jamais l'unique trace d'une commande, d'un paiement, d'une session ou d'une opération idempotente. **Son indisponibilité ne bloque pas les opérations métier** (voir §7.3).
- REST JSON ; JWT access + refresh avec rotation et révocation ; Argon2id ; RBAC vérifié côté serveur.
- Web : Next.js/React/TS, Zustand (état client uniquement) + TanStack Query (données serveur). Mobile : Flutter/Dart + Riverpod + stockage sécurisé OS.
- Docker Compose local ; Kubernetes hors périmètre ; pas d'émulateur Android exigé.
- Commandes invitées autorisées ; fidélité réservée aux comptes authentifiés éligibles ; WhatsApp = canal de communication, jamais base de données.
- Aucune information commerciale inventée (prix, horaires, coordonnées, menu, moyens de paiement, règles de fidélité).

---

## 3. Vue d'ensemble (cible)

```
[Web Next.js]   [Flutter staff]   [WhatsApp : lien / saisie manuelle]
       \               |                    /
        \              |                   /
         +---- HTTPS / REST JSON (/api/v1) ----+
                         |
                  [Backend Fastify]
                 /       |        \
          [Prisma]    [Redis]   [pino / audit]
              |          |
         [PostgreSQL]  (facultatif : cache menu TTL,
                        rate-limit dégradé — jamais
                        source de vérité ni bloquant)
```

- Un seul backend sert le web et le mobile. Les commandes reçues par WhatsApp/téléphone sont **saisies manuellement** dans le système (traçables, `source` dédiée), sans simuler d'intégration Cloud API.
- Les photos de `references/` ne sont pas utilisées sans validation de leur contenu et des droits d'usage.

---

## 4. Structure de dépôt proposée (monorepo simple)

> Justification : un seul restaurant, petite équipe, démarrage simple avec un seul `docker compose`. Pas de microservices.

```
/
├── agents/                    # (existant) AGENTS, CAHIER_DES_CHARGES, PROJECT_STATUS, skill
├── references/                # (existant) fichiers JPEG à qualifier (usage à confirmer)
├── docs/
│   ├── architecture/          # LOT 0 : architecture, données, API, skills, plan, corrections
│   └── decisions/             # décisions validées par le propriétaire (ADR)
├── backend/                   # Fastify + TypeScript strict + Prisma
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/        # SQL généré + migrations SQL personnalisées documentées
│   │   └── seed.ts            # uniquement données de développement marquées démo
│   ├── src/
│   │   ├── app.ts / server.ts
│   │   ├── config/            # validation env (zod), constantes (XOF, fuseau)
│   │   ├── plugins/           # prisma, redis (optionnel), auth, cors, rate-limit, erreurs
│   │   ├── common/            # argent (*_xof, BigInt), erreurs, pagination, guards, idempotence
│   │   └── modules/           # <domaine>/{*.routes,*.schemas,*.service,*.repository,*.types}.ts
│   ├── tests/
│   ├── Dockerfile
│   └── package.json / tsconfig.json
├── web/                       # Next.js App Router + TS ; src/{app,components,features,lib,stores,hooks,styles}
├── mobile/                    # Flutter ; lib/{app,core,features,shared} ; test/ ; pubspec.yaml
├── docker-compose.yml         # postgres, redis, backend (+ web optionnel)
├── .env.example               # valeurs factices ; jamais de secrets réels
└── README.md
```

**Règles de séparation** :
- Contrôleur HTTP (`*.routes.ts`) : validation schéma + mapping ; **aucune règle métier**.
- Service (`*.service.ts`) : règles métier, transactions, autorisations métier ; ne connaît pas HTTP.
- Repository (`*.repository.ts`) : accès Prisma ; ne décide pas des règles.
- Dépendances inter-modules explicites (ex. `orders` interroge `catalog`) ; pas d'import croisé implicite.
- Argent : un seul utilitaire (`common/money.ts`) pour valider/parser/formater les montants `*_xof` en `BigInt`, aucun calcul en `number` flottant.

---

## 5. Modules backend (frontières)

| Module | Responsabilité | Ne fait PAS |
|---|---|---|
| `auth` | login/logout/refresh, sessions `RefreshSession` (hash, rotation, révocation, familles), Argon2id, rate-limit | profil métier, commandes |
| `users` | StaffUser, rôles/permissions, activation, garde "dernier OWNER actif" | auth, catalogue |
| `customers` | profils clients authentifiés, coordonnées, vérification/rattachement explicite | fidélité, auth |
| `catalog` | catégories, produits, groupes/options, disponibilité, prix `*_xof` entiers | calcul de commande |
| `orders` | création de commande (calcul serveur), machine à états, snapshots, `OrderTrackingToken` | encaissement réel fournisseur |
| `payments` | ledger append-only `Payment` (tentatives, confirmations, échecs, void, remboursements), preuves, idempotence | décider du prix, modifier l'état opérationnel sans règle explicite |
| `deliveries` | **uniquement** les commandes `fulfillment_mode=DELIVERY`, adresse, assignation, `DeliveryStatus` | créer une livraison fictive pour un retrait |
| `loyalty` | règles configurables, mouvements append-only, éligibilité, compensations | créditer un invité ou une commande annulée |
| `audit` | journal des actions sensibles (avant/après redactés) | logique métier |
| `notifications` | gabarits et liens WhatsApp préremplis, journal | être une base de données / simuler une API officielle |
| `config` | `RestaurantConfig` singleton (`SMALLINT id = 1`) : devise `XOF`, fuseau, horaires, zones/frais configurables | multi-établissement, multi-devises |

---

## 6. Décisions techniques structurantes (RECOMMANDATION)

### 6.1 Montants : `*_xof`, entiers `BIGINT`, sans multi-devises prématurée

**Constat / problème** : la version initiale hésitait entre `DECIMAL(12,2)` et « centimes » ; un `number`/float JavaScript provoque des erreurs d'arrondi, et une abstraction d'échelle multi-devises (`amount_minor_units` + table de devise) anticipe un besoin non validé pour une v1 monodevise au Bénin.

**RECOMMANDATION retenue (cohérente avec les 3 documents)** :
- **Nommage** : tout champ monétaire porte le suffixe **`_xof`** (ex. `base_price_xof`, `price_delta_xof`, `subtotal_xof`, `delivery_fee_xof`, `discount_xof`, `total_xof`, `amount_xof`, `line_total_xof`, `unit_price_xof`) ; en JSON, le suffixe **`Xof`** (`basePriceXof`, `subtotalXof`, `deliveryFeeXof`, `totalXof`, `amountXof`, ...).
- **Unité** : le XOF n'a **pas de sous-unité** dans notre contexte : `1` = 1 XOF. Aucun « centime » fictif, aucun `DECIMAL(12,2)`, aucun `float`/`double`, aucun `Number()` sur un montant.
- **Types** : PostgreSQL **`BIGINT`** (`Int` 32 bits plafonne à ~2,1 milliards d'unités, trop juste pour des cumuls/volumes même en XOF ; `BIGINT` ~9,2×10¹⁸ reste natif, exact et indexable) ; TypeScript **`bigint`** ; JSON **chaîne décimale entière** (`"1500"` = 1 500 XOF, car `BigInt` JS ne se sérialise pas nativement en JSON) ; Flutter **réception `String`**, validation `RegExp(r'^\d+$')`, conversion **explicite et sécurisée via `BigInt.parse()`**, calculs en `BigInt`, formatage « 1 500 XOF » à l'affichage uniquement — jamais `double`, jamais `int` sans vérification de borne.
- **Pas de système multi-devises prématuré** : `RestaurantConfig.currency_code` est une **constante informative `XOF`** protégée par `CHECK (currency_code = 'XOF')` ; aucune table d'échelle par devise, aucun `currency_code` dupliqué sur chaque ligne financière, aucune conversion ni addition entre devises. Une seconde devise exigera une décision séparée et une migration dédiée.
- **Calcul** : additions/soustractions/multiplications par quantité en `BigInt` ; `total_xof = subtotal_xof + delivery_fee_xof - discount_xof` vérifié en `BigInt` et par `CHECK` SQL. Aucun arrondi ni règle commerciale inventée.
- **Formatage** : uniquement à l'affichage (`1500` + `XOF` → « 1 500 XOF »), sans altérer la valeur stockée.

> **VALIDÉ** : `XOF` devise de référence de la v1 (Bénin, sans sous-unité). **À CONFIRMER** : configuration effective d'une devise unique active et éventuelle seconde devise dans une version ultérieure (hors périmètre v1).

### 6.2 Idempotence durable et précise (`IdempotencyRecord`)

**Constat / problème** : la version initiale mettait l'idempotence dans Redis ; une perte Redis ou une lecture incohérente pouvait provoquer un double traitement. Une description « deux requêtes voient `IN_PROGRESS` dans une seule transaction » est par ailleurs **impossible** sous `READ COMMITTED` avec une contrainte unique.

**RECOMMANDATION retenue** : PostgreSQL est la **seule** source de vérité ; Redis n'est pas utilisé pour l'idempotence. Voir `DATA_MODEL.md` §3.6 pour les 9 règles détaillées.

- **Périmètre d'une clé** : `UNIQUE (operation, actor_scope, key)`.
  - `actor_scope` est **toujours calculé côté serveur** (jamais lu du corps HTTP ni du téléphone) : `STAFF:<staff_user_id>`, `CUSTOMER:<customer_account_id>`, ou **`GUEST:<GuestOrderSession.id>`** pour un invité (`DATA_MODEL.md` §3.17). **Le téléphone n'est jamais une identité de sécurité** : identifiant aléatoire serveur (UUID) porté par un cookie opaque `__Host-guest_sid` (`HttpOnly`, `Secure`, `SameSite=Strict`), dont seul le HMAC (`token_hash`) est stocké en base. Deux invités avec le même téléphone ont deux sessions et deux `actor_scope` distincts ; un même navigateur qui réessaie avec la même `Idempotency-Key` retrouve le même `actor_scope` et reçoit la réponse idempotente, **sans secret de suivi** (`response_json` sans `trackingUrl`). Un `actor_scope` ou un `request_hash` différent pour une même clé → `409 IDEMPOTENCY_SCOPE_MISMATCH` / `409 IDEMPOTENCY_KEY_REUSED`, sans restitution.
  - `request_hash = SHA-256(JSON canonique(request))` : clés triées, téléphones normalisés, emails minuscules, absence ↔ `null`, ordre des options stabilisé ; exclus : `Idempotency-Key`, `X-Request-Id`, horodatages. Le payload de commande inclut nom + téléphone.
  - **Pré-initialisation de session invité** (C23) : le navigateur peut appeler `POST /guest-session/init` avant `POST /orders` pour obtenir le cookie `__Host-guest_sid` séparément. Si la réponse HTTP contenant le cookie est perdue, le navigateur n'a pas de session valide ; un nouveau `POST /orders` crée une nouvelle session (nouvel `actor_scope`) sans duplication de commande pour l'intention antérieure. Une fois le cookie conservé, une nouvelle tentative avec la même clé retrouve le même `actor_scope` et restitue la réponse idempotente.
- **Même clé, payload différent** → `409 IDEMPOTENCY_KEY_REUSED` : aucune écriture, **aucune restitution** de la réponse précédente.
- **Concurrence réelle (une seule transaction PostgreSQL, `READ COMMITTED`)** :
  - `BEGIN` → `INSERT ... ON CONFLICT (operation, actor_scope, key) DO NOTHING RETURNING id` **dans la même transaction** que l'opération métier → opération → `UPDATE ... SET status='SUCCEEDED', response_json=..., resource_id=..., completed_at=now()` → `COMMIT`. La réponse HTTP n'est envoyée qu'après `COMMIT`.
  - La seconde requête portant la même clé **attend** sur l'index unique : elle ne voit **jamais `IN_PROGRESS`**. Si la première committe, `INSERT` renvoie 0 ligne, puis un `SELECT` (nouvelle instruction) lit `SUCCEEDED` et restitue le résultat (ou `409` si hash différent). Si la première annule, la seconde insère et exécute normalement.
  - Il n'existe donc **aucun chemin concurrent normal** produisant `409 IDEMPOTENCY_IN_PROGRESS` ni `FAILED` : ces statuts/codes ne sont pas exposés par le flux nominal. `409 IDEMPOTENCY_IN_PROGRESS` ne peut survenir que par anomalie hors conception (ex. évolution future à deux transactions) → alerte + procédure de récupération (`DATA_MODEL.md` §3.6.1.8).
- **Rollback et arrêt brutal** : toute erreur (400/422/500) ou coupure de connexion provoque `ROLLBACK` de **toute** la transaction, **y compris la ligne `IN_PROGRESS`** : aucune trace partielle, réessai sûr avec la même clé. Si le processus meurt **après `COMMIT` mais avant la réponse HTTP**, la ligne `SUCCEEDED` existe : un réessai depuis la même session invité restitue le résultat sans doublon, **sans `trackingUrl`** ; le client obtient un lien par le renvoi explicite (§6.8).
- **Aucune fuite** : `response_json` est **redacté** et ne contient jamais `raw_token`, `trackingUrl`, mot de passe ni refresh token ; les logs et événements n'incluent ni le corps de requête ni ce secret.
- **Conservation** : **À CONFIRMER** ; proposition **72 h minimum** après `created_at`, purge par job au-delà, sans jamais toucher aux données métier (`Order`, `Payment`, `OrderStatusHistory`, `AuditLog` conservés).

### 6.3 Sessions : relation PostgreSQL réelle

**Constat / problème** : `subject_type + subject_id` ne permet pas de clé étrangère PostgreSQL vers deux tables ; l'intégrité référentielle n'était pas garantie par la base.

**Alternatives étudiées** :
1. **Table commune `RefreshSession` avec deux FK nullables** (`staff_user_id`, `customer_account_id`) + `CHECK` garantissant exactement une FK non nulle.
2. **Deux tables distinctes** (`StaffRefreshSession`, `CustomerRefreshSession`) avec FK dédiées.

**RECOMMANDATION retenue : option 1 (table commune à deux FK nullables)** — une seule logique de rotation/révocation/détection de réutilisation, une seule famille de sessions, pas de duplication de code ; la contrainte CHECK est simple à écrire en SQL et à tester. L'option 2 reste une alternative si les politiques de session divergent fortement plus tard.

Contraintes associées (à créer par **migration SQL personnalisée**, car non exprimables directement en `schema.prisma`) :
- `CHECK ((staff_user_id IS NOT NULL)::int + (customer_account_id IS NOT NULL)::int = 1)` : exactement un type de compte par session.
- `UNIQUE (token_hash)` ; `family_id` indexé ; `revoked_at`, `replaced_by_id` (auto-référence FK `SET NULL`) pour conserver l'historique des rotations.
- Le refresh token brut n'est jamais stocké ni journalisé : uniquement son hash (HMAC-SHA256 avec secret serveur).
- **Rotation** : en une transaction, `UPDATE` de la session présentée (`revoked_at = now()`, `replaced_by_id = nouvel_id`) + `INSERT` de la nouvelle session (même `family_id`). `revoked_at` sans `replaced_by_id` = logout ; avec `replaced_by_id` = rotation.
- **Détection de réutilisation** : présentation d'un `token_hash` déjà révoqué → révocation transactionnelle de **toutes** les sessions de `family_id` + `AuditLog` de sécurité **sans token** + `401`.
- Web : cookies `HttpOnly`, `Secure` en production, `SameSite` adapté + protection CSRF documentée ; mobile : `flutter_secure_storage`. Durées (access 10–15 min, refresh 7–30 j) et rétention **à confirmer**.

### 6.4 Fuseau horaire et dates

**RECOMMANDATION / CONTRAINTE DE LIEU** : fuseau horaire métier initial = **`Africa/Porto-Novo`** (Bénin), stocké dans `RestaurantConfig.timezone` et **configurable** (jamais codé en dur dans les calculs).

Distinction obligatoire :
1. **Stockage** : tous les `created_at`, `placed_at`, `expires_at`, etc. en **UTC** (`timestamptz` PostgreSQL) ; comparaisons/expirations en UTC.
2. **Fuseau métier** : `Africa/Porto-Novo` sert à interpréter les horaires d'ouverture, les journées opérationnelles et les regroupements quotidiens (caisse, pertes) ; lu depuis `RestaurantConfig`.
3. **Affichage** : le backend renvoie des timestamps ISO 8601 UTC + l'indication du fuseau métier actif ; le web et Flutter convertissent pour l'affichage à l'utilisateur. Les horaires saisis/restitués sont des heures locales du fuseau métier, explicitement libellées (« heure locale »).

> Ne pas utiliser `Africa/Abidjan` (erreur de la version initiale).

### 6.5 Commande et livraison : invariant d'existence sous concurrence

**RECOMMANDATION** : séparer strictement l'intention de la commande de son exécution, et **garantir l'invariant en base** (`DATA_MODEL.md` §3.13.1).
- `Order.fulfillment_mode` (`PICKUP` | `DELIVERY`) : choix du client, présent sur toute commande ; **non modifiable via l'API v1**.
- **Invariant sur toute transaction commitée** : `PICKUP` ⟺ **0 `Delivery`** ; `DELIVERY` ⟺ **exactement 1 `Delivery`**.
- Pour **`PICKUP`** : les informations utiles restent sur `Order`, `delivery_fee_xof = 0`, aucune ligne `Delivery`.
- Pour **`DELIVERY`** : une unique ligne `Delivery` porte l'adresse, la zone, les instructions, le livreur assigné et `DeliveryStatus` ; `delivery_fee_xof` reste figé sur `Order`.
- **Pourquoi `UNIQUE(order_id)` ne suffit pas** : il borne à au plus une ligne mais **n'impose pas l'existence** de la ligne pour `DELIVERY` (une commande `DELIVERY` sans `Delivery`, ou la suppression de la ligne unique, passeraient) et n'encadre pas `PICKUP` → 0.
- **Protection PostgreSQL (`DATA_MODEL.md` §3.13.1, migrations SQL versionnées)** :
  - **Ordre de verrous uniforme `Order` → `Delivery`** pour toute transaction touchant une `Delivery` (création, mise à jour, suppression exceptionnelle) : `SELECT ... FROM "Order" WHERE id = :order_id FOR UPDATE` en premier ; aucun chemin ne verrouille `Delivery` avant `Order` → pas de deadlock.
  - **Triggers `BEFORE` immédiats** : `BEFORE INSERT OR UPDATE ON Delivery` lit `Order.fulfillment_mode FOR UPDATE` et rejette si `<> 'DELIVERY'` ; `BEFORE UPDATE OF order_id ON Delivery` interdit le changement d'`order_id` en v1 ; `BEFORE DELETE ON Delivery` interdit la suppression physique ordinaire ; `BEFORE UPDATE OF fulfillment_mode ON Order` verrouille la `Delivery` existante et rejette `DELIVERY` → `PICKUP`.
  - **Triggers `CONSTRAINT ... DEFERRABLE INITIALLY DEFERRED`** sur `Order` et `Delivery` : au `COMMIT`, vérifient `COUNT(Delivery)` = 0 pour `PICKUP` et = 1 pour `DELIVERY`. Le contrôle différé est indispensable : un `AFTER INSERT` immédiat sur `Order` rejetterait le flux normal (`Order` puis `Delivery` dans la même transaction). Les verrous `Order` détenus jusqu'au `COMMIT` rendent le comptage stable sous concurrence ; Prisma `$transaction` (`READ COMMITTED`) traduit l'échec au `commit()` en `422 ORDER_DELIVERY_INVARIANT_VIOLATION`.
  - **Les 7 cas sont couverts et testés (LOT 4, §10)** : création `DELIVERY` sans `Delivery` (échec au `COMMIT`), suppression de `Delivery` (`BEFORE DELETE` + filet différé), `DELIVERY` → `PICKUP` (rejet), `PICKUP` → `DELIVERY` (rejet sans création atomique de la `Delivery`), deux créations concurrentes (1 ligne), course `UPDATE fulfillment_mode` vs écriture `Delivery` (jamais `PICKUP + Delivery`), changement de `order_id` (interdit + filet différé sur ancienne et nouvelle commande).

### 6.6 Statuts et ledger financier append-only

| Concept | Responsabilité | Règle |
|---|---|---|
| `OrderStatus` | État **opérationnel** de la commande | Machine à états explicite, validée côté serveur, historisée dans `OrderStatusHistory` (auteur, date, ancien/nouveau état, motif) |
| `PaymentStatus` | État **financier agrégé** (dérivé des `Payment`) | **RECOMMANDATION : calculé à la lecture** depuis les `Payment` (pas de colonne dénormalisée sur `Order`), par ordre de priorité déterministe |
| `Payment` | **Ledger append-only** : fait financier immuable | `kind` fixé à l'insertion (`ATTEMPT`, `CONFIRMED`, `FAILED`, `VOID`, `REFUND`), `amount_xof > 0`, `origin_payment_id`, preuve/origine, trigger interdisant `UPDATE`/`DELETE` |
| `DeliveryStatus` | État de la livraison, **uniquement si `Delivery` existe** | Machine à états dédiée, cohérente avec l'assignation |

**Déroulement et distinctions financières (obligatoires, `DATA_MODEL.md` §3.12.1)** :
- **Création d'un `ATTEMPT`** : `POST /admin/orders/:id/payments` insère une ligne `kind='ATTEMPT'`, `origin_payment_id=NULL`, `amount_xof > 0` (entier XOF `BIGINT`), `method`, auteur ; **non encaissée** et **jamais modifiée** par la suite (ledger immuable). Pour un montant différent, on crée un nouvel `ATTEMPT`.
- **Un seul résultat terminal par `ATTEMPT`** : `CONFIRMED`, `FAILED` ou `VOID` est une **nouvelle ligne** du même `order_id` avec `origin_payment_id → ATTEMPT.id` et `amount_xof` identique (vérifié par trigger). **L'index partiel `UNIQUE (origin_payment_id) WHERE kind IN ('CONFIRMED','FAILED','VOID')` porte sur la colonne de la ligne résultat** : il correspond exactement à la structure relationnelle (un `ATTEMPT` ne peut avoir qu'un résultat ; un second échoue `409 PAYMENT_TERMINAL_ALREADY_RECORDED`). Les `REFUND` pointent vers un `CONFIRMED`, sont **hors de cet index partiel** et restent multiples. Une **FK composite** `(origin_payment_id, order_id) → Payment(id, order_id)` interdit tout rattachement inter-commandes.
- **`CONFIRMED`** : encaissement effectif, **jamais sans preuve du mécanisme réel** (AGENTS §6.2 : v1 `is_manual_confirmation = TRUE` + `recorded_by_staff_user_id` + `evidence`, ou plus tard `provider_event_id` + `provider_reference` authentifiés ; `CHECK` dédié).
- **`FAILED`** : refus/échec de la tentative ; clôt l'`ATTEMPT`, **aucun encaissement**.
- **`VOID`** : annulation **avant confirmation** ; **aucun encaissement, aucun remboursement**.
- **`REFUND`** : restitution **après confirmation**, nouvelle ligne liée au `CONFIRMED` par `origin_payment_id`, avec auteur + motif ; **plusieurs remboursements partiels autorisés** ; la ligne `CONFIRMED` d'origine reste inchangée.
- **Montants et devise** : `amount_xof` `BIGINT > 0`, **aucun `currency_code` par ligne ni sous-unité** ; devise unique informative `RestaurantConfig.currency_code = 'XOF'` (`CHECK`).
- **Annulation vs échec vs void vs remboursement** : l'annulation opérationnelle (`Order.status = CANCELLED` + `OrderStatusHistory`) **ne modifie pas le ledger par elle-même** ; `VOID` (avant confirmation) et `REFUND` (après confirmation) sont des faits financiers distincts ; le choix selon le moment et les motifs relève de **règles commerciales À CONFIRMER** (aucun déclenchement automatique).
- **Anti-sur-remboursement (séquentiel et concurrent)** : ordre de verrous `Order FOR UPDATE` → `Payment FOR UPDATE` détenu jusqu'au `COMMIT` ; calcul en `BigInt` de `deja_rembourse = SUM(REFUND)` pour le `CONFIRMED` concerné (`SUM(bigint)` renvoie `numeric` sans débordement SQL) ; exigence `0 < amount_xof <= origin.amount_xof - deja_rembourse` ; **trigger `BEFORE INSERT ON Payment WHEN NEW.kind='REFUND'`** reprenant les verrous et le calcul (protection sous `READ COMMITTED` après attente + écriture SQL directe). Exemple : `1500` → `REFUND 500` → `REFUND 400` → reste `600`, `601` rejeté `422 REFUND_EXCEEDS_REMAINING`.
- **Échec d'un remboursement** : `422`/`409` → `ROLLBACK` complet (aucune ligne `Payment`, aucune `AuditLog`, `IN_PROGRESS` annulée, clé réessayable). En v1 la restitution réelle précède l'enregistrement de la preuve ; aucun état « remboursement en cours » mutable.
- **Net encaissé** : `net_collected_xof = SUM(amount_xof) FILTER (WHERE kind='CONFIRMED') - SUM(amount_xof) FILTER (WHERE kind='REFUND')` (en `BigInt`) ; `ATTEMPT`, `FAILED`, `VOID` contribuent `0` → `net >= 0`, **aucune double comptabilisation**. Dérivation complète de `PaymentStatus` dans `DATA_MODEL.md` §4.
- **Audit** : chaque `INSERT` dans `Payment` (y compris `ATTEMPT`, `REFUND`) et son `AuditLog` sont écrits **dans la même transaction** avec acteur, `order_id`, `payment_id`, `kind`, `amount_xof`, `origin_payment_id`, sans secrets ni PII superflus.
- Aucune transition automatique de `OrderStatus` déclenchée par `PaymentStatus` ; états/arcs définitifs et règles de remboursement **À CONFIRMER** avant implémentation.
- **Paiements fournisseur externe (C25)** : en V1, seuls les paiements manuels locaux sont intégrés. Aucun fournisseur externe n'est présumé actif. Une opération externe n'est jamais présentée comme réussie sur la seule base d'une réponse non vérifiée ; toute intégration future exigera : identifiants de référence du fournisseur (`provider`, `provider_reference`, `provider_event_id`), idempotence des appels externes, vérification authentifiée des webhooks, rapprochement périodique avec le fournisseur, et gestion des opérations au résultat inconnu (aucune ligne terminale écrite avant vérification).

### 6.7 Intégrité : quatre niveaux complémentaires

| Niveau | Ce qu'il protège | Exemples |
|---|---|---|
| **Validation applicative** (schémas Zod/TypeBox) | Format, types, bornes syntaxiques | `quantity >= 1`, téléphone valide, `Idempotency-Key` UUID v4, `*_xof` chaîne `^\d+$` |
| **Contraintes PostgreSQL** (FK, UNIQUE, CHECK, triggers SQL) | Intégrité même en cas de bug applicatif ou écriture directe | FK réelles ; `CHECK (RestaurantConfig.id = 1)` ; `UNIQUE(operation, actor_scope, key)` ; `CHECK` sessions ; `CHECK (total_xof = subtotal_xof + delivery_fee_xof - discount_xof)` ; triggers immutabilité `Payment`, plafond `REFUND`, cohérence `Delivery`↔`Order` |
| **Transactions** (`prisma.$transaction`) | Cohérence multi-écritures | création commande + lignes + snapshot + `IdempotencyRecord` ; rotation session ; remboursement avec verrouillage `Order` → `Payment` ; compensation fidélité |
| **Contrôles d'autorisation** (backend) | Qui peut faire quoi | RBAC par permission (index justifiés §7.2) ; ownership client sur `/me/orders` ; `OrderTrackingToken` pour suivi invité ; garde « dernier OWNER actif » |

**Limite explicite** : toutes les règles métier ne se réduisent pas à des `CHECK`. La garde « dernier OWNER actif », la disponibilité/compatibilité des options, les transitions légales et le plafond cumulé de remboursement exigent transaction + verrouillage (`SELECT ... FOR UPDATE` ou mise à jour conditionnelle `WHERE status = ...`) et contrôle applicatif. Les contraintes SQL personnalisées hors `schema.prisma` sont créées **uniquement par migration SQL versionnée**, relues et testées sur base de test (AGENTS §8).

### 6.8 Suivi invité : `OrderTrackingToken` — comparaison A vs B et protection navigateur

> **RECOMMANDATION retenue : option B** (hash seul + nouveau token sur renvoi explicite), à valider par le propriétaire. Périmètre : **commandes invitées uniquement** ; un client authentifié consulte `/me/orders` avec contrôle d'ownership, aucun token n'est émis pour ses commandes. **Le choix n'est pas motivé par la sophistication**, mais par la réduction de la surface de secret réversible et de la complexité d'exploitation pour un besoin qui ne l'exige pas.

#### Comparaison des deux options

| Critère | **A : AES-256-GCM `token_encrypted`, même lien sur rejeu** | **B : hash seul, nouveau token sur renvoi explicite (retenue)** |
|---|---|---|
| **Mécanisme** | `token_hash` (HMAC) + `token_encrypted` (AES-GCM, `TRACKING_TOKEN_ENCRYPTION_KEY`) déchiffré côté serveur pour reconstruire `trackingUrl` sur tout rejeu `SUCCEEDED` | `token_hash` (HMAC) seul ; `IdempotencyRecord.response_json` ne stocke aucun secret ; rejeu renvoie la réponse **sans `trackingUrl`** ; un bouton de **renvoi explicite** crée un nouveau token |
| **Sécurité / surface d'attaque** | La base contient un **secret réversible** : compromission de la base **+** clé AES → reconstruction de tous les liens actifs et non expirés. Un rejeu par un tiers ayant obtenu la même `Idempotency-Key` et la même session peut ressortir le lien. | **Aucun secret réversible en base** : compromission de la base seule ne permet pas de reconstruire un lien. Le rejeu idempotent ne génère ni ne divulgue de secret. Chaque renvoi crée une capability distincte, révocable indépendamment. |
| **Gestion des clés** | **2 secrets** à gérer, rotationner et protéger : `TRACKING_TOKEN_SECRET` (HMAC) + `TRACKING_TOKEN_ENCRYPTION_KEY` (AES-GCM), avec re-chiffrement des lignes existantes lors d'une rotation AES | **1 secret versionné** : `TRACKING_TOKEN_SECRET_V<n>` ; rotation par coexistence de versions de clés (vérification avec `token_key_version` stockée, pas de ré-hachage), sans invalider les liens existants |
| **Complexité** | Chiffrement/déchiffrement, IV/nonce unique, tag authentifié, accès restreint à la clé, rotation du chiffré, construction du `trackingUrl` à chaque réponse | Une seule fonction HMAC + une insertion en base sur renvoi ; pas de déchiffrement, pas de clé réversible ; `response_json` purement redacté |
| **UX** | Le lien initial est restitué automatiquement sur un rejeu réseau (pas de bouton supplémentaire), mais si le premier lien est perdu et la session expirée, il faut quand même un renvoi | Une action explicite « Renvoyer le lien de suivi » est nécessaire après perte du message/crash ; bouton simple, rate-limité, autorisé par `GuestOrderSession` ; **les liens déjà émis restent valides** (pas de régression pour le client) |
| **Verdict** | Justifiée seulement si l'on exige absolument la restitution du *même* lien sur rejeu sans action du client | **Retenue** : couvre le besoin réel avec moins de secrets, moins de code et une moindre surface de compromission |

#### Trois opérations distinctes (à ne pas confondre)
- **Rejeu idempotent** (`POST /orders`, mêmes `Idempotency-Key`, `actor_scope`, `request_hash`) : renvoie la réponse mémorisée **sans `trackingUrl`** (`trackingAvailable: true`), aucune écriture, **aucun nouveau token** ; après crash entre `COMMIT` et réponse HTTP, le client utilise le renvoi explicite.
- **Renvoi volontaire** (`POST /orders/:reference/tracking-link/resend` ; équivalent staff `POST /admin/orders/:id/tracking-link/resend`) : action explicite, rate-limitée et auditée, autorisée par la `GuestOrderSession` créatrice (`Order.guest_session_id`), le client authentifié propriétaire ou un staff habilité (permission **À CONFIRMER**). Génère un nouveau `raw_token`, une nouvelle ligne (hash seul), ne révoque pas les liens actifs précédents. La transmission automatique par WhatsApp n'est **pas présumée** (**À CONFIRMER**).
- **Régénération / révocation** : `revoked_at = now()` sur un token ou tous les tokens actifs de la commande + `AuditLog` sans secret + émission éventuelle d'un nouveau lien ; aucun lien révoqué ne fonctionne (`404` neutre), aucune suppression physique.

#### HMAC-SHA256 vs SHA-256 nu, et rotation
- `raw_token` = 32 octets aléatoires cryptographiques (`crypto.randomBytes(32)`, base64url, **256 bits d'entropie**), jamais dérivé de `reference_code`, du téléphone ou d'un identifiant séquentiel.
- **HMAC-SHA256 et non SHA-256 nu** : avec 256 bits aléatoires, SHA-256 seul est déjà résistant à la préimage ; le HMAC ajoute une **clé serveur** (`TRACKING_TOKEN_SECRET_V<n>`, domaine séparé par le préfixe `"tracking:"`). Ainsi une fuite **de la base seule** ne permet pas de tester hors ligne une valeur candidate ni de confirmer une correspondance, et la clé supporte une **rotation versionnée**. Limite assumée : si la base **et** le secret HMAC sont compromis, la protection retombe à celle du hash ; expiration et révocation restent les filets de sécurité.
- **Rotation** : génération avec la version courante ; vérification avec la version enregistrée (`token_key_version`) sur la ligne ; **pas de ré-hachage** (la valeur brute `raw_token` n'est pas conservée, impossible de recalculer avec une nouvelle clé) ; l'ancienne version est conservée jusqu'à expiration ou révocation de toutes les lignes qui l'utilisent. Procédure/fréquence **À CONFIRMER** (runbook LOT 8).

#### Vérification, durée et révocation
- Vérification : HMAC avec la version de la ligne → recherche `token_hash` → exiger `revoked_at IS NULL`, `expires_at > now()` et `reference_code` correspondant ; sinon `404` neutre (aucune fuite d'existence ni d'appartenance).
- Validité : proposition **30 jours** après l'émission de chaque token (**À CONFIRMER**), `expires_at` UTC ; `revoked_at` sans suppression de la ligne ni de l'historique.

#### Remise et protections navigateur (Next.js App Router + Fastify)
- `trackingUrl` renvoyé dans le **corps JSON HTTPS** avec le secret dans le **fragment** : `https://<web>/suivi/<referenceCode>#t=<raw_token>` ; le fragment n'est jamais transmis aux serveurs ni aux logs d'accès.
- **CSP stricte sur `/suivi`** : `default-src 'self' ; script-src 'self' (nonce ou 'strict-dynamic', sans 'unsafe-inline' ni 'unsafe-eval') ; connect-src 'self' <origin API> ; img-src 'self' data: ; style-src 'self' ; form-action 'none' ; base-uri 'none' ; frame-ancestors 'none' ; upgrade-insecure-requests`.
- **Aucun script tiers non maîtrisé** sur la page : ni analytics, ni tag, ni pixel, ni CDN JS externe, ni widget non épinglé.
- **Retrait du fragment après lecture** : Client Component lisant `window.location.hash` après hydratation, puis `history.replaceState(null, '', window.location.pathname + window.location.search)` **avant tout appel réseau** ; le token ne vit qu'en mémoire JS pour l'appel `GET /orders/:reference` avec l'en-tête `X-Tracking-Token` (jamais en query string).
- **Pas de persistance** : ni `localStorage`, ni `sessionStorage`, ni IndexedDB, ni cookie, ni cache HTTP (`Cache-Control: no-store` sur la page et la réponse API) ; `Referrer-Policy: no-referrer` + `<meta name="referrer" content="no-referrer">`.
- Fastify : CORS en liste blanche autorisant `X-Tracking-Token`, en-tête accepté **uniquement** (jamais query string), **redaction pino** ; interdiction absolue d'écrire `raw_token`, `token_hash`, `token_encrypted` ou `trackingUrl` dans les logs, `AuditLog`, `response_json`, cookies tiers ou événements analytiques.

---

## 7. Contrats transverses

### 7.1 Auth & sessions
- Access token JWT court (proposition : 15 min, **à confirmer**) ; contenu minimal `sub`, `type`, `iat`, `exp`, `jti` ; permissions lues côté serveur, **jamais acceptées depuis le client**.
- Refresh token opaque, hashé dans `RefreshSession`, rotation + révocation + révocation de famille sur réutilisation (§6.3).
- Web : cookies `HttpOnly` + `Secure` (prod) + `SameSite` + CSRF ; mobile : stockage sécurisé OS. Aucun token dans les logs.

### 7.2 RBAC et index justifiés
- `Role` → `RolePermission` → `Permission` (codes stables ex. `orders:status:update`, `payments:refund`) ; `StaffUserRole` permet le cumul des rôles pour une même personne (cahier des charges §4.1).
- Rôles initiaux : `OWNER`, `MANAGER`, `CASHIER`, `COOK`, `DELIVERY` ; permissions vérifiées sur chaque route protégée.
- **Index** (`DATA_MODEL.md` §3.3) : `PK(staff_user_id, role_id)` sur `StaffUserRole` et `PK(role_id, permission_id)` sur `RolePermission` couvrent le chemin chaud « permissions d'un staff » ; **index `(role_id, staff_user_id)` justifié** sur `StaffUserRole` pour la garde « dernier OWNER actif » ; **aucun index inverse sur `RolePermission` en v1** (ajouter seulement si une requête réelle le demande).
- Garde transactionnelle : refuser désactivation/retrait de rôle au dernier `OWNER` actif (`SELECT ... FOR UPDATE`).

### 7.3 Erreurs, validation, pagination, observabilité et santé
- Enveloppe d'erreur : `{ "error": { "code": "...", "message": "...", "details": [...] } }`.
- HTTP : 400 validation, 401 non authentifié, 403 interdit, 404 absent, 409 conflit/idempotence/transition, 422 règle métier, 429 rate-limit, 500 inattendu, 503 non prêt.
- Validation stricte de toutes les entrées ; champs inconnus rejetés (recommandation).
- Pagination bornée (`limit <= 100`), tri explicite, curseur ou page.
- Logs JSON (pino) avec `requestId` et **redaction obligatoire** : mots de passe, `Authorization`, `X-Tracking-Token`, refresh tokens, `raw_token`, `token_hash`, `trackingUrl`, cookie `__Host-guest_sid`, corps de requêtes sensibles et PII inutiles. CORS strict, limites de taille body, headers de sécurité ; **CSP stricte et `Referrer-Policy: no-referrer` sur `/suivi`** (§6.8).
- **Healthchecks — dépendances obligatoires vs facultatives** :
  - `/health/live` : processus vivant.
  - `/health/ready` : **PostgreSQL est obligatoire** (absent ou inaccessible → `503`). **Redis est facultatif / non bloquant** : si Redis est indisponible, le backend reste prêt (`200`) avec un champ de dégradation explicite (ex. `{ "status": "degraded", "dependencies": { "postgres": "up", "redis": "down" } }`), car le cache menu et le rate-limit sont dégradés sans altérer les opérations métier durable dans PostgreSQL. Ce comportement est testé au LOT 1.

---

## 8. Frontend web (Next.js) & mobile (Flutter)

- **Web** : App Router + TS strict ; pages publiques SSG/ISR avec invalidation cache menu ; TanStack Query pour données serveur ; Zustand pour panier (IDs/quantités/options seulement, persisté versionné) + UI locale ; React Hook Form + Zod. Montants manipulés comme **chaînes entières `*_Xof`** et formatés à l'affichage seulement ; suivi invité via Client Component lisant le fragment (§6.8). Mobile-first, accessible, pas d'effets bloquants (voir `FRONTEND_SKILLS_AUDIT.md`).
- **Mobile** : Riverpod (état + injection), structure `data/domain/presentation`, client API unique avec intercepteur access/refresh (file d'attente sur refresh concurrent), `flutter_secure_storage`, états chargement/erreur/vide/succès systématiques. Montants reçus en `String`, validés puis convertis en **`BigInt.parse()`**, calculs en `BigInt`, jamais `double`.
- Aucune règle métier (prix, éligibilité, transitions) dupliquée côté client.

---

## 9. Données & environnements

- PostgreSQL via Docker (volume nommé) ; migrations Prisma versionnées + migrations SQL personnalisées documentées ; jamais `migrate reset` sur base non jetable.
- Redis : préfixes `rl:`, `cache:` uniquement (**aucun préfixe `idem:`**, l'idempotence est durable dans PostgreSQL), TTL systématique, dépendance non bloquante.
- Secrets serveur requis à documenter dans `.env.example` (valeurs factices) : `DATABASE_URL`, `REDIS_URL`, `PORT`, `BUSINESS_TIMEZONE`, `REFRESH_TOKEN_SECRET`, `TRACKING_TOKEN_SECRET_V1` (versionné, rotation §6.8), `IDEMPOTENCY_SCOPE_SECRET` (HMAC du cookie invité §6.2). **Aucune clé de chiffrement réversible du token de suivi** (option B retenue).
- Environnements : `development`, `test` (base/Redis dédiés), `production` (plus tard). `.env` ignoré.
- Sauvegardes `pg_dump` + restauration testée avant production (LOT 8).

---

## 10. Stratégie de tests
- Backend : tests unitaires (règles `*_xof`/`BigInt`, dérivation `PaymentStatus`, transitions, éligibilité) + tests d'intégration API contre PostgreSQL/Redis de test :
  - **identité invité / idempotence** : cookie `__Host-guest_sid` opacité `HttpOnly` + `Secure` + `SameSite=Strict`, deux invités avec le même téléphone isolés, réessai depuis le même navigateur avec la même clé → réponse idempotente sans doublon, expiration/révocation de session → pas de restitution croisée, clé réutilisée avec payload différent (`409`), `actor_scope` différent (`409`), rollback sur erreur, restitution après crash post-`COMMIT` **sans `trackingUrl`**, perte Redis sans effet, absence de `trackingUrl`/`raw_token` dans `response_json` et logs ;
  - **suivi invité (option B)** : rejeu sans `trackingUrl` ni nouvelle ligne, renvoi explicite → nouveau token actif sans révoquer les précédents, révocation → `404` neutre, rotation HMAC versionnée sans invalidation, CSP `/suivi`, retrait du fragment avant appel réseau, absence de `localStorage`/logs/`Referer` ;
  - **finances** : création `ATTEMPT` puis un seul résultat terminal (`CONFIRMED`/`FAILED`/`VOID`) → `409` au second, origine `REFUND` = `CONFIRMED` uniquement, FK composite même commande, plusieurs `REFUND` partiels avec plafond, **deux remboursements concurrents** plafonnés, `net_collected_xof` sans double comptage, rollback complet sur rejet, audit de chaque `kind`, distinctions annulation/void/failed/refund ;
  - **livraison (7 cas, `DATA_MODEL.md` §3.13.1)** : création `DELIVERY` sans `Delivery` (échec au `commit()`), suppression `Delivery` interdite + filet différé, `DELIVERY`→`PICKUP` rejeté, `PICKUP`→`DELIVERY` rejeté sans `Delivery` atomique, deux `INSERT` concurrents → 1 ligne, course `INSERT Delivery` vs `UPDATE fulfillment_mode` → jamais `PICKUP + Delivery`, changement `order_id` interdit ; `delivery_fee_xof = 0` pour `PICKUP` ;
  - **sessions/RBAC** : rotation, réutilisation → révocation famille, contraintes `CHECK`/FK, dernier OWNER ;
  - **santé** : `/health/ready` `503` sans PostgreSQL, `200 degraded` sans Redis.
- Web : tests unitaires composants/hooks ; smoke build. Mobile : `flutter test` + test manuel sur téléphone Android physique.
- Vérification de chaque lot : lint, typecheck, tests, build ; signaler explicitement toute vérification non exécutée (AGENTS §10).

---

## 11. Cohérence avec les autres livrables LOT 0
- **`DATA_MODEL.md`** : reprend `*_xof` `BIGINT`/`BigInt`, `RestaurantConfig.id SMALLINT CHECK (id=1)`, `IdempotencyRecord` à transaction unique `(operation, actor_scope, key)` avec `GuestOrderSession`, `Payment` ledger append-only précisé, `OrderTrackingToken` option B, `RefreshSession` à deux FK + CHECK, `Delivery` à invariant d'existence (triggers `BEFORE` + contraintes différées), `PaymentStatus` calculé, index RBAC justifiés, fuseau `Africa/Porto-Novo`.
- **`API_CONTRACTS.md`** : champs `*_Xof` en chaînes entières, idempotence et cookie invité précis, ledger financier et remboursements, renvoi explicite du `trackingUrl` par fragment, `/health/ready` DB obligatoire / Redis non bloquant, aucune règle commerciale inventée.
- **`IMPLEMENTATION_PLAN.md`** : LOT 1 minimal avec première migration `RestaurantConfig` (`SMALLINT id=1`), LOT 2 sessions/RBAC, LOT 4 session invité/idempotence/token option B/triggers `Order`↔`Delivery` et 7 tests, LOT 6 ledger/remboursements et tests concurrents.
- **`FRONTEND_SKILLS_AUDIT.md`** : recommande sobriété/perf, compatible avec §8 et AGENTS §9 ; faits d'audit corrigés (`references/` non vide, skills externes non revérifiés).
- **`LOT_0_CORRECTIONS.md`** : synthèse des corrections initiales (C1–C11), de la revue technique finale (C12–C18) et des corrections ciblées (C19–C22), classement `VALIDÉ / RECOMMANDATION / À CONFIRMER` et checklist de validation avant LOT 1.

---

## 12. Décisions structurantes (classement)

### VALIDÉ (propriétaire / AGENTS / CDC)
Première version pour le Bénin ; **XOF** comme devise de référence (sans sous-unité dans les paiements courants) ; fuseau métier initial **`Africa/Porto-Novo`** ; un seul restaurant ; stack Next.js/Flutter/Fastify/PostgreSQL/Prisma/Redis/Docker Compose ; Zustand + TanStack Query ; Riverpod ; Argon2id ; JWT access+refresh rotation/révocation ; RBAC backend ; commandes invitées ; fidélité réservée aux comptes authentifiés éligibles ; WhatsApp = canal ; PostgreSQL source de vérité ; Redis jamais source durable ; « une commande n'est pas un paiement » ; append-only ; pas de confirmation sans preuve ; aucune règle commerciale inventée.

### RECOMMANDATION (à valider par le propriétaire)
1. Montants **`*_xof`** (`*_Xof` en JSON) en **entiers `BIGINT` / `bigint`**, chaînes décimales entières, `BigInt.parse()` explicite côté Flutter, **sans système multi-devises en v1** (`currency_code = 'XOF'` informatif).
2. **`RestaurantConfig.id` = `SMALLINT` contraint à `1`** (`CHECK (id = 1)`), exception documentée à la convention UUID ; première migration LOT 1.
3. **`IdempotencyRecord` durable** à transaction unique : `UNIQUE(operation, actor_scope, key)`, identité invité `GuestOrderSession` (cookie `__Host-` opaque serveur, **jamais le téléphone**), hash normalisé, `ON CONFLICT DO NOTHING`, rollback complet, pas de `IN_PROGRESS` concurrent, récupération exceptionnelle, rétention ≥ 72 h et TTL session à confirmer, `response_json` sans secret.
4. **`RefreshSession` commune à 2 FK nullables** + `CHECK` SQL ; rotation et révocation de famille ; index RBAC justifiés (`StaffUserRole(role_id, staff_user_id)`).
5. **`Payment` ledger append-only** : `ATTEMPT` → un seul résultat `CONFIRMED`/`FAILED`/`VOID` par index partiel sur `origin_payment_id`, `REFUND` → `CONFIRMED` avec FK composite même commande, remboursements partiels multiples sous verrou `Order` → `Payment` + trigger plafond, `net_collected_xof` sans double comptage, **`PaymentStatus` calculé à la lecture**, `AuditLog` sur chaque écriture.
6. **`OrderTrackingToken` option B** : HMAC seul (pas de secret réversible), rejeu sans `trackingUrl`, renvoi explicite → nouveau token, rotation versionnée, remise par fragment HTTPS + CSP stricte sur `/suivi`, retrait du fragment, pas de `localStorage`, en-tête seul vers Fastify, redaction totale, 30 j à confirmer.
7. **`Order`↔`Delivery`** : `PICKUP` ⟺ 0 `Delivery`, `DELIVERY` ⟺ 1 `Delivery`, ordre de verrous `Order` → `Delivery`, triggers `BEFORE` (interdiction suppression et changement `order_id`) + contraintes différées au `COMMIT`, 7 cas testés.
8. Fuseau **`Africa/Porto-Novo`** configurable ; stockage UTC.
9. **Redis auxiliaire non bloquant** ; `/health/ready` = PostgreSQL obligatoire, Redis facultatif (`200 degraded`).
10. Machines à états proposées pour `OrderStatus` et `DeliveryStatus` (à valider avant implémentation) ; cookies Web `HttpOnly` + `Secure` + `SameSite` + CSRF.

### À CONFIRMER (décision métier / technique du propriétaire)
- Configuration effective d'une seule devise active `XOF` en v1 ; éventuelle seconde devise ultérieurement.
- Identifiant de connexion client (téléphone/email) et méthode d'auth client (mot de passe vs OTP) ; mécanisme web exact ; durées des tokens et rétention des sessions / `GuestOrderSession` (30 j proposés) / `IdempotencyRecord` (≥ 72 h proposés) / liens de suivi (30 j proposés) ; **validation de l'option A vs B pour `OrderTrackingToken`** (B recommandée), politique de renvoi/transmission (API, WhatsApp), fréquence de rotation HMAC.
- **Règles commerciales** : états et transitions définitifs de `OrderStatus`/`DeliveryStatus`, périmètre de l'annulation client, `VOID` vs `REFUND` sur annulation, preuves acceptées pour confirmation manuelle et remboursement, surpaiement, moyens de paiement réels, zones/frais de livraison, horaires, coordonnées, menu/prix réels, nom public exact, règles de fidélité.
- Usage, provenance et droits des 5 JPEG de `references/` ; stockage des images produits ; liste de skills frontend à activer ; emplacement final des documents de pilotage.

---

## 13. Risques et atténuations
| Risque | Gravité | Atténuation |
|---|---|---|
| Dérive multi-tenant / SaaS ou multi-devises prématurée | Haute | AGENTS §2, `CHECK (currency_code='XOF')`, revue de lot |
| Perte de précision ou débordement monétaire | Haute | `*_xof` `BIGINT`/`BigInt`, chaîne entière, interdiction float, `BigInt.parse()` validé |
| Double commande/paiement/remboursement/fidélité | Haute | `IdempotencyRecord` PostgreSQL + contraintes uniques + verrouillage `Order` → `Payment` |
| Rejeu inter-invité d'une clé d'idempotence / fuite de `trackingUrl` | Haute | `actor_scope = GUEST:<GuestOrderSession.id>` (cookie `__Host-` opaque, jamais le téléphone) + hash normalisé + rate-limit + `response_json` sans secret |
| Compromission du secret de suivi / fuite d'un lien partagé | Haute | option B : **aucun secret réversible en base**, HMAC versionné + rotation, expiration 30 j proposée, révocation, CSP stricte et redaction |
| Session orpheline / fuite refresh ou cookie invité | Haute | 2 FK + CHECK ; `GuestOrderSession.token_hash` seul en base, expiration/révocation ; rotation et révocation famille |
| Fuite PII/tokens dans logs, `Referer` ou analytics | Haute | redaction pino, fragment URL effacé après lecture, `Referrer-Policy: no-referrer`, pas de `localStorage` ni script tiers sur `/suivi`, `AuditLog` redacté |
| Accès horizontal commande/client | Haute | ownership backend + `OrderTrackingToken` vérifié par HMAC + `GuestOrderSession` créatrice pour le renvoi |
| Sur-remboursement, double résultat terminal ou anomalie `Order`/`Delivery` sous concurrence | Moyenne | ordre de verrous `Order` → `Payment`/`Delivery`, index partiels et triggers (plafond, immutabilité, contraintes différées), 7 cas + tests concurrents |
| Redis indisponible en production | Moyenne | dépendance facultative, `/health/ready` `200 degraded`, PostgreSQL seul suffit |
| Contraintes SQL hors Prisma oubliées | Moyenne | migrations SQL personnalisées versionnées, relues et testées |
| Ressources machine limitées | Moyenne | compose minimal, pas d'émulateur |
| Infos commerciales manquantes | Moyenne | placeholders/config, rien inventé |
| Sur-animation du site | Basse/Moy | sobriété skills, `prefers-reduced-motion`, budget perf |

## 14. Hors périmètre
Multi-tenancy, Kubernetes, intégration Mobile Money réelle, WhatsApp Cloud API, temps réel WebSocket, stock/recettes avancés, application client native, seconde devise active en v1.
