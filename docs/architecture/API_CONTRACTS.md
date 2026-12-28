# CONTRATS API (PROPOSITION — REVUE TECHNIQUE FINALE) — Triple R Délices (LOT 0)

> Statut : **LOT 0 validé par le propriétaire. LOT 1 implémente uniquement les endpoints de santé.**  
> Date : 26 décembre 2026 (revue technique finale du LOT 0)  
> Cohérent avec `ARCHITECTURE.md`, `DATA_MODEL.md`, `IMPLEMENTATION_PLAN.md`, `LOT_0_CORRECTIONS.md`.  
> Style : REST JSON, préfixe `/api/v1`. Dates en ISO 8601 **UTC** ; fuseau métier initial `Africa/Porto-Novo` (VALIDÉ, configurable dans `RestaurantConfig`).

---

## 1. Conventions globales

### 1.1 Montants `*_Xof` (entiers, sans flottant, sans multi-devises)

- Tout champ monétaire porte le suffixe **`Xof`** en JSON (`basePriceXof`, `priceDeltaXof`, `subtotalXof`, `deliveryFeeXof`, `discountXof`, `totalXof`, `amountXof`, `lineTotalXof`, `unitPriceXof`, `netCollectedXof`, `refundedXof`) et **`_xof`** en base/TypeScript.
- Valeur : **chaîne décimale entière** (`"1500"` = 1 500 XOF). Le XOF n'a **pas de sous-unité** : aucun `"1500.00"`, aucune virgule flottante, aucun `Number()` sur un montant côté backend.
- **PostgreSQL `BIGINT`**, **TypeScript `bigint`**, **Flutter `String` → validation `RegExp(r'^\d+$')` → `BigInt.parse()` → calculs `BigInt`** ; formatage « 1 500 XOF » uniquement à l'affichage.
- `currencyCode: "XOF"` est **informatif** (constante de la v1, exposée par `/config/public` et rappelée dans les enveloppes de commande/paiement) : **aucun système multi-devises**, aucune table d'échelle, aucune conversion ni addition entre devises. Une seconde devise relève d'une décision ultérieure distincte.
- Réponse type : `{ "subtotalXof": "1500", "currencyCode": "XOF" }`.

### 1.2 Temps et fuseau

- Stockage et comparaisons : UTC (`timestamptz`, ISO 8601 `...Z`).
- `GET /config/public` renvoie `timezone: "Africa/Porto-Novo"` (valeur configurable) et `currencyCode: "XOF"`.
- Les horaires éventuels sont des **heures locales du fuseau métier**, explicitement libellées ; aucune valeur commerciale inventée.

### 1.3 Authentification et autorisations

- **Auth** : access token JWT court + refresh token opaque rotationné, stocké côté serveur uniquement sous forme de hash dans `RefreshSession` (2 FK nullables + `CHECK` SQL ; `DATA_MODEL.md` §3.4).
- Web : cookies `HttpOnly`, `Secure` en production, `SameSite` adapté + protection CSRF (**RECOMMANDATION**, mécanisme exact à figer LOT 2). Mobile : `flutter_secure_storage`.
- Rotation à chaque échange ; réutilisation d'un refresh token déjà remplacé → **révocation de toute la famille** (`family_id`) + `AuditLog` de sécurité sans token + `401`.
- Permissions (`Role` → `RolePermission`) vérifiées sur le backend pour chaque route protégée ; aucun rôle accepté depuis le client.
- Routes protégées : `401` non authentifié, `403` permission manquante.

### 1.4 Idempotence durable (source unique PostgreSQL)

- En-tête **`Idempotency-Key`** (UUID v4 validé) requis sur : création de commande (`POST /orders`, `POST /admin/orders/manual`), enregistrement de paiement, remboursement, mutation de fidélité.
- Source de vérité : **`IdempotencyRecord` dans PostgreSQL** avec `UNIQUE (operation, actor_scope, key)` et `request_hash = SHA-256(payload normalisé)` — **jamais Redis** ; la perte du cache ne change pas le comportement.
  - `actor_scope` est **calculé côté serveur**, **jamais depuis le téléphone** : `STAFF:<staff_user_id>`, `CUSTOMER:<customer_account_id>`, **`GUEST:<GuestOrderSession.id>`** (`DATA_MODEL.md` §3.17). Pour un invité sans cookie valide, le serveur génère un identifiant aléatoire et pose un cookie opaque `__Host-guest_sid` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`), dont seul le HMAC est stocké en base. **Deux invités avec le même téléphone ont deux sessions isolées** ; un même navigateur réessayant avec la même clé retrouve le même `actor_scope` et reçoit la réponse idempotente (sans secret de suivi). Expiration/révocation de la session → nouvelle session sans restitution croisée. Le téléphone reste une donnée métier du `request_hash`, jamais une identité.
  - `request_hash` exclut `Idempotency-Key`, `X-Request-Id` et les champs volatils ; il inclut les coordonnées de contact de la commande **comme données métier**, jamais comme identité.
- **Transaction unique** (`READ COMMITTED`) : `INSERT ... ON CONFLICT (operation, actor_scope, key) DO NOTHING` + opération métier + `UPDATE status='SUCCEEDED'` atomiques, réponse HTTP envoyée après `COMMIT`.
  - Une deuxième requête **simultanée** attend sur l'index unique : elle ne voit jamais `IN_PROGRESS`. Après `COMMIT` de la première, elle lit `SUCCEEDED` et restitue la réponse (ou `409` si le hash diffère) ; si la première annule (`ROLLBACK`), la seconde exécute normalement.
  - Toute erreur ou coupure provoque le `ROLLBACK` **de la ligne d'idempotence également** : réessai sûr avec la **même clé**, aucun statut `FAILED` en fonctionnement normal.
- Codes d'erreur :
  - `409 IDEMPOTENCY_SCOPE_MISMATCH` : même clé utilisée par un autre acteur / une autre session invité ; **aucune restitution** ;
  - `409 IDEMPOTENCY_KEY_REUSED` : même clé avec un `request_hash` différent ; **aucune écriture, aucune restitution** ;
  - `409 IDEMPOTENCY_IN_PROGRESS` : **anomalie hors conception uniquement** (ligne `IN_PROGRESS` commitée par déviation hors modèle) → alerte + procédure de récupération (`DATA_MODEL.md` §3.6.1.8).
- Un `SUCCEEDED` avec même `actor_scope` et même `request_hash` restitue le résultat **sans ré-exécuter** l'opération. `response_json` est **redacté** : ni `raw_token`, ni `trackingUrl`, ni mot de passe, ni refresh token (voir §2.7).
- Rétention **À CONFIRMER** : proposition **72 h minimum** après `created_at`, purge par job au-delà uniquement.

- **Pré-initialisation de session invité** : l'endpoint `POST /guest-session/init` (sans `Idempotency-Key`, rate-limité) génère un `GuestOrderSession`, renvoie `Set-Cookie: __Host-guest_sid` et aucun identifiant de session dans le corps. Si la réponse est perdue, le navigateur ne possède pas le cookie ; une nouvelle tentative de `POST /orders` créera une nouvelle session (nouvel `actor_scope`) sans duplication de commande pour l'intention antérieure. Une fois le cookie conservé, `POST /orders` avec le même `Idempotency-Key` retrouve le même `actor_scope` et restitue la réponse idempotente.

### 1.5 Autres conventions

- **Pagination** : `?limit=20&cursor=...` ; `limit <= 100` ; réponse `{ "data": [...], "meta": { "nextCursor": "..." } }`.
- **Erreurs** : `{ "error": { "code": "STRING_CODE", "message": "...", "details": [...] } }`.
- **HTTP** : `400` validation, `401` non authentifié, `403` interdit, `404` absent, `409` conflit/idempotence/transition, `422` règle métier, `429` rate-limit, `500` inattendu, `503` non prêt.
- **Validation** : schémas stricts (Zod/TypeBox) ; champs inconnus rejetés (**RECOMMANDATION**).
- **Traçabilité** : `X-Request-Id` en réponse ; logs JSON redactés (jamais de mot de passe, refresh token, `X-Tracking-Token`, `raw_token`, `token_hash`, `trackingUrl`, cookie `__Host-guest_sid` ni PII inutile) ; `Idempotency-Key` n'est jamais journalisé avec le corps de requête.

---

## 2. Groupes d'endpoints

### 2.1 Health / config publique

| Méthode | Chemin           | Auth | Rôle                                                                                                           |
| ------- | ---------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| GET     | `/health/live`   | non  | liveness (processus vivant)                                                                                    |
| GET     | `/health/ready`  | non  | readiness : **PostgreSQL obligatoire**, **Redis facultatif (non bloquant)**                                    |
| GET     | `/config/public` | non  | nom public, `timezone`, `currencyCode`, `deliveryEnabled`, `pickupEnabled` — **données confirmées uniquement** |

- `503` si PostgreSQL indisponible ; si seul Redis est indisponible → `200` avec `{ "status": "degraded", "dependencies": { "postgres": "up", "redis": "down" } }` (cache/rate-limit dégradés, opérations métier durables inchangées). Ne pas exposer secrets ni versions internes sensibles.

### 2.2 Auth (personnel)

| Méthode | Chemin                            | Auth           | Rôle             |
| ------- | --------------------------------- | -------------- | ---------------- |
| POST    | `/auth/staff/login`               | non            | - (rate-limited) |
| POST    | `/auth/staff/refresh`             | refresh valide | -                |
| POST    | `/auth/staff/logout`              | auth staff     | session propre   |
| GET     | `/auth/staff/me`                  | auth staff     | -                |
| GET     | `/auth/staff/sessions`            | auth staff     | self (ou admin)  |
| POST    | `/auth/staff/sessions/:id/revoke` | auth staff     | self/admin       |

- Entrée login : `{ "identifier", "password" }` ; sortie : profil minimal + session (tokens ou cookies).
- `401` identifiants invalides (message neutre), `429` trop de tentatives, `403` compte désactivé.

### 2.3 Auth (client) — selon décision LOT 4/7

| Méthode | Chemin                    | Auth           | Note                                         |
| ------- | ------------------------- | -------------- | -------------------------------------------- |
| POST    | `/auth/customer/register` | non            | création de compte (vérification à préciser) |
| POST    | `/auth/customer/login`    | non            | rate-limited                                 |
| POST    | `/auth/customer/refresh`  | refresh valide | rotation + révocation famille                |
| POST    | `/auth/customer/logout`   | auth customer  | session propre                               |
| GET     | `/auth/customer/me`       | auth customer  | profil du compte connecté                    |

- **À CONFIRMER** : identifiant (téléphone/email) et méthode (mot de passe vs OTP). Réponses neutres pour éviter l'énumération.

### 2.4 Utilisateurs staff & rôles (admin)

| Méthode | Chemin                   | Permission          |
| ------- | ------------------------ | ------------------- |
| GET     | `/staff/users`           | `staff:read`        |
| POST    | `/staff/users`           | `staff:write`       |
| GET     | `/staff/users/:id`       | `staff:read`        |
| PATCH   | `/staff/users/:id`       | `staff:write`       |
| POST    | `/staff/users/:id/roles` | `staff:roles:write` |
| GET     | `/staff/roles`           | `staff:read`        |

- Garde transactionnelle : **refuser la désactivation ou le retrait de rôle au dernier `OWNER` actif** (`409 LAST_OWNER_PROTECTED` / `422`) ; appuyée par l'index `(role_id, staff_user_id)` sur `StaffUserRole` (`DATA_MODEL.md` §3.3).
- Mot de passe jamais renvoyé ; `409` sur unicité téléphone/email.

### 2.5 Catalogue public

| Méthode | Chemin                    | Auth | Note                                                                    |
| ------- | ------------------------- | ---- | ----------------------------------------------------------------------- |
| GET     | `/catalog/categories`     | non  | catégories actives                                                      |
| GET     | `/catalog/products`       | non  | filtres `category`, `available`                                         |
| GET     | `/catalog/products/:slug` | non  | détail + groupes/options                                                |
| GET     | `/delivery-zones`         | non  | zones actives, frais XOF en chaîne entière ; affichage client seulement |

- Prix renvoyés en chaînes entières : `basePriceXof`, `priceDeltaXof`, avec `currencyCode: "XOF"` informatif. Cache Redis à TTL court avec invalidation sur mutation catalogue (accélérateur facultatif). `404` si absent/inactif.

### 2.6 Catalogue admin

| Méthode  | Chemin                                                                         | Permission                   |
| -------- | ------------------------------------------------------------------------------ | ---------------------------- |
| GET/POST | `/admin/catalog/categories`                                                    | `catalog:write`              |
| PATCH    | `/admin/catalog/categories/:id`                                                | `catalog:write`              |
| GET/POST | `/admin/catalog/products`                                                      | `catalog:write`              |
| PATCH    | `/admin/catalog/products/:id`                                                  | `catalog:write`              |
| POST     | `/admin/catalog/products/:id/availability`                                     | `catalog:availability:write` |
| POST     | `/admin/catalog/products/:productId/options/groups`                            | `catalog:write`              |
| PATCH    | `/admin/catalog/products/:productId/options/groups/:groupId`                   | `catalog:write`              |
| POST     | `/admin/catalog/products/:productId/options/groups/:groupId/options`           | `catalog:write`              |
| PATCH    | `/admin/catalog/products/:productId/options/groups/:groupId/options/:optionId` | `catalog:write`              |

- Les lectures admin incluent les éléments désactivés pour permettre leur réactivation.
- Aucune suppression physique : les catégories/produits sont masqués avec `isActive`,
  les options avec `isAvailable`, afin de préserver les références et l'historique.
- Validation `basePriceXof` / `priceDeltaXof` comme chaînes `^\d+$` comprises dans
  l'intervalle PostgreSQL `BIGINT` ; validation des bornes de groupes et du nombre
  d'options disponibles.
- Les écritures vérifient l'origine navigateur et créent un `AuditLog` dans la même
  transaction. Aucun cache catalogue serveur n'est ajouté ; le frontend invalide ses
  requêtes catalogue après mutation.

### 2.7 Commandes (client / public)

| Méthode | Chemin                                    | Auth                                                               | Note                                                                                      |
| ------- | ----------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| POST    | `/orders`                                 | optionnel (invité ou client)                                       | **Idempotency-Key requis** ; cookie `__Host-guest_sid` posé par le serveur pour un invité |
| GET     | `/orders/:reference`                      | `X-Tracking-Token` (invité) **ou** auth client propriétaire        | suivi sécurisé                                                                            |
| POST    | `/orders/:reference/tracking-link/resend` | cookie `__Host-guest_sid` créateur **ou** auth client propriétaire | renvoi explicite d'un nouveau lien (option B)                                             |
| GET     | `/me/orders`                              | auth customer                                                      | historique du compte                                                                      |
| GET     | `/me/orders/:id`                          | auth customer                                                      | détail (ownership vérifié côté backend)                                                   |

- **Entrée `POST /orders`** :
  ```json
  {
    "fulfillmentMode": "PICKUP | DELIVERY",
    "customer": { "name": "...", "phone": "...", "email": "..." },
    "items": [{ "productId": "...", "quantity": 1, "optionIds": ["..."] }],
    "notes": "...",
    "delivery": { "addressLine": "...", "zone": "...", "instructions": "..." }
  }
  ```
- **Règles de cohérence retrait / livraison** :
  - `PICKUP` : coordonnées et instructions de retrait sur `Order` ; **`delivery` interdit/absent** ; **aucune ligne `Delivery` créée** ; `deliveryFeeXof = "0"`.
  - `DELIVERY` : `delivery` requis ; **exactement une** ligne `Delivery` créée dans la même transaction ; invariant `PICKUP` ⟺ 0 `Delivery` / `DELIVERY` ⟺ 1 `Delivery` garanti en base par ordre de verrous `Order` → `Delivery`, triggers `BEFORE` (suppression et changement d'`order_id` interdits) et **contraintes différées au `COMMIT`** (`DATA_MODEL.md` §3.13.1). `UNIQUE(order_id)` seul est insuffisant pour imposer l'existence.
- **Réponse (montants `*_Xof` en chaînes entières)** :
  ```json
  {
    "id": "...",
    "referenceCode": "...",
    "orderStatus": "PENDING",
    "paymentStatus": "UNPAID",
    "fulfillmentMode": "PICKUP",
    "subtotalXof": "1500",
    "deliveryFeeXof": "0",
    "discountXof": "0",
    "totalXof": "1500",
    "currencyCode": "XOF",
    "trackingUrl": "https://<web>/suivi/<referenceCode>#t=<raw_token>"
  }
  ```
  - `trackingUrl` présent **uniquement sur la création initiale d'une commande invitée** ; un client authentifié utilise `/me/orders`. Le secret est placé dans le **fragment** (jamais transmis aux serveurs Next.js/Fastify, ni aux logs/analytics/`Referer`). La page `/suivi` applique une **CSP stricte sans script tiers**, lit le fragment côté client puis l'efface immédiatement par `history.replaceState` **avant tout appel réseau**, et appelle `GET /orders/:reference` avec l'en-tête `X-Tracking-Token` (**jamais de query string**) que Fastify redact. `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, **ni `localStorage`, ni `sessionStorage`, ni cookie** pour le token (option B, `DATA_MODEL.md` §3.11 / `ARCHITECTURE.md` §6.8).
  - **Réponse idempotente / reprise après `COMMIT`** : `IdempotencyRecord.response_json` ne contient **ni `trackingUrl` ni `raw_token`** ; il mémorise `resource_id = order_id`. Un rejeu `SUCCEEDED` renvoie la réponse **sans `trackingUrl`** (`trackingAvailable: true`), sans écriture ni nouveau token. Le client obtient un lien par `POST /orders/:reference/tracking-link/resend`, autorisé par la session invité créatrice et créant un **nouveau token** (hash seul, sans révoquer les liens actifs).
- **Règles serveur** : recalcul des prix en `BigInt` depuis le catalogue, disponibilité/options, frais depuis la configuration, instantanés, transaction + `IdempotencyRecord`. Aucun montant accepté depuis le client.
- `400` validation, `409` idempotence, `422` produit indisponible / option invalide / `delivery` incohérent avec `PICKUP`.

### 2.8 Commandes (staff / opérations)

| Méthode | Chemin                     | Permission                                                                         |
| ------- | -------------------------- | ---------------------------------------------------------------------------------- |
| GET     | `/admin/orders`            | `orders:read` (filtres `orderStatus`, `paymentStatus`, date)                       |
| GET     | `/admin/orders/:id`        | `orders:read`                                                                      |
| POST    | `/admin/orders/:id/status` | `orders:status:update`                                                             |
| POST    | `/admin/orders/:id/cancel` | `orders:cancel`                                                                    |
| POST    | `/admin/orders/manual`     | `orders:create_manual` (**Idempotency-Key** ; WhatsApp/téléphone, `source` dédiée) |

- Entrée changement d'état : `{ "toStatus": "...", "reason": "..." }`.
- Les réponses staff des commandes exposent, sous `orders:read`, les coordonnées client et notes de préparation, ainsi que les options sélectionnées (`optionGroupNameSnapshot`, `optionNameSnapshot`) et l'image produit courante (`productImageUrl`, `null` si le produit n'est plus disponible). Les coordonnées client restent exclues des réponses de suivi public/client.
- **Machine à états `OrderStatus` (proposition RECOMMANDATION, à valider avant LOT 4, cahier des charges §7.2)** :
  `PENDING` → `CONFIRMED` → `PREPARING` → `READY` → `COMPLETED` ; `CANCELLED` depuis `PENDING`/`CONFIRMED`.
- Chaque transition : vérifiée en transaction, historisée dans `OrderStatusHistory` (auteur, date, ancien/nouveau état, motif), `409 INVALID_TRANSITION` si illégale. **Aucune transition automatique déclenchée par `paymentStatus`.**
- Pour `PATCH /admin/deliveries/:id`, `status: "ASSIGNED"` exige un membre du personnel actif (`assignedToStaffUserId`) ; l'assignation est vérifiée côté serveur.
- **Aucun endpoint ne modifie `fulfillment_mode` après création** (protection défense en profondeur par triggers, `DATA_MODEL.md` §3.13.1).

### 2.9 Paiements (ledger append-only, distinct des commandes)

| Méthode | Chemin                       | Permission                              |
| ------- | ---------------------------- | --------------------------------------- |
| GET     | `/admin/orders/:id/payments` | `payments:read`                         |
| POST    | `/admin/orders/:id/payments` | `payments:create` (**Idempotency-Key**) |
| POST    | `/admin/payments/:id/refund` | `payments:refund` (**Idempotency-Key**) |

- **Entrée `POST /admin/orders/:id/payments`** (enregistrement d'une tentative ou d'une confirmation manuelle) :
  ```json
  {
    "kind": "ATTEMPT | CONFIRMED | FAILED | VOID",
    "originPaymentId": "...",
    "amountXof": "1500",
    "method": "CASH | MOBILE_MONEY_MANUAL | OTHER_MANUAL",
    "isManualConfirmation": true,
    "evidence": "...",
    "notes": "..."
  }
  ```
  - **Création d'un `ATTEMPT`** : `kind = "ATTEMPT"`, `originPaymentId` absent, `amountXof` entier XOF `> 0` (`BIGINT`), `method`, auteur ; aucune confirmation n'est déclarée et la ligne reste immuable. Pour un montant différent, créer un nouvel `ATTEMPT`.
  - **Résultat terminal** : `CONFIRMED` / `FAILED` / `VOID` est une **nouvelle ligne** avec `originPaymentId` = l'`ATTEMPT`, `amountXof` identique (trigger) et `reason` pour `FAILED`/`VOID`. L'index partiel `UNIQUE (origin_payment_id) WHERE kind IN ('CONFIRMED','FAILED','VOID')` garantit **au plus un résultat terminal par `ATTEMPT`** (second → `409 PAYMENT_TERMINAL_ALREADY_RECORDED`) ; la FK composite `(origin_payment_id, order_id)` interdit tout rattachement inter-commandes.
  - `CONFIRMED` **jamais sans preuve du mécanisme réel** (`CHECK` : v1 `isManualConfirmation: true` + auteur + `evidence` ; plus tard événement prestataire authentifié `providerEventId` + `providerReference`) ; aucune devise par ligne (`XOF` unique informatif).
- **Entrée `POST /admin/payments/:id/refund`** (`:id` = ligne `CONFIRMED` remboursée) :
  ```json
  { "amountXof": "500", "reason": "..." }
  ```
  - Crée une nouvelle ligne `kind = "REFUND"` avec `originPaymentId = :id`, `amountXof > 0` ; **plusieurs remboursements partiels autorisés** ; la ligne `CONFIRMED` d'origine reste inchangée.
  - **Origine obligatoire** : `:id` doit être une ligne `CONFIRMED` de la même commande (trigger + FK composite) ; un `REFUND` ne peut jamais pointer vers `ATTEMPT`, `FAILED`, `VOID` ou un autre `REFUND`.
  - **Plafond** (service + trigger `BEFORE INSERT ON Payment WHEN kind='REFUND'`, ordre de verrous `Order FOR UPDATE` → `Payment FOR UPDATE` jusqu'au `COMMIT`) : `0 < amountXof <= origin.amountXof - SUM(REFUND existants pour :id)` → sinon `422 REFUND_EXCEEDS_REMAINING` avec **`ROLLBACK` complet** (aucune ligne `Payment`, aucune `AuditLog`, clé d'idempotence réessayable). En `READ COMMITTED`, deux remboursements concurrents sont sérialisés et le second recalcule le reste après l'attente. Exemple : `1500` → `500` → `400` → reste `600` ; `601` rejeté.
- **Règles de lecture** :
  - `Payment` est **append-only** (`UPDATE`/`DELETE` interdits par trigger) ; aucune correction silencieuse.
  - `netCollectedXof = SUM(amountXof) FILTER (WHERE kind='CONFIRMED') - SUM(amountXof) FILTER (WHERE kind='REFUND')` en `BigInt` ; `ATTEMPT`, `FAILED`, `VOID` contribuent `0` → `>= 0`, sans double comptabilisation (chaque `CONFIRMED` rattaché 1:1 à un `ATTEMPT`, chaque `REFUND` plafonné par un seul `CONFIRMED`).
  - `paymentStatus` est **calculé à la lecture** par ordre de priorité (`DATA_MODEL.md` §4) : `VOID` (condition à confirmer), `PENDING`, `UNPAID`, `REFUNDED`, `PARTIALLY_REFUNDED`, `PAID`, `PARTIALLY_PAID`. Aucune colonne dénormalisée sur `Order`.
  - `VOID` = annulation **avant confirmation** (aucun encaissement, aucun remboursement) ; `REFUND` = restitution **après confirmation** ; `FAILED` = refus/échec ; l'annulation opérationnelle (`OrderStatus = CANCELLED` + `OrderStatusHistory`) **ne modifie pas le ledger par elle-même**. Aucun déclenchement automatique `CANCELLED → VOID/REFUND` (règles **À CONFIRMER**).
  - Chaque `INSERT` dans `Payment` et son `AuditLog` sont écrits **dans la même transaction** (acteur, `order_id`, `payment_id`, `kind`, `amountXof`, `originPaymentId`, `reason`/preuve redactée), sans secrets ni PII superflus.
- `409` doublon/idempotence ou second résultat terminal pour un `ATTEMPT`, `422` montant invalide ou plafond de remboursement dépassé.
- **À CONFIRMER (commercial)** : moyens de paiement réels, preuves de confirmation manuelle et de remboursement, annulation → `VOID` ou `REFUND`, surpaiement.
- **Paiements manuels vs fournisseur externe (C25)** : en V1, seuls les **paiements manuels locaux** sont pris en charge (`isManualConfirmation = true` + auteur + preuve). Aucun fournisseur externe n'est intégré. Les champs `provider`, `providerReference`, `providerEvidenceJson`, `providerEventId` sont disponibles dans le schéma mais non exploités en V1. Toute intégration externe fera l'objet d'une spécification séparée avec : idempotence des appels externes, vérification authentifiée des webhooks/notifications, rapprochement périodique avec le fournisseur, et **jamais de présentation d'une opération externe comme réussie sur la seule base d'une réponse non vérifiée**.

### 2.10 Livraisons (uniquement si `fulfillmentMode = DELIVERY`)

### 2.10 Livraisons (uniquement si `fulfillmentMode = DELIVERY`)

| Méthode | Chemin                  | Permission                                           |
| ------- | ----------------------- | ---------------------------------------------------- |
| GET     | `/admin/deliveries`     | `deliveries:read`                                    |
| PATCH   | `/admin/deliveries/:id` | `deliveries:update` (assignation / `deliveryStatus`) |

- **Aucune ressource `Delivery` pour une commande `PICKUP`** (`404` si tentative d'accès par id de retrait).
- **`DeliveryStatus` (proposition RECOMMANDATION, à valider avant LOT 6)** : `PENDING` → `ASSIGNED` → `IN_TRANSIT` → `DELIVERED` | `FAILED` ; `CANCELLED` depuis `PENDING`/`ASSIGNED`.
- Un seul livreur, plusieurs livreurs ou le propriétaire : `assignedToStaffUserId` optionnel, aucune organisation d'équipe imposée.
- Cohérence `Order`/`Delivery` sous concurrence : `DATA_MODEL.md` §3.13.1 et tests d'intégration LOT 4.

### 2.11 Fidélité

| Méthode | Chemin                       | Auth/Permission                                                 |
| ------- | ---------------------------- | --------------------------------------------------------------- |
| GET     | `/me/loyalty`                | auth customer                                                   |
| GET     | `/admin/loyalty/rules`       | `loyalty:read`                                                  |
| PUT     | `/admin/loyalty/rules`       | `loyalty:write`                                                 |
| POST    | `/admin/loyalty/adjustments` | `loyalty:adjust` (**Idempotency-Key**, mouvement compensatoire) |

- Comptes authentifiés éligibles uniquement ; mouvements append-only ; aucune règle commerciale inventée (seuils/récompenses à confirmer) ; protection par `IdempotencyRecord` + `UNIQUE(loyalty_account_id, order_id, type)`.

### 2.12 Invendus / pertes et audit

| Méthode | Chemin              | Permission                       |
| ------- | ------------------- | -------------------------------- |
| GET     | `/admin/waste`      | `waste:read`                     |
| POST    | `/admin/waste`      | `waste:write`, `Idempotency-Key` |
| GET     | `/admin/audit-logs` | `audit:read` (OWNER/MANAGER)     |

- `POST /admin/waste` accepte `productId` (facultatif), ou `productNameSnapshot`
  si le produit n'est pas référencé, `quantity` entier strictement positif
  (articles/portions), `reason` parmi `SPOILAGE`, `UNSOLD`,
  `PREPARATION_ERROR`, `DAMAGED`, `QUALITY_ISSUE`, `OTHER`, et `notes`
  facultatives. Pour un `productId`, le nom instantané est toujours lu côté
  serveur. L'écriture et son `AuditLog` sont dans la transaction idempotente.
- Audit en lecture seule, filtres entité/date/acteur, redaction obligatoire (aucun `raw_token`, `trackingUrl`, mot de passe ni refresh token).

---

## 3. Sécurité par groupe (résumé)

- **Public** : rate-limit (dégradé si Redis indisponible), pas de données privées, cache sans PII.
- **Auth** : rate-limit strict, messages neutres, hash des refresh tokens, rotation + révocation famille, aucun secret logué.
- **Commandes invitées** : identité `GuestOrderSession` (cookie `__Host-guest_sid` opaque, jamais le téléphone) ; `OrderTrackingToken` **option B** (hash HMAC seul, aucun secret réversible, nouveau token sur renvoi explicite), secret transmis par fragment HTTPS, effacé après lecture puis en-tête `X-Tracking-Token` redacté ; CSP stricte `/suivi`, pas de `localStorage`, pas de scripts tiers ; `referenceCode` seul ne suffit jamais.
- **Admin/staff** : RBAC backend (index justifiés), garde dernier OWNER, audit des actions sensibles.
- **Paiements/fidélité** : `*_Xof` entiers `BIGINT`, `IdempotencyRecord` PostgreSQL, verrouillage `Order` → `Payment`, ledger append-only, audit de chaque écriture.

## 4. Versioning & évolution

- Préfixe `/api/v1` ; changements cassants → nouvelle version ou évolution additive documentée.
- Schémas Zod/TypeBox comme source unique de validation et de doc OpenAPI (recommandé LOT 1).

## 5. Points à trancher avant implémentation

- **À CONFIRMER (technique)** : auth web (cookies HttpOnly + CSRF vs Bearer en mémoire) ; identifiant et méthode d'auth client ; **validation de l'option A vs B** pour `OrderTrackingToken` (B recommandée) et de la politique de renvoi/transmission ; TTL `GuestOrderSession` (30 j proposés), durée de validité du lien de suivi (30 j proposés) et rotation HMAC ; rétention `IdempotencyRecord` (≥ 72 h proposés) et sessions ; validation des machines à états `OrderStatus`/`DeliveryStatus`.
- **À CONFIRMER (commercial)** : politique d'annulation client ; `VOID` vs `REFUND` sur annulation ; moyens de paiement et preuves de confirmation manuelle / remboursement ; surpaiement ; zones/frais de livraison ; identité et coordonnées réelles.

## 6. Classement des décisions

- **VALIDÉ** : XOF devise de référence sans sous-unité ; fuseau métier `Africa/Porto-Novo` ; PostgreSQL source de vérité durable ; « une commande n'est pas un paiement » ; RBAC backend ; aucun montant accepté depuis le client ; pas de confirmation de paiement sans preuve du mécanisme réel ; append-only.
- **RECOMMANDATION** : montants `*_Xof` en chaînes entières sans multi-devises ; stockage UTC ; `IdempotencyRecord` PostgreSQL à transaction unique `(operation, actor_scope, key)` avec identité invité `GuestOrderSession` (jamais le téléphone) ; ledger `Payment` (un résultat terminal par `ATTEMPT`, `REFUND` → `CONFIRMED`, plafond verrouillé, `netCollectedXof`) + `PaymentStatus` calculé ; `OrderTrackingToken` option B (hash seul + renvoi explicite) par fragment + CSP + en-tête ; invariant `PICKUP` ⟺ 0 `Delivery` / `DELIVERY` ⟺ 1 `Delivery` par triggers `BEFORE` et différés ; `/health/ready` DB obligatoire / Redis non bloquant ; formats d'enveloppes, codes d'erreur et machines à états proposées §2.8/§2.10 ; cookies HttpOnly + CSRF pour le web.
- **À CONFIRMER** : voir §5.
