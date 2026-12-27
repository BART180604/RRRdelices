# LOT 4 + LOT 6 (backend) — TODO d'implémentation

> Objectif : activer les endpoints serveur nécessaires aux écrans `track` et `orders`
> (et aux opérations qui les alimentent), sans créer de mockups ni de données commerciales inventées.
> Reprend les décisions **C1–C25** validées dans `LOT_0_CORRECTIONS.md`.
> Statut des décisions ci-dessous : `VALIDÉ` (C1–C25), `RECOMMANDATION` (propositions techniques),
> `À CONFIRMER` (règles commerciales / produits non fournis par le propriétaire).

## 0. Périmètre et frontières

| Élément | Décision | Classement |
|---|---|---|
| Plus de 5 écrans web créés par l'agent | Non : le propriétaire réalise les maquettes ; l'agent fournit uniquement l'inventaire des écrans et les contrats serveur | `VALIDÉ` |
| Catalogue et prix réels | Tables `category` / `product` / `product_option_group` / `product_option` créées **sans aucune ligne semée** ; recalcul serveur `BigInt` depuis la base | `RECOMMANDATION` technique / données `À CONFIRMER` |
| Zones et frais de livraison | Table `delivery_zone` (`code`, `delivery_fee_xof`) **sans aucune ligne semée** ; `DELIVERY` exige une zone active configurée en base | `RECOMMANDATION` technique / montants `À CONFIRMER` |
| `OrderStatus` / `DeliveryStatus` | Transitions proposées (`DATA_MODEL.md` §4), vérifiées en transaction et historisées | `RECOMMANDATION` (`À CONFIRMER` avant mise en service) |
| Durées TTL (session invité, lien de suivi) | 30 jours proposés (`backend/src/config/ttl.ts`), configurables côté serveur | `RECOMMANDATION` (`À CONFIRMER`) |
| Paiements V1 | Paiement manuel local uniquement (`isManualConfirmation = true` + auteur + preuve) ; aucun prestataire externe | `VALIDÉ` (C25) |
| Surpaiement, annulation → `VOID`/`REFUND`, preuves acceptées | Refus du surpaiement par défaut ; aucune transition automatique `CANCELLED → VOID/REFUND` | `RECOMMANDATION` / `À CONFIRMER` |

## 1. Migration SQL (`20261227194137_orders_payments`, appliquée)

- [x] Modèles Prisma : `Category`, `Product`, `ProductOptionGroup`, `ProductOption`, `DeliveryZone`,
      `GuestOrderSession`, `IdempotencyRecord`, `Order`, `OrderItem`, `OrderItemOption`,
      `OrderStatusHistory`, `OrderTrackingToken`, `Delivery`, `Payment`.
- [x] Contraintes `CHECK` : `*_xof >= 0`, `total_xof = subtotal_xof + delivery_fee_xof - discount_xof`,
      `PICKUP → delivery_fee_xof = 0`, `status`/`kind`/`method` énumérés en SQL,
      `CHECK` de preuve et de traçabilité `Payment`, `CHECK` de session invité et de token.
- [x] `IdempotencyRecord` : `UNIQUE(operation, actor_scope, key)`, `CHECK (status <> 'SUCCEEDED' OR completed_at IS NOT NULL)`.
- [x] `GuestOrderSession` : `UNIQUE(token_hash)`, `token_key_version`, aucune colonne PII.
- [x] `OrderTrackingToken` : `UNIQUE(token_hash)`, `token_key_version`, **aucun `token_encrypted`** (option B).
- [x] `Payment` : `UNIQUE(id, order_id)`, FK composite `(origin_payment_id, order_id)`,
      index partiel `UNIQUE(origin_payment_id) WHERE kind IN ('CONFIRMED','FAILED','VOID')`,
      index partiel `(provider, provider_reference)`, triggers origine / plafond `REFUND` / immuabilité.
- [x] `Order`/`Delivery` : `UNIQUE(order_id)`, triggers `BEFORE` (4) + contraintes différées
      `DEFERRABLE INITIALLY DEFERRED` (2), ordre de verrous `Order → Delivery`.

> Dérive Prisma intentionnelle : `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`
> signale la FK composite `(origin_payment_id, order_id)` ajoutée en SQL personnalisé (Prisma ne la
> modélise pas nativement). Ne pas régénérer/supprimer cette contrainte.

## 2. LOT 4 — Commandes, idempotence durable, suivi option B

- [x] `POST /guest-session/init` : cookie `__Host-guest_sid` opaque (32 octets, `HttpOnly`/`Secure`/`SameSite=Strict`), HMAC versionné, CSRF `Origin`, sans PII.
- [x] `Idempotency-Key` obligatoire sur `POST /orders` ; `actor_scope` déduit serveur
      (`GUEST:<session.id>` ou `CUSTOMER:<id>` ou `STAFF:<id>`), jamais le téléphone ;
      `request_hash` canonique ; `INSERT ... ON CONFLICT DO NOTHING` + opération + `SUCCEEDED`
      dans **une seule transaction** ; rollback total sur erreur ; restitution sans `trackingUrl`.
- [x] `POST /orders` : recalcul serveur `BigInt` (produits actifs/disponibles, groupes/options,
      instantanés, zone de livraison configurée), `PICKUP` ⟺ 0 `Delivery` / `DELIVERY` ⟺ 1 `Delivery`,
      `deliveryFeeXof = "0"` en retrait, aucun montant accepté du client.
- [x] `OrderTrackingToken` option B : HMAC-SHA256 versionné (`"tracking:" || raw_token`), hash seul,
      `trackingUrl` par fragment HTTPS sur création initiale uniquement, rejeu sans `trackingUrl`,
      `POST /orders/:reference/tracking-link/resend` (session créatrice / client propriétaire / staff)
      sans révoquer les tokens actifs, rotation par coexistence des versions (pas de ré-hachage).
- [x] `GET /orders/:reference` : `X-Tracking-Token` ou auth client propriétaire, `404` neutre,
      `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, redaction pino déjà en place.
- [x] `GET /me/orders`, `GET /me/orders/:id` : historique et détail avec ownership.
- [x] `GET /admin/orders`, `GET /admin/orders/:id`, `POST /admin/orders/:id/status`,
      `POST /admin/orders/:id/cancel`, `POST /admin/orders/manual`,
      `POST /admin/orders/:id/tracking-link/resend` : permissions `orders:*`,
      machine à états `OrderStatus`, `OrderStatusHistory`, `AuditLog`, aucune transition auto par paiement.
- [x] Tests : identité invité / idempotence (C23), 7 cas `Order`/`Delivery`, `BigInt`,
      options incompatibles, suivi option B + rotation versionnée, ownership, transitions illégales.
      Perte Redis : déjà couverte par les tests de santé `/health/ready` (LOT 1).

## 3. LOT 6 — Ledger `Payment` append-only, `PaymentStatus` dérivé, livraison

- [x] `GET /admin/orders/:id/payments` (`payments:read`).
- [x] `POST /admin/orders/:id/payments` (`payments:create`, `Idempotency-Key`) :
      `ATTEMPT` puis résultat terminal `CONFIRMED`/`FAILED`/`VOID` en nouvelle ligne de même montant ;
      `CONFIRMED` manuel uniquement avec `isManualConfirmation = true` + auteur + preuve ;
      un seul résultat terminal par `ATTEMPT` (`409 PAYMENT_TERMINAL_ALREADY_RECORDED`).
- [x] `POST /admin/payments/:id/refund` (`payments:refund`, `Idempotency-Key`) :
      `REFUND` depuis `CONFIRMED` uniquement, partiels multiples, plafond cumulé en `BigInt`
      protégé par ordre de verrous `Order → Payment` + trigger `BEFORE INSERT`,
      `422 REFUND_EXCEEDS_REMAINING` avec `ROLLBACK` complet.
- [x] `AuditLog` dans la même transaction que chaque `INSERT` dans `Payment`, preuve remplacée par
      `[REDACTED]`, aucun `raw_token`/`trackingUrl`.
- [x] `PaymentStatus` calculé à la lecture (7 priorités) et `netCollectedXof` en `BigInt`,
      aucune colonne dénormalisée sur `Order`.
- [x] `GET /admin/deliveries`, `PATCH /admin/deliveries/:id` (`deliveries:*`) :
      `DeliveryStatus` dédié, ordre de verrous `Order → Delivery`, aucune `Delivery` pour `PICKUP`.
- [x] Tests : idempotence paiement/remboursement, second résultat terminal `409`,
      origine invalide / inter-commande, `1500 → 500 → 400 → 600` / `601` rejeté,
      deux remboursements concurrents, rollback complet, `netCollectedXof`,
      dérivation `PaymentStatus`, immuabilité, séparation annulation / `VOID` / `REFUND`, permissions.

## 4. Vérifications exécutées

- `npm run lint`, `npm run typecheck`, `npm test` (15/15), `npm run test:integration` (25/25),
  `npm run build`, `npm run migrate:status` (3 migrations à jour) : **réussis**.
- `docker compose up -d --build backend` : **réussi** ; `POST localhost:3002/guest-session/init`
  retourne `201` avec `__Host-guest_sid` (`HttpOnly; Secure; SameSite=Strict`) ;
  `POST /orders` sans catalogue retourne `422 PRODUCT_UNAVAILABLE` (aucun prix inventé).
- `prisma migrate diff` : **dérive attendue** (FK composite SQL non modélisée par Prisma).

## 5. Limites à signaler au propriétaire

- `references/` et `frontend/public/images/` : droits/provenance non confirmés (aucune image modifiée).
- SMTP réel non testé (OTP) ; cookie `__Host-guest_sid` `Secure` nécessite HTTPS en navigateur
  (tests `app.inject` avec en-tête `Cookie` explicite).
- Écrans `track` / `orders` : le bandeau « retard » (`isDelayed`/`delayMessage`) et la carte
  « livreur assigné » (nom/téléphone/véhicule) restent des éléments de maquette tant que les
  règles et coordonnées ne sont pas confirmées ; le backend n'invente ni retard ni coordonnées.
- Zones/frais, menu/prix, horaires, preuves de paiement, `OrderStatus`/`DeliveryStatus`
  définitifs, durées TTL, surpaiement et politique d'annulation : **`À CONFIRMER`**.
- Nettoyage du suivi (`GuestOrderSession`, `OrderTrackingToken`, `IdempotencyRecord` expirés) :
  non automatisé par un job V1 ; prévoir une politique de rétention **`À CONFIRMER`**.
