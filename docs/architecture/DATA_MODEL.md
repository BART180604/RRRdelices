# MODÈLE DE DONNÉES (PROPOSITION — REVUE TECHNIQUE FINALE) — Triple R Délices (LOT 0)

> Statut : **LOT 0 validé par le propriétaire. LOT 1 a créé uniquement `RestaurantConfig`.**  
> Date : 26 décembre 2026  
> Cohérent avec `ARCHITECTURE.md`, `API_CONTRACTS.md`, `IMPLEMENTATION_PLAN.md`, `LOT_0_CORRECTIONS.md`.  
> Conventions : identifiant UUID `id` pour les entités métier (**exception justifiée** : `RestaurantConfig.id` = `SMALLINT` valant `1`) ; `created_at`/`updated_at` en `timestamptz` **UTC** ; montants **`*_xof`** en **entier `BIGINT`** ; fuseau métier initial `Africa/Porto-Novo` configurable.  
> Légende : **[INDISPENSABLE]** / **[OPTIONNEL]** pour les champs ; **VALIDÉ / RECOMMANDATION / À CONFIRMER** pour les décisions.

---

## 1. Règles transverses d'intégrité

1. **Argent XOF entier, sans flottant ni multi-devises prématuré** :
   - Tous les champs monétaires portent le suffixe **`_xof`** et sont stockés en **PostgreSQL `BIGINT`**, exposés en **`bigint` TypeScript** et sérialisés en **chaîne décimale entière** en JSON (`"1500"` = 1 500 XOF).
   - Le XOF n'a **pas de sous-unité** dans notre contexte : `1` unité = `1` XOF ; aucun « centime » fictif, aucun `DECIMAL(12,2)`, aucun `float`/`double`, aucun `Number()` sur un montant.
   - Côté Flutter : réception en `String`, conversion **explicite et sécurisée** via `BigInt.parse()` après validation `RegExp(r'^\d+$')`, calculs en `BigInt`, formatage « 1 500 XOF » à l'affichage uniquement ; jamais `double`, jamais `int` sans vérification de borne.
   - `RestaurantConfig.currency_code` reste une **constante informative `XOF`** (`CHECK (currency_code = 'XOF')`) ; aucune table d'échelle par devise, aucun champ `currency_code` dupliqué sur chaque ligne, aucune conversion multi-devises en v1. Une évolution multi-devises exigera une décision séparée et une migration dédiée.
2. **Source de vérité durable** : PostgreSQL. Redis est **auxiliaire et facultatif** (cache menu, rate-limit dégradé) ; il ne détient jamais l'unique trace d'une commande, d'un paiement, d'une session ou d'une opération idempotente.
3. **Instantanés** : les lignes de commande figent le nom, le prix unitaire `*_xof`, les options et la quantité au moment de l'achat ; une évolution du catalogue ne réécrit jamais l'historique.
4. **Append-only** : `OrderStatusHistory`, `Payment`, `LoyaltyTransaction`, `AuditLog` sont **immuables** (aucune mise à jour ni suppression ; corrections par enregistrements compensatoires). `IdempotencyRecord` est la seule table dont le `status` évolue (`IN_PROGRESS` → `SUCCEEDED`), **à l'intérieur d'une même transaction**.
5. **Séparation identité / contact** : coordonnées de commande (invité) ≠ `CustomerAccount` (authentifié) ; aucun rattachement automatique par téléphone.
6. **Quatre niveaux de protection** (voir `ARCHITECTURE.md` §6.7) : validation applicative, contraintes PostgreSQL, transactions, autorisations backend. Une contrainte `CHECK` ne remplace pas une règle métier transactionnelle (dernier OWNER, disponibilité, plafond de remboursement, transitions).
7. **Migrations SQL personnalisées** : `CHECK` et triggers non exprimables en `schema.prisma` sont créés uniquement par migrations SQL versionnées, relues et testées sur base de test (AGENTS §8).

---

## 2. Vue des domaines

```
[RestaurantConfig] (singleton SMALLINT id=1, fuseau Africa/Porto-Novo, XOF)

[StaffUser] --< StaffUserRole >-- [Role] --< RolePermission >-- [Permission]
StaffUser ---> RefreshSession (staff_user_id)
CustomerAccount ---> RefreshSession (customer_account_id)
RefreshSession --o RefreshSession (replaced_by_id)

[CustomerAccount] --0..1 [LoyaltyAccount] --< [LoyaltyTransaction] --o [Order]
[CustomerAccount] --< [Order] (optionnel, commandes connectées)
[GuestOrderSession] --0..1 [Order] (identité navigateur invité, actor_scope GUEST:<id>)

[Category] --< [Product] --< [ProductOptionGroup] --< [ProductOption]

[Order] --< [OrderItem] --< [OrderItemOption]
[Order] --< [OrderStatusHistory]
[Order] --< [OrderTrackingToken]          -- commandes invitées, hash seul, renvoi explicite
[Order] --< [Payment]                     -- ledger append-only
[Order] --0..1 [Delivery]                 -- 0 si PICKUP, exactement 1 si DELIVERY (trigger différé)

[WasteRecord] --o [Product]
[AuditLog] (entity_type + entity_id, référence logique contrôlée)
[IdempotencyRecord] (operation + actor_scope + key UNIQUE, hash, résultat redacté)
```

---

## 3. Entités détaillées

### 3.1 RestaurantConfig (singleton — VALIDÉ : pas de multi-tenancy)

> **Décision corrigée** : l'identifiant n'est plus un UUID avec `id='default'` mais un **`SMALLINT` clé primaire contraint à `1`**. Exception explicite et documentée à la convention UUID, garantissant physiquement l'existence d'au plus une ligne de configuration.

- **Rôle** : paramètres du restaurant unique.
- **Champs LOT 1 (première migration nécessaire)** : `id` **[INDISPENSABLE, `SMALLINT`, PK]**, `timezone` **[INDISPENSABLE]** = `Africa/Porto-Novo` initialement, configurable, `currency_code` **[INDISPENSABLE]** = `XOF` (constante informative), `created_at`, `updated_at` **[INDISPENSABLE]**.
- **Champs ultérieurs (quand confirmés)** : `display_name`, `phone`, `whatsapp_number`, `address`, `delivery_enabled`, `pickup_enabled`, `delivery_fee_xof` (`BIGINT >= 0`), configuration des zones, `email`, `horaires`, `logo_ref` — **aucune valeur commerciale inventée**.
- **Contraintes SQL** : `PRIMARY KEY (id)` + `CHECK (id = 1)` + `CHECK (currency_code = 'XOF')` ; aucune clé `tenant_id`.
- **Prisma** : `id Int @id @db.SmallInt` (migration SQL avec `SMALLINT` + `CHECK (id = 1)`).
- **Index** : aucun nécessaire (PK suffit).

### 3.2 StaffUser

- **Rôle** : compte d'une personne du personnel (cumul possible de plusieurs rôles).
- **Champs** : `id` (UUID), `password_hash` (Argon2id), `is_active`, `created_at`, `updated_at`, `full_name` **[INDISPENSABLE]** ; `phone` / `email` **[au moins un des deux, indicateur de connexion]** (chacun unique partiel si non null). **[OPTIONNEL]** : `last_login_at`, `deleted_at` (désactivation préférée).
- **Relations** : N-N `Role` via `StaffUserRole` ; 1-N `RefreshSession` (`staff_user_id`) ; 1-N `AuditLog`, `Payment`, `OrderStatusHistory`, `LoyaltyTransaction`, `WasteRecord` (auteur).
- **Contraintes SQL** : `CHECK (phone IS NOT NULL OR email IS NOT NULL)` ; `UNIQUE(phone)` et `UNIQUE(email)` (PostgreSQL autorise plusieurs NULL, ou index partiels `WHERE ... IS NOT NULL`).
- **Index** : `(is_active)`.
- **Règle / conservation** : jamais de suppression physique si référencé ; désactivation `is_active = false`. **Garde « dernier OWNER actif »** : transaction + verrouillage (`SELECT ... FOR UPDATE` sur `StaffUserRole`/`StaffUser` OWNER actifs), non exprimable par simple `CHECK` (voir §3.3 pour l'index qui la soutient).

### 3.3 Role / Permission / RolePermission / StaffUserRole

- **Rôle** : RBAC ; une même personne peut cumuler les rôles.
- **Role** : `id` (UUID), `code` `UNIQUE` (`OWNER`, `MANAGER`, `CASHIER`, `COOK`, `DELIVERY`), `label`, `is_system`.
- **Permission** : `id` (UUID), `code` `UNIQUE`, `description`. **Codes canoniques RECOMMANDATION** : `staff:read`, `staff:write`, `staff:roles:write`, `catalog:write`, `catalog:availability:write`, `orders:read`, `orders:create_manual`, `orders:status:update`, `orders:cancel`, `payments:read`, `payments:create`, `payments:refund`, `deliveries:read`, `deliveries:update`, `loyalty:read`, `loyalty:write`, `loyalty:adjust`, `waste:read`, `waste:write`, `audit:read`. `OWNER` détient toutes les permissions (seed).
- **RolePermission** : `role_id` FK `RESTRICT`, `permission_id` FK `RESTRICT`, **PK composite `(role_id, permission_id)`**.
- **StaffUserRole** : `staff_user_id` FK `RESTRICT`, `role_id` FK `RESTRICT`, `assigned_at`, **PK composite `(staff_user_id, role_id)`**.
- **Index — analyse réelle (pas de sur-indexation)** :
  - Chemin chaud « permissions d'un staff » : `StaffUserRole` recherché par `staff_user_id` (**couvert par la PK**), puis `RolePermission` recherché par `role_id` (**couvert par la PK**). **Aucun index supplémentaire n'est nécessaire pour ce chemin.**
  - Garde « dernier OWNER actif » : recherche des `StaffUserRole` par `role_id` avec verrouillage → **index `(role_id, staff_user_id)` justifié** sur `StaffUserRole`.
  - Recherche inverse « quels rôles possèdent la permission X » : **pas d'index en v1** ; ajouter `(permission_id, role_id)` sur `RolePermission` uniquement si une telle requête est réellement implémentée (mesure avant création).
- **Règle** : permissions vérifiées sur le backend à chaque route protégée ; aucun rôle fourni par le client n'est accepté.

### 3.4 RefreshSession (intégrité référentielle réelle)

- **RECOMMANDATION retenue** : table commune à **deux FK nullables** + `CHECK` SQL d'exclusivité (alternative : deux tables dédiées ; voir `ARCHITECTURE.md` §6.3).
- **Champs** : `id` (UUID), `token_hash` (`UNIQUE`), `family_id` (UUID de famille, indexé), `expires_at` (UTC), `created_at`, `revoked_at` **[OPTIONNEL]**, `staff_user_id` **[OPTIONNEL, FK → StaffUser]**, `customer_account_id` **[OPTIONNEL, FK → CustomerAccount]**, `replaced_by_id` **[OPTIONNEL, FK → RefreshSession `ON DELETE SET NULL`]**. **[OPTIONNEL]** : `user_agent`, `ip` (prudence PII, à confirmer).
- **Contraintes SQL (migration personnalisée)** :
  - `CHECK ((staff_user_id IS NOT NULL)::int + (customer_account_id IS NOT NULL)::int = 1)`
  - `UNIQUE (token_hash)`
  - `CHECK (replaced_by_id IS NULL OR replaced_by_id <> id)`
- **Index** : `(staff_user_id)`, `(customer_account_id)`, `(family_id)`, `(expires_at)`.
- **Rotation et révocation (algorithmique, LOT 2)** :
  - Le refresh token brut est généré côté serveur (entropie ≥ 256 bits), **jamais stocké ni loggué** ; seul `token_hash = HMAC-SHA256(REFRESH_TOKEN_SECRET, token_brut)` est persisté.
  - **Rotation** : dans une seule transaction, `UPDATE` de la session présentée (`revoked_at = now()`, `replaced_by_id = nouvel_id`) + `INSERT` de la nouvelle session (même `family_id`, nouveau `token_hash`). Un `revoked_at` sans `replaced_by_id` signifie logout/révocation explicite ; `revoked_at` + `replaced_by_id` signifie rotation.
  - **Détection de réutilisation** : présentation d'un `token_hash` déjà `revoked_at IS NOT NULL` → révocation transactionnelle de **toutes** les sessions de `family_id` (`revoked_at = now()`) + `AuditLog` de sécurité **sans token** + `401`.
  - Purge des sessions expirées par job (rétention **À CONFIRMER**).

### 3.5 CustomerAccount

- **Rôle** : compte client authentifié facultatif (historique lié, fidélité).
- **Champs** : `id` (UUID), `full_name`, `phone` (`UNIQUE`), `password_hash` (Argon2id), `is_active` **[INDISPENSABLE]** ; `email` **[OPTIONNEL, `UNIQUE`]**, `phone_verified_at`, `email_verified_at` **[OPTIONNEL]**.
- **Relations** : 0..1 `LoyaltyAccount` ; 1-N `RefreshSession` (`customer_account_id`) ; 1-N `Order` (`customer_account_id` nullable) ; aucun lien automatique avec les commandes invitées.
- **Règle / conservation** : désactivation plutôt que suppression ; rattachement d'un historique invité uniquement après **vérification explicite** (jamais par simple correspondance téléphone).

### 3.6 IdempotencyRecord (source durable de l'idempotence)

> **RECOMMANDATION retenue** : PostgreSQL est la seule source de vérité ; Redis n'est pas utilisé pour l'idempotence. Voir `ARCHITECTURE.md` §6.2.

- **Rôle** : reconnaître une requête répétée ou simultanée et restituer le résultat sans ré-exécuter l'opération métier.
- **Champs** :
  - **[INDISPENSABLE]** : `id` (UUID), `operation` (code stable : `ORDER_CREATE`, `PAYMENT_RECORD`, `PAYMENT_REFUND`, `LOYALTY_MUTATION`), `actor_scope` (identité de l'acteur **déduite côté serveur**, voir ci-dessous), `key` (`Idempotency-Key` fourni par le client), `request_hash` (SHA-256 du payload normalisé), `status` (`IN_PROGRESS` | `SUCCEEDED` | `FAILED` **uniquement pour récupération exceptionnelle**), `created_at` (UTC), `completed_at` (UTC, non null si `SUCCEEDED`).
  - **[OPTIONNEL selon opération]** : `response_json` (réponse **redactée**, sans token de suivi brut, mot de passe, refresh token ni PII superflue), `resource_id` (UUID logique de l'entité créée, sans FK polymorphe).
- **Contraintes SQL** : **`UNIQUE (operation, actor_scope, key)`** ; `CHECK (status <> 'SUCCEEDED' OR completed_at IS NOT NULL)`. `FAILED` n'est **pas produit** par le flux normal (voir rollback) ; il est réservé à une éventuelle récupération manuelle hors flux.
- **Index** : PK `id`, unique `(operation, actor_scope, key)`, `(created_at)` pour la purge.

#### 3.6.1 Les neuf règles de fonctionnement

1. **Périmètre d'une clé** : `(operation, actor_scope, key)`.
   - `actor_scope` est **toujours calculé par le serveur**, jamais lu du corps de requête ni du téléphone : `STAFF:<staff_user_id>` pour une route staff authentifiée, `CUSTOMER:<customer_account_id>` pour une route client authentifiée, **`GUEST:<guest_order_session.id>`** pour une requête anonyme (session de commande invité définie en §3.17).
   - **Le téléphone n'est jamais une identité de sécurité** (cohérence `CAHIER_DES_CHARGES.md` §4.2/§4.3 : pas de fusion ni d'association automatique par téléphone). Il figure uniquement comme **donnée métier** de la commande et du `request_hash`. L'identité invité est un identifiant aléatoire **généré par le serveur** (`GuestOrderSession.id`, UUID), associé à un cookie opaque `__Host-guest_sid` créé par le serveur. Deux invités utilisant le même téléphone ont deux sessions distinctes → deux `actor_scope` distincts → aucune restitution croisée (voir §3.17). Le `Idempotency-Key` reste généré côté client (UUID v4), mais n'est opposable que dans le périmètre de la session serveur.
   - En cas de `actor_scope` ou de `request_hash` différent pour une même clé → **`409 IDEMPOTENCY_SCOPE_MISMATCH` / `409 IDEMPOTENCY_KEY_REUSED`** sans aucune restitution. Rate-limit sur `POST /orders` et sur la création de session obligatoire.
   - Un `request_hash` identique est vérifié **en plus** de `actor_scope` avant toute restitution (voir §3.6.1.3).
2. **Hash normalisé** : `request_hash = SHA-256(canonique(JSON(request)))` avec normalisation déterministe : clés triées par ordre lexicographique UTF-8, espaces de bord supprimés, téléphones normalisés, emails en minuscules, champs optionnels absents ↔ `null`, ordre des options stabilisé ; **exclus** du hash : `Idempotency-Key`, `X-Request-Id`, horodatages et champs volatils. Le payload inclut les coordonnées de contact de la commande (nom + téléphone) comme **données métier** (détection de modification du contenu), **jamais comme identité**.
3. **Même clé, requête différente** : si `status = 'SUCCEEDED'` et `request_hash` différent (ou `actor_scope` différent) → **`409 IDEMPOTENCY_KEY_REUSED`** (ou `IDEMPOTENCY_SCOPE_MISMATCH`) ; **aucune écriture, aucune restitution** de la réponse précédente.
4. **Deux requêtes simultanées avec la même clé — comportement réel de PostgreSQL** :
   - **Transaction unique retenue** : `INSERT ... ON CONFLICT (operation, actor_scope, key) DO NOTHING RETURNING id` est exécuté dans **la même transaction** que l'opération métier et le passage à `SUCCEEDED`.
   - `ON CONFLICT DO NOTHING` **attend** la fin de la transaction concurrente qui détient la clé. La seconde requête **ne voit donc jamais `IN_PROGRESS`** : une fois la première validée (`COMMIT`), le `INSERT` renvoie 0 ligne, puis un `SELECT` (nouvelle instruction en `READ COMMITTED`) lit la ligne `SUCCEEDED` et restitue `response_json` (ou `409` si hash différent).
   - Si la première transaction **annule** (`ROLLBACK`), son `INSERT` est annulé : la seconde requête obtient alors 1 ligne insérée et exécute l'opération normalement.
   - **`409 IDEMPOTENCY_IN_PROGRESS` n'est pas un chemin concurrent normal** dans ce modèle : il ne peut survenir que si une ligne `IN_PROGRESS` a été commitée par une déviation hors conception (par exemple une future architecture à deux transactions); il déclenche alors une alerte et la procédure de récupération §3.6.1.8.
   - `READ COMMITTED` suffit : l'index unique sérialise l'accès à la clé ; aucun verrou applicatif ni Redis n'est requis.
5. **Stratégie transactionnelle** : `BEGIN` → `INSERT IN_PROGRESS` → opération métier (calculs `BigInt`, contraintes, écritures) → `UPDATE SUCCEEDED` avec `response_json`, `resource_id`, `completed_at` → `COMMIT`. La réponse HTTP n'est envoyée **qu'après** `COMMIT`. Aucun appel réseau externe non transactionnel n'est effectué dans cette transaction ; une intégration prestataire future utilisera un pattern dédié (enregistrement d'intention + événement idempotent), documenté avant implémentation.
6. **Rollback** : toute erreur métier (422), validation (400) ou erreur inattendue (500) provoque `ROLLBACK` de **toute** la transaction, **y compris la ligne `IN_PROGRESS`**. Il n'existe donc **aucune trace partielle** et aucun statut `FAILED` à gérer : le client peut réessayer **avec la même clé** en toute sécurité. L'énumération `__IDEMPOTENCY_STATUS` ne produit que `IN_PROGRESS` et `SUCCEEDED` en flux normal ; `FAILED` est réservé à la récupération exceptionnelle §3.6.1.8 et n'est jamais atteint par le flux nominal.
7. **Arrêt brutal du serveur** : la connexion PostgreSQL interrompue provoque l'abort automatique de la transaction en cours → mêmes garanties qu'un rollback (aucune ligne `IN_PROGRESS` commitée, aucune écriture métier partielle). Si le processus meurt **après `COMMIT` mais avant l'envoi de la réponse HTTP**, la ligne `SUCCEEDED` existe : une nouvelle tentative avec la même clé (et la même session invité) restitue le résultat sans doublon. Ce rejeu **ne contient pas de `trackingUrl`** (§3.11.7) : le client obtient un nouveau lien par l'action explicite de renvoi (§3.11.8), autorisée par la session invité créatrice.
8. **Récupération d'un traitement bloqué** : dans le modèle à transaction unique, **aucun verrou ne peut rester expiré ni aucun `IN_PROGRESS` commité** ; le crash libère les verrous par abort. Si, par anomalie (intervention manuelle, évolution ultérieure à deux transactions), une ligne `IN_PROGRESS` reste visible au-delà d'un seuil de diagnostic (proposition : 5 min, **à confirmer**), une procédure d'exploitation la passe `FAILED` dans une transaction avec alerte et `AuditLog`, sans toucher aux données métier ; le client doit alors utiliser une nouvelle clé. Ce cas est **exceptionnel et monitoré**, jamais un chemin normal.
9. **Durée de conservation** : **À CONFIRMER**. Proposition : **72 h minimum** après `created_at` (fenêtre de réessai client), purge par job au-delà uniquement ; jamais de purge avant la fin de la fenêtre de réessai. La purge ne supprime que des métadonnées d'idempotence : `Order`, `Payment`, `OrderStatusHistory` et `AuditLog` restent conservés sans limitation.

- **Opérations protégées** : création de commande (web et saisie manuelle), enregistrement de paiement, remboursement, mutation de fidélité, futurs événements prestataire.
- **Protections métier complémentaires** (utiles même sans clé d'idempotence) : `UNIQUE(Order.reference_code)`, `UNIQUE(Payment.provider, Payment.provider_reference)`, `UNIQUE(LoyaltyTransaction.loyalty_account_id, LoyaltyTransaction.order_id, LoyaltyTransaction.type)`.

### 3.7 Category / Product / ProductOptionGroup / ProductOption

- **Category** : `id` (UUID), `name`, `slug` `UNIQUE`, `position`, `is_active` **[INDISPENSABLE]** ; `description` **[OPTIONNEL]**. Index `(is_active, position)`.
- **Product** : `id` (UUID), `category_id` FK, `name`, `slug` `UNIQUE`, **`base_price_xof` (`BIGINT >= 0`)**, `is_active`, `is_available`, `position` **[INDISPENSABLE]** ; `description`, `image_url` **[OPTIONNEL]**. Contrainte `CHECK(base_price_xof >= 0)`. Index `(category_id, is_active, is_available, position)`. `is_active` = publié ; `is_available` = disponible maintenant.
- **ProductOptionGroup** : `id`, `product_id` FK, `name`, `min_select`, `max_select`, `position` **[INDISPENSABLE]** ; `is_required` **[OPTIONNEL/dérivable]**. Contrainte `CHECK (min_select <= max_select AND min_select >= 0)`. Index `(product_id, position)`.
- **ProductOption** : `id`, `group_id` FK, `name`, **`price_delta_xof` (`BIGINT`, >= 0 par défaut)**, `is_available`, `position` **[INDISPENSABLE]**. Index `(group_id, position)`.
- **Règle** : compatibilité options/groupes/produit et recalcul serveur en `BigInt` ; aucune option indisponible acceptée.

### 3.8 Order

- **Rôle** : commande (invitée ou authentifiée), objet opérationnel distinct des flux financiers et de la livraison.
- **Champs** :
  - **[INDISPENSABLE]** : `id` (UUID), `reference_code` (`UNIQUE`, lisible), `status` (`OrderStatus`), `fulfillment_mode` (`PICKUP`|`DELIVERY`), `customer_name`, `customer_phone`, **`subtotal_xof`**, **`delivery_fee_xof`** (`0` si retrait), **`discount_xof`** (`0` par défaut), **`total_xof`**, `source` (`WEB`|`MOBILE`|`WHATSAPP_MANUAL`|`PHONE_MANUAL`), `placed_at`.
  - **[OPTIONNEL]** : `customer_account_id` FK (nullable : invité), **`guest_session_id` FK → `GuestOrderSession(id)` `RESTRICT`** (non null pour une commande invitée web, `NULL` si authentifiée ou saisie manuellement ; §3.17), `customer_email`, `notes`, `pickup_instructions` (retrait), `confirmed_at`, `completed_at`, `cancelled_at`, `updated_at`.
  - **REMARQUE** : **pas de colonne `payment_status`** (`PaymentStatus` calculé à la lecture depuis `Payment`) ; **pas de `currency_code`** (XOF unique) ; **pas de `idempotency_key` dupliquée** (protégée par `IdempotencyRecord`).
- **Relations** : 1-N `OrderItem`, 1-N `OrderStatusHistory`, **1-N `OrderTrackingToken` (invité, plusieurs renvois possibles ; §3.11)**, 1-N `Payment`, **exactement 0 `Delivery` si `PICKUP` / exactement 1 `Delivery` si `DELIVERY` (invariant garanti en base, §3.13.1)**, N-0..1 `CustomerAccount`, N-0..1 `GuestOrderSession`.
- **Contraintes SQL** : `CHECK(total_xof = subtotal_xof + delivery_fee_xof - discount_xof)` ; `CHECK(subtotal_xof >= 0 AND delivery_fee_xof >= 0 AND discount_xof >= 0 AND total_xof >= 0)` ; `CHECK (fulfillment_mode <> 'PICKUP' OR delivery_fee_xof = 0)` ; `UNIQUE(reference_code)`.
- **Index** : `UNIQUE(reference_code)`, `(status, placed_at DESC)`, `(customer_account_id)`, `(customer_phone)`, `(placed_at DESC)`.
- **Conservation** : jamais supprimée ; annulation = statut + `OrderStatusHistory` (+ compensation fidélité si applicable).

### 3.9 OrderItem / OrderItemOption (instantanés)

- **OrderItem** : `id`, `order_id` FK `CASCADE`, `product_id` FK `SET NULL` **[OPTIONNEL]**, `product_name_snapshot`, **`unit_price_xof` (`BIGINT`)**, `quantity` (`INT > 0`), **`line_total_xof` (`BIGINT`)** **[INDISPENSABLE]** ; `notes` **[OPTIONNEL]**. Contraintes : `CHECK(quantity > 0)`, `CHECK(unit_price_xof >= 0)`, `CHECK(line_total_xof >= 0)` ; cohérence `line_total_xof = unit_price_xof * quantity + Σ deltas` vérifiée en `BigInt` par le service et testée (arithmétique en SQL exposerait un risque de débordement `BIGINT` non maîtrisé). Index `(order_id)`, `(product_id)`.
- **OrderItemOption** : `id`, `order_item_id` FK, `option_group_name_snapshot`, `option_name_snapshot`, **`price_delta_xof` (`BIGINT`)** **[INDISPENSABLE]** ; `product_option_id` FK `SET NULL` **[OPTIONNEL]**. Index `(order_item_id)`.
- **Règle** : les montants historiques ne changent jamais si le catalogue évolue.

### 3.10 OrderStatusHistory

- **Rôle** : audit append-only des transitions opérationnelles.
- **Champs** : `id`, `order_id` FK, `from_status` **[OPTIONNEL à la création]**, `to_status`, `changed_by_system` (`BOOL`), `created_at` **[INDISPENSABLE]** ; `changed_by_staff_user_id` FK **[OPTIONNEL]**, `reason` **[OPTIONNEL]**.
- **Contrainte** : `CHECK (changed_by_system = TRUE OR changed_by_staff_user_id IS NOT NULL)`.
- **Index** : `(order_id, created_at)`. Append-only.

### 3.11 OrderTrackingToken (suivi invité sécurisé — hash seul, renvoi explicite)

> **Périmètre** : **uniquement les commandes invitées**. Un client authentifié consulte son historique via `/me/orders` avec contrôle d'ownership ; aucun token de suivi n'est émis pour ses commandes. \n> **RECOMMANDATION retenue : option B** (hash uniquement, **aucun `token_encrypted` / AES-256-GCM**). Comparaison détaillée dans `ARCHITECTURE.md` §6.8.

1. **Génération** : `raw_token` = 32 octets aléatoires cryptographiques (`crypto.randomBytes(32)`, base64url, 256 bits d'entropie). **Jamais** dérivé de `reference_code`, du téléphone ou d'un identifiant séquentiel. Un nouveau `raw_token` est généré à la création de la commande et **à chaque renvoi explicite** ; plusieurs tokens peuvent être actifs simultanément pour une même commande (voir §3.11.8).
2. **Stockage (hash seul, aucun secret réversible)** :
   - `token_hash = HMAC-SHA256(TRACKING_TOKEN_SECRET_V<version>, "tracking:" || raw_token)` (**UNIQUE**) ; `token_key_version` (`SMALLINT`) indique la version du secret utilisé.
   - `id` (UUID), `order_id` FK `RESTRICT`, `created_at` (UTC), `expires_at` (UTC), `revoked_at` **[OPTIONNEL]**, `created_by_guest_session_id` / `created_by_staff_user_id` **[OPTIONNEL]** pour la traçabilité d'un renvoi.
   - **Aucune colonne `token_encrypted`** : la base ne contient aucun secret réversible permettant de reconstruire un lien.
3. **Pourquoi HMAC-SHA256 et non SHA-256 nu pour un token de 32 octets aléatoires** : avec 256 bits d'entropie, SHA-256 seul est déjà résistant à la préimage (aucune recherche par force brute possible). Le **HMAC apporte une clé serveur** : une personne ayant uniquement une copie de la base ne peut pas tester hors ligne une valeur devinée ni confirmer de correspondance, et la clé permet une **rotation versionnée** sans exposer de secret réversible. Domaine séparé par le préfixe `"tracking:"` par rapport aux autres HMAC de l'application. Limite assumée : si la base **et** le secret HMAC sont tous deux compromis, la protection tombe à celle du hash alors ; la rotation et la révocation restent les filets de sécurité.
4. **Rotation de la clé HMAC** : **il n'est pas possible de ré-hacher un token existant avec une nouvelle clé** (seul le hash est stocké, la valeur brute `raw_token` n'est pas conservée). La stratégie est donc le **coexistence de plusieurs versions de clés** :
   - Les secrets sont configurés par version (`TRACKING_TOKEN_SECRET_V1`, `_V2`, …) ; la version courante sert à générer les nouveaux tokens.
   - Chaque ligne `OrderTrackingToken` stocke `token_key_version` indiquant la clé utilisée à l'émission.
   - À la vérification, le hash est recalculé avec la version enregistrée sur la ligne (`token_key_version`), jamais avec la version courante par défaut. Une ligne émise avec V1 reste vérifiable avec V1 tant que V1 est conservée.
   - L'ancienne version n'est retirée qu'après expiration ou révocation de toutes les lignes qui l'utilisent. Elle ne doit pas être supprimée tant que des liens actifs peuvent encore être présentés.
   - Procédure et fréquence **À CONFIRMER** (runbook LOT 8).
5. **Vérification** : calculer le HMAC avec la version de la ligne, rechercher par `token_hash`, exiger `revoked_at IS NULL`, `expires_at > now()` et `order.reference_code = reference` demandé ; sinon `404` neutre (aucune indication d'existence de commande ni d'appartenance).
6. **Durée de validité et révocation** : proposition **30 jours** à compter de l'émission de chaque token (**À CONFIRMER**), `expires_at` en UTC. `revoked_at = now()` sur demande explicite, anomalie ou annulation si règle confirmée : le lien devient inutilisable (`404` neutre), sans suppression physique de la ligne ni de l'historique.
7. **Trois opérations distinctes (ne pas les confondre)** :
   - **Rejeu d'une requête idempotente** (`POST /orders`, même `Idempotency-Key` + `actor_scope` + `request_hash`) : `IdempotencyRecord.response_json` **ne contient jamais `trackingUrl` ni `raw_token`** ; il mémorise `resource_id = order_id` et les champs publics redactés. Le rejeu renvoie **la même réponse sans `trackingUrl`** (avec un indicateur non secret `trackingAvailable: true`), **aucune écriture, aucun nouveau token**. Après un crash entre `COMMIT` et l'envoi de la réponse, le client récupère un lien par l'action de renvoi ci-dessous.
   - **Renvoi volontaire du lien** (`POST /orders/:reference/tracking-link/resend`, et équivalent staff `POST /admin/orders/:id/tracking-link/resend`) : action **explicite**, rate-limitée et auditée, autorisée uniquement à la `GuestOrderSession` qui a créé la commande (`Order.guest_session_id`, §3.17), au client authentifié propriétaire ou au personnel habilité (permission exacte **À CONFIRMER**). Génère un **nouveau `raw_token`**, insère une nouvelle ligne `OrderTrackingToken` (hash seul) et renvoie le nouveau `trackingUrl` par fragment HTTPS. **Ne révoque pas** les tokens actifs précédents par défaut : les liens déjà partagés restent valides jusqu'à leur expiration (pas de régression d'expérience client). L'envoi automatique par WhatsApp n'est pas présumé : la politique de transmission **est À CONFIRMER**.
   - **Régénération / révocation** : la régénération = révocation explicite d'un token (ou de tous les tokens actifs d'une commande) + émission d'un nouveau lien ; `revoked_at = now()` avec `AuditLog` sans secret, aucune suppression. Les liens révoqués renvoient `404` neutre.
8. **Remise au client et protections navigateur (Next.js App Router + Fastify)** :
   - `trackingUrl` dans le **corps JSON** de la réponse HTTPS : `https://<web>/suivi/<referenceCode>#t=<raw_token>`. Le fragment n'est **jamais transmis** aux serveurs Next.js/Fastify, n'apparaît ni dans les logs d'accès ni dans `Referer` ni dans les outils d'analyse.
   - **CSP stricte sur `/suivi`** : `default-src 'self' ; script-src 'self' (nonce ou 'strict-dynamic', sans 'unsafe-inline' ni 'unsafe-eval') ; connect-src 'self' <origin API> ; img-src 'self' data: ; style-src 'self' ; form-action 'none' ; base-uri 'none' ; frame-ancestors 'none' ; upgrade-insecure-requests`.
   - **Aucun script tiers non maîtrisé** sur la page de suivi : ni analytics, ni tag, ni pixel, ni CDN JS externe, ni widget non épinglé.
   - **Retrait du fragment après lecture** : un Client Component lit `window.location.hash` après hydratation, extrait `t=...`, puis appelle immédiatement `history.replaceState(null, '', window.location.pathname + window.location.search)` **avant** tout appel réseau ; le token ne vit qu'en mémoire JS le temps de la requête `GET /orders/:reference` avec l'en-tête `X-Tracking-Token` (jamais de query string).
   - **Pas de stockage durable** : ni `localStorage`, ni `sessionStorage`, ni IndexedDB, ni cookie, ni cache HTTP (`Cache-Control: no-store` sur la page et la réponse API).
   - En-tête `Referrer-Policy: no-referrer` + `<meta name="referrer" content="no-referrer">` ; CORS Fastify en liste blanche autorisant `X-Tracking-Token` ; **redaction pino** de cet en-tête ; interdiction d'écrire `raw_token`, `token_hash` ou `trackingUrl` dans les logs, `AuditLog`, `response_json`, query strings, cookies tiers ou événements analytiques.
   - Limite assumée : le fragment provenant d'un message partagé (ex. WhatsApp) reste une capability _bearer_ ; expiration et révocation en sont le filet de sécurité (ne jamais logguer ni mettre en cache).

- **Index** : `UNIQUE(token_hash)`, `(order_id, created_at)` (plusieurs tokens par commande), `(expires_at)` pour la purge.

### 3.12 Payment (ledger append-only — tentatives, confirmations, remboursements)

> **Décision corrigée** : **aucun champ `status` mutable**. Chaque ligne est un **fait financier immuable** écrit une seule fois (`kind` fixé à l'insertion). Les transitions d'une tentative sont représentées par l'ajout d'une nouvelle ligne rattachée (`origin_payment_id`), jamais par la modification d'une ligne existante. Voir `ARCHITECTURE.md` §6.6 et §6.8.

- **Rôle** : historique financier complet et auditable d'une commande, distinct de l'objet `Order`.
- **Champs** :
  - **[INDISPENSABLE]** : `id` (UUID), `order_id` FK `RESTRICT`, **`kind`** (`ATTEMPT` | `CONFIRMED` | `FAILED` | `VOID` | `REFUND`), **`amount_xof` (`BIGINT > 0`)**, `method` (`CASH` | `MOBILE_MONEY_MANUAL` | `OTHER_MANUAL`), `is_manual_confirmation` (`BOOL`), `created_at` (UTC).
  - **[OPTIONNEL mais obligatoire selon `kind`]** : `origin_payment_id` FK → `Payment` (`RESTRICT`) : obligatoire pour `CONFIRMED`/`FAILED`/`VOID` rattachés à un `ATTEMPT`, et pour `REFUND` rattaché au `CONFIRMED` remboursé ; `recorded_by_staff_user_id` FK ; `confirmed_at` **si `kind='CONFIRMED'`** ; `evidence` (preuve redactée) **si confirmation manuelle** ; `reason` **si `kind='REFUND'` ou `VOID`/`FAILED`** ; `provider`, `provider_reference`, `provider_evidence_json`, `provider_event_id` **si origine prestataire réelle** ; `notes`.
  - **Aucun `currency_code` ni `amount_minor_units`** : la devise est la constante informative unique `RestaurantConfig.currency_code = 'XOF'` ; chaque montant `*_xof` est un entier `BIGINT` en XOF (aucune sous-unité, aucune conversion).
- **Contraintes SQL** (migration SQL versionnée) :
  - `UNIQUE (id, order_id)` sur `Payment` pour permettre la **FK composite** `(origin_payment_id, order_id) REFERENCES "Payment"(id, order_id) ON DELETE RESTRICT` : une ligne ne peut jamais rattacher un résultat ou un remboursement à une ligne d'une **autre commande**.
  - `CHECK (amount_xof > 0)` ; `CHECK (is_manual_confirmation = FALSE OR recorded_by_staff_user_id IS NOT NULL)`
  - `CHECK (kind <> 'CONFIRMED' OR (confirmed_at IS NOT NULL AND ((is_manual_confirmation = TRUE AND recorded_by_staff_user_id IS NOT NULL AND evidence IS NOT NULL) OR (is_manual_confirmation = FALSE AND provider_event_id IS NOT NULL AND provider_reference IS NOT NULL))))` → **aucune confirmation sans preuve du mécanisme réel** (AGENTS §6.2).
  - `CHECK (kind NOT IN ('CONFIRMED','FAILED','VOID','REFUND') OR origin_payment_id IS NOT NULL)` et `CHECK (kind <> 'ATTEMPT' OR origin_payment_id IS NULL)`
  - `CHECK (kind <> 'REFUND' OR (recorded_by_staff_user_id IS NOT NULL AND reason IS NOT NULL))` → traçabilité de toute restitution.
  - `UNIQUE (provider, provider_reference)` (partiel `WHERE provider IS NOT NULL AND provider_reference IS NOT NULL`)
  - **Index partiel** : `UNIQUE (origin_payment_id) WHERE origin_payment_id IS NOT NULL AND kind IN ('CONFIRMED','FAILED','VOID')` → **exactement au plus un résultat terminal par `ATTEMPT`** ; **aucune contrainte d'unicité sur `origin_payment_id` pour `REFUND`**, afin d'autoriser plusieurs remboursements partiels.
  - **Trigger `BEFORE INSERT ON Payment` de cohérence du lien** : vérifie le `kind` de la ligne d'origine — `CONFIRMED`/`FAILED`/`VOID` → origine `ATTEMPT` et `origin.amount_xof = NEW.amount_xof` ; `REFUND` → origine `CONFIRMED` ; rejette sinon (`PAYMENT_ORIGIN_INVALID`). La FK composite garantit `origin.order_id = NEW.order_id`.
  - **Trigger `BEFORE INSERT ON Payment WHEN NEW.kind = 'REFUND'` de plafond** : dans cet ordre de verrous, `SELECT ... FROM "Order" WHERE id = NEW.order_id FOR UPDATE`, `SELECT ... FROM "Payment" WHERE id = NEW.origin_payment_id FOR UPDATE`, puis `SUM(amount_xof) ... WHERE kind='REFUND' AND origin_payment_id = NEW.origin_payment_id` ; si `NEW.amount_xof > origin.amount_xof - COALESCE(SUM, 0)` → `RAISE EXCEPTION 'REFUND_EXCEEDS_REMAINING'` (traduit en `422`). Défense en base contre les concurrences et les écritures directes (§3.12.1.4).
  - **Trigger `BEFORE UPDATE OR DELETE ON Payment`** → `RAISE EXCEPTION` (`PAYMENT_IMMUTABLE`).
- **Index** : `(order_id, created_at)`, `(kind)`, partiel `(provider, provider_reference)`, partiel `(origin_payment_id)` pour les terminal outcomes.

#### 3.12.1 Règles financières précises (déroulement complet)

0. **Ordre de verrous uniforme** : **toute** transaction qui écrit dans `Payment` commence par `SELECT ... FROM "Order" WHERE id = :order_id FOR UPDATE`, puis uniquement si besoin `SELECT ... FROM "Payment" WHERE id = :origin_id FOR UPDATE`. Cet ordre `Order` → `Payment` sérialise toutes les opérations financières d'une commande et exclut les deadlocks.

1. **Création d'un `ATTEMPT`** : `POST /admin/orders/:id/payments` avec `kind='ATTEMPT'`, `origin_payment_id = NULL`, `amount_xof > 0`, `method`, `recorded_by_staff_user_id`, `notes` éventuelles. Aucun encaissement n'est déclaré ; la ligne n'est **jamais modifiée** par la suite. Un `ATTEMPT` représente une intention de paiement (saisie en cours ou attente d'un événement prestataire réel), pas un encaissement.

2. **Enregistrement du résultat terminal (`CONFIRMED`, `FAILED` ou `VOID`)** : nouvelle ligne **distincte**, même `order_id`, `origin_payment_id = :attempt_id`, `amount_xof = ATTEMPT.amount_xof` (montant identique vérifié par trigger ; pour un autre montant, créer un nouvel `ATTEMPT` — aucune correction silencieuse).
   - **`CONFIRMED`** : `confirmed_at`, preuve obligatoire (en v1 `is_manual_confirmation = TRUE` + `recorded_by_staff_user_id` + `evidence` ; plus tard `provider_event_id` + `provider_reference` authentifiés), `CHECK` dédié (§3.12).
   - **`FAILED`** : refus/échec de la tentative ; `reason` ; aucun encaissement.
   - **`VOID`** : annulation de la tentative **avant confirmation** ; `reason` ; aucun encaissement et aucun remboursement.
   - **Contrainte « un seul résultat terminal par `ATTEMPT` »** : elle correspond exactement à la structure retenue — l'index partiel `UNIQUE (origin_payment_id) WHERE kind IN ('CONFIRMED','FAILED','VOID')` porte sur la colonne `origin_payment_id` de la **ligne résultat** qui pointe vers l'`ATTEMPT`. Un `ATTEMPT` ne peut donc avoir qu'un seul de ces trois résultats ; une seconde tentative de résultat échoue (`23505` → `409 PAYMENT_TERMINAL_ALREADY_RECORDED`). Les lignes `REFUND` utilisent la même colonne mais pointent vers un `CONFIRMED` et **ne sont pas couvertes** par cet index partiel : elles restent multiples par design.

3. **Rattachement et remboursements partiels** : `POST /admin/payments/:id/refund` (`:id` = ligne `CONFIRMED`) crée une nouvelle ligne `kind='REFUND'`, `origin_payment_id = :id`, `amount_xof > 0`, `recorded_by_staff_user_id`, `reason`. La `FK` composite `(origin_payment_id, order_id)` et le trigger de cohérence garantissent que `:id` est bien un `CONFIRMED` de la même commande. La ligne `CONFIRMED` d'origine **reste inchangée** ; l'absence d'unicité sur `(origin_payment_id) WHERE kind='REFUND'` autorise **plusieurs remboursements partiels** successifs.

4. **Plafond de remboursement (calcul et sérialisation)** :
   - **Calcul** : `deja_rembourse = SUM(amount_xof) WHERE kind='REFUND' AND origin_payment_id = :origin_id` ; exiger `0 < amount_xof <= origin.amount_xof - deja_rembourse`. En SQL, `SUM(bigint)` renvoie `numeric` (pas de débordement `BIGINT` sur la somme) ; côté service, le calcul est fait en `BigInt`.
   - **Exemple** : `CONFIRMED` de `1500` → `REFUND` `500` → reste `1000` → `REFUND` `400` → reste `600` → un `REFUND` de `600` passe, un `REFUND` de `601` est rejeté (`422 REFUND_EXCEEDS_REMAINING`).
   - **Sérialisation des remboursements concurrents** : le verrou `Order FOR UPDATE` est détenu jusqu'au `COMMIT` par la première transaction ; la seconde transaction (et le trigger `BEFORE INSERT ON Payment WHEN NEW.kind='REFUND'` qui reprend `Order FOR UPDATE`, puis `Payment FOR UPDATE`, puis `SUM(...)`) **attend** ce verrou. En `READ COMMITTED`, chaque instruction postérieure à l'attente prend un nouvel instantané : la seconde transaction voit le `REFUND` déjà commité, recalcule le reste et rejette si le plafond est dépassé. Le trigger protège aussi contre une écriture SQL directe contournant le service.
   - **Règle complémentaire RECOMMANDATION** : pas de surpaiement en v1 (`SUM(CONFIRMED) <= Order.total_xof`) ; l'acceptation d'un excédent est **À CONFIRMER** (elle exigerait une révision de `PaymentStatus` §4).

5. **Échec d'un remboursement** : rejet pour plafond dépassé, montant invalide, origine non `CONFIRMED` ou `Idempotency-Key` réutilisée → `422`/`409`, **`ROLLBACK` complet** de la transaction : aucune ligne `Payment`, aucune ligne `AuditLog`, ligne `IdempotencyRecord IN_PROGRESS` annulée (même clé réessayable avec un montant corrigé). Aucun état « remboursement en cours » n'existe dans le ledger : en v1, la restitution réelle est effectuée **avant** l'enregistrement de la ligne `REFUND` (avec preuve), conformément à la saisie manuelle ; une future intégration prestataire utilisera un pattern « intention + événement authentifié » documenté séparément, sans ligne `REFUND` mutable qui modifierait `net_collected_xof`.

6. **Montant net encaissé (sans double comptabilisation)** : `net_collected_xof = SUM(amount_xof) FILTER (WHERE kind='CONFIRMED') - SUM(amount_xof) FILTER (WHERE kind='REFUND')` sur la commande, en `BigInt`. Garanties : chaque `CONFIRMED` est rattaché 1:1 à un `ATTEMPT` distinct (index partiel), chaque `REFUND` est rattaché à un seul `CONFIRMED` avec un plafond cumulé `<=` ce `CONFIRMED`, `ATTEMPT`/`FAILED`/`VOID` contribuent `0` → `net_collected_xof >= 0` et aucune ligne n'est comptée deux fois. Plusieurs `CONFIRMED` pour une même commande (paiements partiels) sont additionnés ; `PaymentStatus` en déduit `PARTIALLY_PAID` / `PAID` selon §4.

7. **`PaymentStatus` dérivé à la lecture** (§4) : fonction de `net_collected_xof`, `Order.total_xof`, `SUM(REFUND)` et de l'existence d'un `ATTEMPT` sans résultat terminal. **Aucune colonne dénormalisée sur `Order`**, aucune transition automatique de `OrderStatus`.

8. **Distinction nette : annulation de commande vs annulation de tentative vs remboursement** :

   | Action                                   | Couche                             | Représentation                                                    | Encaisse ?                             |
   | ---------------------------------------- | ---------------------------------- | ----------------------------------------------------------------- | -------------------------------------- |
   | **Annulation de commande**               | Opérationnelle                     | `Order.status = CANCELLED` + `OrderStatusHistory` (auteur, motif) | ne modifie pas le ledger par elle-même |
   | **Annulation d'une tentative**           | Financière, **avant confirmation** | nouvelle ligne `VOID` (`origin_payment_id → ATTEMPT`)             | non ; **aucun remboursement**          |
   | **Remboursement d'un paiement confirmé** | Financière, **après confirmation** | nouvelle ligne `REFUND` (`origin_payment_id → CONFIRMED`)         | restitution partielle/totale           |
   | **Échec d'une tentative**                | Financière                         | nouvelle ligne `FAILED` (`origin_payment_id → ATTEMPT`)           | non                                    |
   | **`CONFIRMED`**                          | Financière                         | nouvelle ligne liée à l'`ATTEMPT` + preuve                        | **oui**                                |
   - **Aucune règle commerciale inventée** : qui peut annuler, à quel moment, et si l'annulation entraîne `VOID`, `REFUND` ou rien du tout relève de décisions **À CONFIRMER**. Aucun déclenchement automatique `CANCELLED → VOID/REFUND`.

9. **Traçabilité** : chaque `INSERT` dans `Payment` et son `AuditLog` sont écrits **dans la même transaction** (acteur, `order_id`, `payment_id`, `kind`, `amount_xof`, `origin_payment_id`, `reason`/`evidence` redactée, horodatage UTC), sans secrets ni PII superflus ; consultation via `GET /admin/orders/:id/payments` + `GET /admin/audit-logs`. L'historique financier est immuable : toute correction = nouvelle ligne explicitement liée, jamais une mise à jour.

#### 3.12.2 Paiements manuels vs fournisseur externe — limites du modèle initial

- **Distinction des quatre cas** :
  - **Paiement manuel local** : saisie par le personnel dans le back-office (`is_manual_confirmation = TRUE` + `recorded_by_staff_user_id` + `evidence`). La confirmation est déclarée localement, sans événement tiers. Preuve obligatoire (règle À CONFIRMER : reçu, capture d'écran, attestation).
  - **Paiement fournisseur externe (V1 : non intégré)** : opération effectuée par un prestataire de paiement (Mobile Money, carte, etc.). Le serveur n'a pas de preuve directe de l'encaissement ; il enregistre une ligne `CONFIRMED` uniquement sur événement authentifié du prestataire (`provider_event_id` + `provider_reference` vérifiés), jamais sur la seule déclaration du client.
  - **Remboursement local** : restitution enregistrée localement (`REFUND`, `origin_payment_id → CONFIRMED`, auteur + motif).
  - **Remboursement demandé à un fournisseur externe (V1 : non intégré)** : le serveur déclenche une demande de restitution auprès du prestataire et enregistre une ligne `REFUND` uniquement sur événement de confirmation du prestataire, jamais sur la seule demande d'envoi.

- **Problème de cohérence : confirmation fournisseur sans enregistrement serveur** :
  Si un fournisseur confirme une opération (encaissement ou restitution) mais que le serveur s'arrête avant d'insérer la ligne `Payment` correspondante dans PostgreSQL, l'état financier réel (chez le fournisseur) et l'état du ledger (dans PostgreSQL) divergent. **Aucune opération externe n'est présentée comme réussie sur la seule base d'une réponse non vérifiée** : le serveur doit recevoir et vérifier un événement/idempotency-key du fournisseur avant d'écrire `CONFIRMED` ou `REFUND`.

- **Mécanismes nécessaires avant toute intégration externe** :
  - **Identifiants de référence du fournisseur** : `provider` (nom/code du prestataire), `provider_reference` (référence externe de l'opération), `provider_event_id` (identifiant de l'événement de notification/webhook). Contrainte `UNIQUE (provider, provider_reference)` partielle pour éviter le double traitement d'une même opération externe.
  - **Idempotence des appels externes** : toute émission vers un fournisseur est protégée par `IdempotencyRecord` (même clé d'idempotence pour les tentatives de paiement/remboursement externes), afin de ne pas déclencher deux opérations externes pour une même intention.
  - **Vérification des notifications/webhooks** : un webhook du fournisseur est authentifié (signature, secret partagé) avant d'être utilisé pour confirmer une ligne `Payment`. Une notification non authentifiée est rejetée.
  - **Rapprochement périodique avec le fournisseur** : job de réconciliation comparant les opérations enregistrées dans `Payment` avec l'historique fournisseur (export, API de consultation). Les écarts font l'objet d'une intervention manuelle tracée (`AuditLog`), jamais d'une correction silencieuse.
  - **Gestion des opérations dont le résultat est inconnu** : si le résultat d'une opération externe est incertain (timeout, réponse ambiguë), aucune ligne terminale n'est écrite ; l'`ATTEMPT` reste sans résultat terminal et fait l'objet d'une vérification manuelle avant toute décision. Un nouvel `ATTEMPT` peut être créé pour une nouvelle tentative, mais jamais une correction silencieuse d'une ligne existante (ledger append-only).
  - **Traçabilité et réconciliation** : chaque écriture `Payment` liée à un fournisseur produit une ligne `AuditLog` dans la même transaction (acteur, `order_id`, `payment_id`, `kind`, `amount_xof`, `origin_payment_id`, `provider_reference`, `provider_event_id`). Le rapprochement est documenté et conservable.

- **Limites du modèle initial (V1)** :
  - Aucun fournisseur externe n'est choisi ni intégré en V1. Seuls les paiements manuels locaux sont pris en charge.
  - Les champs `provider`, `provider_reference`, `provider_evidence_json`, `provider_event_id` sont présents dans le schéma mais restent optionnels et non exploités tant qu'aucun prestataire n'est confirmé.
  - Toute intégration externe fera l'objet d'une spécification séparée avant implémentation, avec les mécanismes ci-dessus (référence fournisseur, idempotence externe, vérification webhook, rapprochement).

- **Rôle** : exécution réelle d'une livraison, avec cycle de vie propre. **Aucune ligne pour un retrait ; obligation d'une ligne unique pour chaque commande `DELIVERY`.**
- **Champs** : `id` (UUID), `order_id` FK `UNIQUE NOT NULL REFERENCES "Order"(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `status` (`DeliveryStatus`), `address_line`, `created_at` **[INDISPENSABLE]** ; `zone`, `instructions`, `assigned_to_staff_user_id` FK (1 livreur, plusieurs ou propriétaire), `dispatched_at`, `delivered_at`, `failed_at` **[OPTIONNEL]**. `delivery_fee_xof` reste sur `Order` (montant facturé figé), non dupliqué.
- **Invariant à garantir sur toute transaction commitée** :
  - `Order.fulfillment_mode = 'PICKUP'` ⟺ `COUNT(Delivery WHERE order_id = Order.id) = 0`
  - `Order.fulfillment_mode = 'DELIVERY'` ⟺ `COUNT(Delivery WHERE order_id = Order.id) = 1`
  - **Pourquoi `UNIQUE(order_id)` ne suffit pas** : il interdit au plus une ligne mais **n'impose pas l'existence** d'une ligne pour `DELIVERY` (une commande `DELIVERY` sans `Delivery`, ou la suppression de l'unique `Delivery`, passeraient), et ne dit rien de `PICKUP` → 0. L'invariant complet exige un **trigger de contrainte différé** en plus du verrouillage et de l'interdiction de suppression.

#### 3.13.1 Protection PostgreSQL complète (migrations SQL versionnées)

Toutes les contraintes ci-dessous sont créées par **migration SQL personnalisée versionnée** (hors `schema.prisma`), relues et testées sur base de test (AGENTS §8).

1. **Ordre de verrous uniforme `Order` → `Delivery`** : **toute** transaction applicative qui lit/écrit une `Delivery` (création, modification d'adresse/statut/assignation, suppression exceptionnelle) commence par `SELECT ... FROM "Order" WHERE id = :order_id FOR UPDATE`. Aucune transaction ne prend jamais un verrou `Delivery` avant son `Order` : cet ordre unique exclut les deadlocks et sérialise toute course avec un changement de `fulfillment_mode`.

2. **Triggers immédiats `BEFORE` (contrôle à l'écriture)** :
   - `BEFORE INSERT OR UPDATE ON Delivery` : `SELECT fulfillment_mode INTO v_mode FROM "Order" WHERE id = NEW.order_id FOR UPDATE ;` (sous `READ COMMITTED`, attend toute transaction concurrente détenant `Order` puis relit la version **commitée**) ; si `v_mode <> 'DELIVERY'` → `RAISE EXCEPTION 'DELIVERY_ON_PICKUP_ORDER'`. Pour `UPDATE`, la même règle s'applique sur `NEW.order_id` ; si `NEW.order_id <> OLD.order_id`, les deux lignes `Order` (ancienne et nouvelle) sont verrouillées dans l'**ordre croissant de leur `id`** avant tout contrôle.
   - `BEFORE UPDATE OF order_id ON Delivery` : si `NEW.order_id <> OLD.order_id` → `RAISE EXCEPTION 'DELIVERY_ORDER_ID_IMMUTABLE'` (**v1 : réaffectation interdite** ; défense en profondeur ci-dessous si un jour autorisée).
   - `BEFORE DELETE ON Delivery` : `RAISE EXCEPTION 'DELIVERY_DELETE_FORBIDDEN'` — **suppression physique ordinaire interdite** ; les corrections passent par la mise à jour des champs/statut de la `Delivery`. Une suppression de réparation de données n'est possible que par **migration SQL versionnée explicitement auditée** (sauvegarde + `AuditLog`, désactivation temporaire du trigger dans la transaction de migration), jamais par le code applicatif ni une requête ad hoc.
   - `BEFORE UPDATE OF fulfillment_mode ON Order` : si `OLD.fulfillment_mode='DELIVERY' AND NEW.fulfillment_mode='PICKUP'` → `PERFORM 1 FROM "Delivery" WHERE order_id = OLD.id FOR UPDATE ;` puis `IF EXISTS (SELECT 1 FROM "Delivery" WHERE order_id = OLD.id) THEN RAISE EXCEPTION 'PICKUP_WITH_DELIVERY'; END IF ;`. La ligne `Order` étant déjà verrouillée par l'`UPDATE`, l'ordre `Order` → `Delivery` est respecté.

3. **Triggers de contrainte différés (`DEFERRABLE INITIALLY DEFERRED`) — garantie d'existence au `COMMIT`** :
   - `CREATE CONSTRAINT TRIGGER order_delivery_invariant AFTER INSERT OR UPDATE OF fulfillment_mode ON "Order" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_delivery_invariant() ;`
   - `CREATE CONSTRAINT TRIGGER delivery_order_invariant AFTER INSERT OR UPDATE OF order_id OR DELETE ON "Delivery" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_delivery_order_invariant() ;`
   - La fonction vérifie, pour la (ou les) `Order.id` concernées (`NEW.id`, et `OLD.order_id`/`NEW.order_id` pour `Delivery`), au moment du `COMMIT` :
     | `fulfillment_mode` | `COUNT(Delivery)` attendu | Sinon                                                                                                      |
     | ------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------------- |
     | `PICKUP`           | `0`                       | `RAISE EXCEPTION 'PICKUP_WITH_DELIVERY'`                                                                   |
     | `DELIVERY`         | `1`                       | `0` → `'DELIVERY_WITHOUT_DELIVERY'` ; `> 1` → `'MULTIPLE_DELIVERIES_FOR_ORDER'` (déjà bloqué par `UNIQUE`) |
   - **Pourquoi différé** : un trigger `AFTER INSERT` immédiat sur `Order` rejetterait le flux normal (`Order` inséré avant sa `Delivery` dans la même transaction) et empêcherait toute correction multi-instructions. Le contrôle différé autorise les états intermédiaires **dans** la transaction mais **garantit l'invariant à la validation**. La transaction détient le verrou `Order` jusqu'au `COMMIT` : les écritures concurrentes sur `Order` et toute insertion de `Delivery` (qui exige `Order FOR UPDATE`) sont sérialisées, si bien que le comptage au `COMMIT` est stable sans verrou supplémentaire.
   - **Prisma** : Prisma Migrate exécute ces définitions depuis un fichier `.sql` versionné ; `$transaction` utilise `READ COMMITTED`, les triggers différés se déclenchent au `COMMIT` et l'erreur remontée par le pilote est traduite par le service en `422 ORDER_DELIVERY_INVARIANT_VIOLATION` (les tests doivent faire échouer `commit()`, pas l'`INSERT`).

4. **Les sept cas couverts** :
   1. **Création `DELIVERY` sans `Delivery`** : dans le service, `Order` + `Delivery` + `IdempotencyRecord` sont insérés dans **une seule transaction** → succès avec 1 `Delivery`. En cas d'omission (bug ou SQL direct), le trigger différé lève `DELIVERY_WITHOUT_DELIVERY` au `COMMIT` → **aucune commande commitée**.
   2. **Suppression d'une `Delivery` d'une commande `DELIVERY`** : `BEFORE DELETE` lève `DELIVERY_DELETE_FORBIDDEN` immédiatement ; si suppression autorisée uniquement par migration d'exception (trigger désactivé), le trigger différé sur `Delivery` vérifie l'ancienne commande au `COMMIT` et lève `DELIVERY_WITHOUT_DELIVERY`.
   3. **Passage `DELIVERY` → `PICKUP`** : avec une `Delivery` existante, `BEFORE UPDATE OF fulfillment_mode` lève `PICKUP_WITH_DELIVERY` (et le trigger différé confirmerait l'invariant au `COMMIT`). **Aucun endpoint API v1 ne modifie `fulfillment_mode`.**
   4. **Passage `PICKUP` → `DELIVERY`** : aucun endpoint API v1 ; en écriture directe, soit la même transaction insère aussi la `Delivery` (le `BEFORE INSERT` lit `DELIVERY`, le contrôle différé valide 1 ligne), soit le `COMMIT` échoue avec `DELIVERY_WITHOUT_DELIVERY` → jamais `DELIVERY` sans livraison.
   5. **Deux créations concurrentes de `Delivery`** : les deux transactions acquirent `Order FOR UPDATE` (service + `BEFORE INSERT`) ; la première committe, la seconde relit `DELIVERY` puis échoue sur `UNIQUE(order_id)` (`23505`) → **exactement 1 ligne**.
   6. **Modification concurrente de `Order.fulfillment_mode` et d'une écriture `Delivery`** : ordre unique `Order` → `Delivery`.
      - Si `UPDATE Order → PICKUP` prend `Order` en premier : l'écriture `Delivery` bloque sur `Order FOR UPDATE` ; après commit `PICKUP`, le `BEFORE` lit `PICKUP` et rejette → état commité **`PICKUP`, 0 `Delivery`**.
      - Si l'écriture `Delivery` prend `Order` en premier : `UPDATE Order → PICKUP` bloque ; après commit de la `Delivery`, le `BEFORE UPDATE OF fulfillment_mode` verrouille la `Delivery` existante et rejette → état commité **`DELIVERY`, 1 `Delivery`**.
        → **jamais `PICKUP + Delivery`**, sans deadlock (aucun chemin ne verrouille `Delivery` avant `Order`).
   7. **Changement de `order_id` sur une `Delivery`** : interdit en v1 (`DELIVERY_ORDER_ID_IMMUTABLE`) ; `UNIQUE(order_id)`, FK `RESTRICT` et triggers différés sur `OLD.order_id` **et** `NEW.order_id` constituent une défense en profondeur. Si la règle était un jour levée, la transaction devrait verrouiller les deux `Order` en ordre croissant d'`id` et satisfaire l'invariant sur les deux commandes (l'ancienne perdant sa livraison devrait passer à `PICKUP` dans la même transaction).

5. **API v1** : aucun endpoint de changement de `fulfillment_mode`, aucun endpoint de suppression de `Delivery` ; les triggers protègent contre les écritures directes et les évolutions futures.

- **Index** : `UNIQUE(order_id)` (contrainte d'unicité + index), `(status)`, `(assigned_to_staff_user_id)`.

### 3.14 LoyaltyAccount / LoyaltyTransaction (principes conservés)

- **LoyaltyAccount** : `id`, `customer_account_id` FK `UNIQUE`, `is_active` **[INDISPENSABLE]** ; `balance` **[OPTIONNEL / selon règle validée : points ou compteur de commandes qualifiantes]**, `tier`, `updated_at` **[OPTIONNEL]**. Aucune donnée commerciale inventée.
- **LoyaltyTransaction** : `id`, `loyalty_account_id` FK, `type` (`EARN`|`REDEEM`|`ADJUST`|`EXPIRE`|`REVERSE`), `created_at` **[INDISPENSABLE]** ; `order_id` FK **[OPTIONNEL]**, `delta` (entier signé ou valeur + type, **à figer avec la règle**), `reason`, `created_by_staff_user_id` FK **[OPTIONNEL]**.
- **Contraintes** : `UNIQUE(loyalty_account_id, order_id, type)` ; protection par `IdempotencyRecord` pour toute mutation ; **append-only**.
- **Règles** : uniquement `CustomerAccount` authentifié et éligible ; commande invitée jamais créditée automatiquement ; pas de fusion d'historique invité par téléphone ; commande annulée/non qualifiante → pas de récompense, et si un mouvement existait → `REVERSE` compensatoire ; seuils/récompense/expiration **À CONFIRMER**.

### 3.15 WasteRecord

- **Rôle** : saisie simple d'invendus/pertes.
- **Champs** : `id`, `product_name_snapshot`, `quantity` (`INTEGER > 0`, nombre d'articles/portions entiers), `reason`, `recorded_by_staff_user_id` FK, `occurred_at` **[INDISPENSABLE]** ; `product_id` FK `SET NULL`, `notes` **[OPTIONNEL]**.
- **Motifs V1** : `SPOILAGE`, `UNSOLD`, `PREPARATION_ERROR`, `DAMAGED`, `QUALITY_ISSUE`, `OTHER` ; `notes` permet de préciser un cas `OTHER`.
- **Snapshot produit** : si `product_id` est fourni, le nom est copié depuis le produit côté serveur ; sinon `product_name_snapshot` est saisi par le personnel.
- **Index** : `(occurred_at DESC)`, `(product_id)`. Pas de gestion de stock complète en v1.

### 3.16 AuditLog

- **Rôle** : traçabilité des actions sensibles, consultation en lecture seule.
- **Champs** : `id`, `actor_type` (`STAFF`|`SYSTEM`|`CUSTOMER`), `action`, `entity_type`, `created_at` **[INDISPENSABLE]** ; `actor_id`, `entity_id`, `before_json`, `after_json`, `ip`, `request_id` **[OPTIONNEL]**. Référence polymorphe **logique et contrôlée** (pas de FK générique), redaction obligatoire avant écriture.
- **Contenu financier obligatoire** : toute écriture dans `Payment` (y compris `ATTEMPT`, `FAILED`, `VOID`, `CONFIRMED`, `REFUND`) journalise `order_id`, `payment_id`, `kind`, `amount_xof`, `origin_payment_id` et l'acteur ; aucun token de suivi, mot de passe, refresh token ni donnée personnelle inutile.
- **Index** : `(entity_type, entity_id)`, `(created_at DESC)`, `(actor_type, actor_id)`.

### 3.17 GuestOrderSession (identité de session invité — source de `actor_scope`)

> **RECOMMANDATION** à valider. Remplace toute dérivation de l'identité invité depuis le téléphone. Voir `ARCHITECTURE.md` §6.2 et §6.8. Aucune donnée personnelle dans cette table : c'est une **capability de navigateur**, pas un compte client (cohérence `CAHIER_DES_CHARGES.md` §4.2/§4.3).

- **Rôle** : fournir une identité aléatoire, **générée et vérifiée côté serveur**, stable pour les répétitions de requêtes d'un même navigateur, et isolée entre deux invités même s'ils saisissent le même téléphone.
- **Champs** : `id` (UUID PK, généré par le serveur — valeur utilisée dans `GUEST:<id>`), `token_hash` **[INDISPENSABLE, UNIQUE]** = `HMAC-SHA256(IDEMPOTENCY_SCOPE_SECRET_V<n>, cookie_brut)`, `token_key_version` (`SMALLINT`, version de la clé HMAC utilisée au hachage), `created_at`, `expires_at`, `last_seen_at` (UTC) **[INDISPENSABLE]** ; `revoked_at` **[OPTIONNEL]**. **Aucun `phone`, `name`, `email` ni `customer_account_id`.**
- **Contraintes SQL** : `UNIQUE(token_hash)` ; `CHECK (expires_at > created_at)` ; `CHECK (revoked_at IS NULL OR revoked_at >= created_at)`.
- **Index** : `UNIQUE(token_hash)`, `(expires_at)` pour la purge.

#### Pré-initialisation de la session invité (flux recommandé pour éviter la duplication d'intention)

Pour éviter qu'une réponse HTTP perdue (cookie non reçu par le navigateur) ne force une nouvelle session et un nouvel `actor_scope` — ce qui risquerait deux commandes pour une seule intention — la session invitée peut être **pré-initialisée** avant la commande :

1. **Demande de session** : le navigateur appelle un endpoint dédié (ex. `POST /guest-session/init`). Le serveur génère 32 octets aléatoires cryptographiques (base64url, 256 bits), crée la ligne `GuestOrderSession` (uniquement `token_hash` + `token_key_version`), et renvoie `Set-Cookie: __Host-guest_sid=<cookie_brut>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=<TTL>`. Aucun identifiant de session invité n'est accepté depuis le corps, la query ou un en-tête client.
2. **Conservation du cookie** : le navigateur stocke le cookie via son mécanisme sécurisé (`HttpOnly` → inaccessible au JS, donc pas de `localStorage` ; `Secure` en HTTPS ; `SameSite=Strict`).
3. **Commande** : le navigateur envoie `POST /orders` avec son `Idempotency-Key` ; le cookie `__Host-guest_sid` est transmis automatiquement. Le serveur calcule l'HMAC du cookie avec la version de clé enregistrée, retrouve `token_hash`, exige `revoked_at IS NULL AND expires_at > now()`, met à jour `last_seen_at` et réutilise le même `id`.
4. **Nouvelle tentative** : si le navigateur réessaie `POST /orders` avec la même clé et le même cookie, il retrouve le même `actor_scope` (`GUEST:<id>`) et reçoit la réponse idempotente sans doublon.

#### Fonctionnement en cas de perte de la réponse d'initialisation

- Si la réponse `Set-Cookie` de l'étape 1 n'arrive jamais au navigateur, le navigateur ne possède pas le cookie. Lors de `POST /orders`, le serveur ne trouve aucune session valide et en crée une nouvelle (nouvel `id`, nouvel `actor_scope`). La commande créée est liée à cette nouvelle session ; la session orpheline (sans commande) peut être purgée après expiration. **Il n'y a pas de duplication de commande** : l'absence de cookie signifie qu'aucune commande n'a été créée pour l'intention précédente.
- Si la commande a été créée en base (transaction commitée) mais que le navigateur n'a pas reçu le cookie, le navigateur peut réinitialiser une session et passer une nouvelle commande avec une nouvelle clé : deux commandes distinctes, deux intentions distinctes. Le serveur ne peut pas deviner qu'une intention antérieure a abouti sans le cookie. La duplication n'est possible que si le navigateur réutilise **à la fois** le même `Idempotency-Key` **et** le même cookie valide — ce qui est le cas nominal de reprise.

#### Validation du cookie et gestion des sessions expirées

- **Validation** : le serveur calcule `HMAC-SHA256(IDEMPOTENCY_SCOPE_SECRET_V<version>, cookie_brut)` avec la `token_key_version` stockée sur la ligne, recherche par `token_hash`, exige `revoked_at IS NULL AND expires_at > now()`. Le cookie brut n'est jamais stocké ni loggué.
- **Session expirée ou révoquée** : une nouvelle session est créée avec un nouvel `id`. Les réponses idempotentes de l'ancienne session ne sont plus restituables (aucun risque de fuite inter-acteur ; le client doit utiliser une nouvelle `Idempotency-Key`). Les commandes déjà créées restent intactes et liées à leur `guest_session_id` historique.

#### Protection CSRF et validation de l'origine

- `POST /orders` et l'endpoint d'initialisation de session sont protégés par CSRF : vérification de l'en-tête `Origin` (ou `Referer`) contre l'origine autorisée, plus un jeton CSRF ou un en-tête dédié à figer LOT 2/4. `SameSite=Strict` limite l'envoi automatique du cookie dans les requêtes cross-site.
- Le cookie `__Host-guest_sid` n'est jamais envoyé par le navigateur sur une requête cross-origin sans l'accord de `SameSite=Strict`, réduisant le risque de requête forgée.

#### Conservation des sessions associées à des commandes

- `Order.guest_session_id` est une FK `RESTRICT` vers `GuestOrderSession(id)` : une session invitée liée à au moins une commande **ne peut pas être purgée** tant que la commande existe. Cela empêche la perte de l'association commande ↔ session.
- Les sessions **sans commande associée** peuvent être purgées après expiration (politique de rétention À CONFIRMER).
- La purge ne touche jamais aux `Order`, `Payment`, `OrderStatusHistory` ni `AuditLog`.

#### Rotation des clés HMAC

- La clé HMAC utilisée pour hacher le cookie est versionnée (`IDEMPOTENCY_SCOPE_SECRET_V<n>`), stockée sur la ligne via `token_key_version`.
- Lors de la validation, la version enregistrée sur la ligne est utilisée ; il n'est **pas** possible de ré-hacher un cookie sans sa valeur brute (le cookie brut n'est pas conservé). Voir C24 pour la stratégie de rotation complète.
- Une session hachée avec une ancienne clé reste valide tant que l'ancienne clé est conservée pour la vérification.

#### Isolement des sessions invités

- Une session pré-initialisée ne peut pas être utilisée pour récupérer les commandes d'un autre invité : l'authentification de la session se fait par le cookie `__Host-guest_sid` (capability porteur), et `Order.guest_session_id` lie chaque commande à la session qui l'a créée. L'accès à `GET /orders/:reference` par un invité passe par `OrderTrackingToken` (vérifié par HMAC), jamais par le téléphone ou par une supposition d'appartenance à une session.

- **Authentification subséquente** : si le visiteur s'authentifie ensuite (`CUSTOMER`), `actor_scope` passe à `CUSTOMER:<id>` et le cookie `__Host-guest_sid` est effacé ; **aucune fusion automatique** des commandes invitées par téléphone (vérification explicite ultérieure).

- **Conservation et expiration** :
  - Serveur : uniquement `token_hash` + `token_key_version` + métadonnées horodatées en PostgreSQL ; le cookie brut n'est jamais stocké ni loggué (ni dans `IdempotencyRecord.response_json`, ni dans `AuditLog`, ni dans les événements analytiques).
  - Navigateur : cookie `HttpOnly` (inaccessible au JS, donc pas de `localStorage`), `Secure`, `SameSite=Strict` ; protection CSRF sur `POST /orders` (vérification `Origin` + jeton ou en-tête dédié, à figer LOT 2/4).
  - Validité : proposition **30 jours**, **À CONFIRMER** ; `expires_at` en UTC, renouvelable de 30 jours lors d'une création de commande réussie sans changer `id` ; `revoked_at` sur anomalie ; purge des lignes expirées **sans commande associée** au-delà d'une rétention **À CONFIRMER** (sans toucher aux commandes ni à l'audit, compatible avec `ON DELETE RESTRICT`). Rate-limit sur la création de session et sur `POST /orders` (Redis facultatif, dégradé sans bloquer).
- **Lien avec `Order` et `OrderTrackingToken`** : `Order.guest_session_id` FK nullable → `GuestOrderSession(id)` `RESTRICT` pour une commande invitée (`NULL` pour une commande authentifiée ou saisie manuellement par le personnel). Ce lien autorise l'**action explicite de renvoi du lien de suivi** à la session qui a créé la commande (§3.11.8), sans jamais utiliser le téléphone comme preuve d'appartenance.

---

## 4. Enums et dérivations (RECOMMANDATION, à valider avant implémentation)

- **`OrderStatus` (proposition à valider avant LOT 4, cahier des charges §7.2)** : `PENDING` (créée) → `CONFIRMED` → `PREPARING` → `READY` → `COMPLETED` ; `CANCELLED` depuis `PENDING`/`CONFIRMED` (périmètre annulation client **À CONFIRMER**). Transitions vérifiées en transaction (`UPDATE ... WHERE status = ...`), historisées dans `OrderStatusHistory`. **Aucune transition automatique déclenchée par `PaymentStatus`, aucun délai ni seuil commercial inventé.**
- **`PaymentStatus` (calculé à la lecture, jamais stocké)** : avec `total = Order.total_xof`, `confirmed = SUM(Payment.amount_xof) WHERE kind='CONFIRMED'`, `refunded = SUM(Payment.amount_xof) WHERE kind='REFUND'`, `net = confirmed - refunded` (tout en `BigInt`, `net >= 0` garanti par le plafond de remboursement), et `openAttempt = EXISTS(ATTEMPT sans CONFIRMED/FAILED/VOID)` :
  | Ordre | `PaymentStatus`      | Première condition satisfaite                                                                                                                                                    |
  | ----- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | 1     | `VOID`               | `confirmed = 0` et `EXISTS(VOID)` et `OrderStatus = CANCELLED` (utilité exacte **À CONFIRMER** : `VOID` peut aussi rester uniquement un `Payment.kind` sans statut agrégé dédié) |
  | 2     | `PENDING`            | `confirmed = 0` et `openAttempt` (informationnel : tentative non encore confirmée, **pas** une promesse d'encaissement)                                                          |
  | 3     | `UNPAID`             | `confirmed = 0` et `refunded = 0` (aucune tentative ouverte ; uniquement `FAILED`/`VOID` le cas échéant)                                                                         |
  | 4     | `REFUNDED`           | `refunded > 0` et `net = 0`                                                                                                                                                      |
  | 5     | `PARTIALLY_REFUNDED` | `refunded > 0` et `0 < net < total`                                                                                                                                              |
  | 6     | `PAID`               | `net = total` (surpaiement refusé par défaut, à confirmer)                                                                                                                       |
  | 7     | `PARTIALLY_PAID`     | `0 < net < total` et `refunded = 0`                                                                                                                                              |
  - `ATTEMPT`, `FAILED` et `VOID` ne contribuent jamais à `net`. **Aucune mise à jour automatique de `OrderStatus`** sur variation de `PaymentStatus`.
- **`DeliveryStatus` (proposition à valider avant LOT 6)** : `PENDING` → `ASSIGNED` → `IN_TRANSIT` → `DELIVERED` | `FAILED` ; `CANCELLED` depuis `PENDING`/`ASSIGNED` ; existe uniquement si une `Delivery` existe (jamais pour `PICKUP`).
- **`PaymentKind`** : `ATTEMPT`, `CONFIRMED`, `FAILED`, `VOID`, `REFUND` (immuable par ligne).
- **`PaymentMethod`** : `CASH`, `MOBILE_MONEY_MANUAL`, `OTHER_MANUAL` (saisie manuelle clairement distinguée d'une confirmation prestataire ; aucun moyen non confirmé présumé actif).
- **`FulfillmentMode`** : `PICKUP`, `DELIVERY`.

---

## 5. Index & performance (cibles initiales, justifiées)

- Commandes : `UNIQUE(reference_code)`, `(status, placed_at DESC)`, `(customer_account_id)`, `(guest_session_id)`, `(customer_phone)`, `(placed_at DESC)`.
- Sessions invité / suivi : `UNIQUE(GuestOrderSession.token_hash)`, `(expires_at)`, `UNIQUE(OrderTrackingToken.token_hash)`, `(order_id, created_at)`, `(expires_at)`.
- Catalogue : `UNIQUE(slug)`, `(category_id, is_active, is_available, position)`.
- RBAC : PK `(staff_user_id, role_id)` et PK `(role_id, permission_id)` couvrent le chemin d'autorisation ; `(role_id, staff_user_id)` sur `StaffUserRole` pour la garde dernier OWNER ; pas d'index inverse sur `RolePermission` en v1.
- Sécurité : `UNIQUE(token_hash)` (`RefreshSession`, `OrderTrackingToken`), `(family_id)`, `(operation, actor_scope, key)` (`IdempotencyRecord`).
- Paiements/livraisons : `(order_id, created_at)`, `(kind)`, index partiels `(origin_payment_id)` et `(provider, provider_reference)`, `UNIQUE(Delivery.order_id)`.
- Ne pas sur-indexer avant mesure sur données réelles.

## 6. Règles de suppression et conservation

- FK `RESTRICT` par défaut ; `CASCADE` uniquement pour `OrderItem`/`OrderItemOption` ; `SET NULL` pour références historiques optionnelles (`product_id`, `product_option_id`).
- **Immuables (aucune suppression ni modification)** : `Payment` (trigger dédié), `Delivery` (suppression physique interdite par `BEFORE DELETE`, §3.13.1), `OrderStatusHistory`, `Order`, `LoyaltyTransaction`, `AuditLog`.
- **Purge métadonnées uniquement, selon politique à confirmer** : `IdempotencyRecord` (après fenêtre de réessai ≥ 72 h recommandée), `RefreshSession` expirées, `GuestOrderSession` expirées/révoquées (sans toucher aux `Order` historiques liés), `OrderTrackingToken` expirées/révoquées.
- Désactivation (`is_active`) pour `StaffUser`, `CustomerAccount`, `Product`, `Category`, `LoyaltyAccount`.
- Export/suppression de données personnelles sur demande : procédure à définir (LOT 8), hors v1.

## 7. Décisions classées

- **VALIDÉ (propriétaire / AGENTS / CDC)** : Bénin v1 ; `XOF` devise de référence sans sous-unité dans les paiements courants ; fuseau initial `Africa/Porto-Novo` ; un seul restaurant ; PostgreSQL source de vérité ; commande invitée ; fidélité comptes authentifiés ; pas de fusion auto par téléphone ; append-only financier et historique ; « une commande n'est pas un paiement » ; pas de confirmation sans preuve ; pas de moyens ni règles commerciales inventés.
- **RECOMMANDATION** : suffixe `*_xof` + `BIGINT` entier + chaîne JSON + `BigInt` Flutter, sans multi-devises ; `RestaurantConfig.id SMALLINT CHECK (id=1)` ; `IdempotencyRecord` à transaction unique `(operation, actor_scope, key)` avec identité invité `GuestOrderSession` (cookie `__Host-` opaque, jamais le téléphone) ; `RefreshSession` 2 FK + CHECK ; `Payment` ledger immuable à `kind` + `origin_payment_id` + `PaymentStatus` calculé ; `OrderTrackingToken` **option B** (HMAC seul, renvoi explicite, fragment + CSP stricte) ; `Delivery` à invariant d'existence vérifié par triggers `BEFORE` + contraintes différées et ordre de verrous `Order` → `Delivery` ; fuseau configurable + UTC ; machines à états proposées §4 ; index justifiés §5.
- **À CONFIRMER** : fenêtre exacte de rétention `IdempotencyRecord` et TTL `GuestOrderSession` (30 j proposés), durée de validité du lien de suivi (30 j proposés) et option A vs B, politique d'envoi du lien (renvoi API/WhatsApp), accepts surpaiement, utilité d'un `PaymentStatus=VOID`, états/transitions définitifs, identifiant/auth client, durées tokens, règles fidélité, zones/frais/horaires/menu/prix, usage des 5 JPEG `references/`.
