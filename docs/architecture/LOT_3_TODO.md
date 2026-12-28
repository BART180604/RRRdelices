# TODO — LOT 3 : Catalogue & site public (Triple R Délices)

> **Statut** : validé par le propriétaire le 28 décembre 2026 après réussite des
> critères techniques ; le propriétaire a choisi de différer les maquettes.
> Lecture publique, parcours client jusqu'au choix retrait/livraison, API admin
> catalogue, seed idempotent, intégration, build, Redis dégradé et responsive
> ont été vérifiés.
> **Dépendance** : LOT 1 (implémenté et vérifié) et LOT 2 (implémenté, revue
> effectuée — voir `agents/PROJECT_STATUS.md` ; validation propriétaire du
> LOT 2 **À CONFIRMER** avant toute publication).
> **Règle** : un lot = livrable vérifiable. Aucun lot suivant (LOT 4) tant que
> les critères d'acceptation ci-dessous ne sont pas satisfaits et vérifiés.
> **Sources** : `docs/architecture/IMPLEMENTATION_PLAN.md` § LOT 3,
> `API_CONTRACTS.md` §2.5/§2.6, `DATA_MODEL.md` §3.7, `ARCHITECTURE.md`,
> `agents/AGENTS.md`, `FRONTEND_SKILLS_AUDIT.md`.

---

## 0. Prérequis avant toute tâche LOT 3

- [ ] Validation du LOT 2 par le propriétaire (revue effectuée par l'agent :
      tests unitaires 15/15, intégration 11/11, lint/typecheck/build au vert ;
      bug de révocation de famille corrigé — détails dans le rapport de revue).
- [ ] Lire `agents/AGENTS.md`, `agents/CAHIER_DES_CHARGES.md`,
      `agents/PROJECT_STATUS.md` et `docs/decisions/LOT2_AUTH.md`.
- [ ] Examiner `git status` et travailler sur une branche de lot
      (`lot-3-catalogue`) quand le propriétaire demandera de committer.
- [ ] Confirmer l'usage des images : `frontend/public/images/` (6 JPEG
      présents) et `references/` (5 JPEG) — droits et provenance
      **À CONFIRMER** ; ne rien publier sans qualification.

---

## 1. Modèle de données et migration

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 1.1 | Modèles Prisma | `Category`, `Product`, `ProductOptionGroup`, `ProductOption` conformes à `DATA_MODEL.md` §3.7 : UUID, `slug UNIQUE`, `position`, `is_active`/`is_available`, `base_price_xof` / `price_delta_xof` en `BigInt`. | Schéma relu ; aucun champ commercial inventé. |
| 1.2 | Migration SQL versionnée | Fichier `backend/prisma/migrations/<date>_catalog/migration.sql` ; `CHECK (base_price_xof >= 0)`, `CHECK (price_delta_xof >= 0)`, `CHECK (min_select <= max_select AND min_select >= 0)` ; index `(is_active, position)` sur Category, `(category_id, is_active, is_available, position)` sur Product, `(product_id, position)` et `(group_id, position)` ; `UNIQUE(slug)` par table. | Migration appliquée sur base vierge de test ; contraintes rejetant les valeurs invalides (tests 10.x). |
| 1.3 | Pas de `currency_code` dupliqué | Aucune colonne devise sur les lignes catalogue (devise unique gérée par `RestaurantConfig`). | `grep` : aucune colonne devise catalogue. |
| 1.4 | Désactivation non destructive | `is_active = false` plutôt que suppression (`DATA_MODEL.md` §4) ; suppression physique interdite côté API. | Aucun `DELETE` sur Product/Category dans l'API. |

## 2. Permissions et RBAC admin (vérification)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 2.1 | Vérifier les permissions seedées | Requête locale en lecture seule : les deux permissions existent et sont attribuées à `OWNER`. Elles ne sont pas attribuées à `MANAGER` ; cette attribution reste **À CONFIRMER**. | Vérifié ; aucun changement de rôle appliqué. |
| 2.2 | Routes admin protégées | Chaque route §2.6 derrière `requirePermission` (pré-handler LOT 2). | Tests 401/403 sans permission et succès avec permission sur une mutation. |

## 3. API catalogue public (`API_CONTRACTS.md` §2.5)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 3.1 | `GET /catalog/categories` | Catégories actives seules, triées `position`. | Implémenté et testé. |
| 3.2 | `GET /catalog/products` | Filtres `category` (slug) et `available` ; tri `(position)` ; produits actifs uniquement. | Implémenté et testé via route injectée. |
| 3.3 | `GET /catalog/products/:slug` | Détail + groupes + options (`min_select`/`max_select`/`position`). | Implémenté ; 404 neutre et groupes/options couverts par tests. |
| 3.4 | Montants en chaînes | `basePriceXof`, `priceDeltaXof` en chaînes entières `^\d+$` + `currencyCode: "XOF"` informatif ; aucun nombre flottant dans la réponse. | Implémenté ; prix sérialisés en chaînes dans les tests. |
| 3.5 | Aucune donnée commerciale inventée | Horaires, zones, frais : jamais inventés ici (sortent de `RestaurantConfig` / décisions à confirmer). | Revue du code. |

## 4. API catalogue admin (`API_CONTRACTS.md` §2.6)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 4.1 | CRUD catégories | `POST/PATCH /admin/catalog/categories` — `catalog:write`. | Tests création/modification, mutation autorisée et accès refusé. |
| 4.2 | CRUD produits | `POST/PATCH /admin/catalog/products...` — `catalog:write`. | Tests service de création/modification et validation XOF. |
| 4.3 | Groupes et options | `POST/PATCH /admin/catalog/products/:id/options...` — `catalog:write`. | Validation des bornes `minSelect <= maxSelect` (422) testée ; création de groupe couverte. |
| 4.4 | Disponibilité | `POST /admin/catalog/products/:id/availability` — `catalog:availability:write`. | Permission dédiée, mutation et audit testés ; lecture publique après mutation à valider en intégration. |
| 4.5 | Validation des prix | `basePriceXof`/`priceDeltaXof` : chaînes `^\d+$`, `BigInt >= 0` ; rejet des décimaux/négatifs/non-numériques (422). | Tests décimal, négatif, vide et dépassement de BIGINT. |
| 4.6 | Audit | Écritures sensibles tracées dans `AuditLog` (sans secret/PII superflu), selon le pattern LOT 2. | Tests des snapshots d'audit de création, modification et disponibilité. |

## 5. Cache Redis (accélérateur facultatif)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 5.1 | Cache lecture publique | Aucun cache Redis catalogue n'est ajouté ; les routes lisent PostgreSQL directement. | Aucun cache serveur à invalider. |
| 5.2 | Invalidation | Les mutations staff invalident les requêtes TanStack Query côté frontend ; il n'y a pas de cache catalogue serveur. | Implémenté côté frontend ; vérification UI authentifiée en attente. |
| 5.3 | Redis absent = dégradé | Le catalogue ne dépend pas de Redis. | Test d'indisponibilité Redis à exécuter. |

## 6. Seed de démo

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 6.1 | Script de seed | Données de démonstration **clairement marquées** (noms/explicitement « démo »), aucun prix ni horaire présenté comme réel ; séparable du seed de production. | Relu ; conforme à l'interdiction d'inventer des règles commerciales (AGENTS §3.3). |
| 6.2 | Idempotence du seed | Réexécution sans erreur ni doublon (`slug` unique). | Seed exécuté deux fois. |
| 6.3 | Prix réels | Les vrais prix/menu restent **À CONFIRMER** par le propriétaire. | Documenté comme décision en attente. |

## 7. Frontend Next.js — branchement API

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 7.1 | Installer TanStack Query | Décision validée (Zustand + TanStack Query) ; présent dans le plan mais **absent de `package.json`** aujourd'hui. Justification : cache/état serveur partagé entre pages menu/recherche/fiche. | Implémenté ; provider monté dans le shell client. |
| 7.2 | Client API catalogue | Helper sous `frontend/src/lib/` (`NEXT_PUBLIC_API_URL`, pattern de `auth-api.ts`), types des réponses. | Implémenté avec types explicites. |
| 7.3 | Alimenter les pages existantes | Remplacer la lecture de `src/data/menu.ts` (données statiques) par l'API pour : `/menu`, `/menu/[slug]`, `/search`, accueil (carrousel). `menu.ts` conservé comme fallback explicite **ou** supprimé — choix à documenter (ne pas présenter des données statiques comme réelles). | Implémenté pour le menu, fiche, recherche et carrousel landing ; visuels statiques du menu ne servent plus de source commerciale. |
| 7.4 | États UI | Chargement (squelettes), erreur (message + retry), vide (catégorie vide), succès sur chaque page branchée. | Implémenté sur menu, fiche et recherche ; revue visuelle et E2E restent à exécuter. |
| 7.5 | Montants | Chaînes entières depuis l'API → formatage à l'affichage ; aucun calcul flottant (`BigInt.parse` si calcul nécessaire). | Aucun `parseFloat`/`Number()` sur un prix. |
| 7.6 | Composants existants | Réutiliser `SemiCircularMenuCarousel`, `DishReviewsDrawer`, `DrinkVisual`, `BottomNav`… ; ne pas refondre l'identité visuelle existante. | Pas de refonte non demandée. |
| 7.7 | Disponibilité | Badge « indisponible » sur produit `is_available = false` ; action de commande bloquée côté UI **et** côté backend (LOT 4). | Blocage UI/API présent ; invalidation cache non concernée (pas de cache catalogue ajouté). |
| 7.8 | Console staff catalogue | Onglet protégé par `catalog:write` ; catégories, produits, groupes/options et disponibilité utilisent l'API admin. | Implémenté ; revue navigateur avec session Owner à exécuter. |

## 8. Écrans et maquettes

- [x] L'inventaire des écrans (public + staff) est transmis au propriétaire
      pour création des maquettes — voir le rapport de session ; l'agent ne
      produit pas les maquettes.
- [x] Le propriétaire valide le LOT 3 sans maquettes ; leur intégration est différée à sa demande.

## 9. Revue frontend (skills, sans installation automatique)

| # | Tâche | Détail |
|---|-------|--------|
| 9.1 | Skills de revue uniquement | `regle-60-30-10`, `audit-site-7-regles` (présents dans `agents/skills/`), `analyse-logo` si logo fourni — **aucune installation automatique** (`FRONTEND_SKILLS_AUDIT.md`). |
| 9.2 | Accessibilité de base | Navigation clavier, contrastes, `aria-label` sur les boutons icônes, alt des images. |
| 9.3 | Responsive mobile-first | Accueil, menu, recherche, panier, fiche produit et console staff vérifiés à 390, 768 et 1280 px ; aucun débordement horizontal. |

## 10. Tests obligatoires LOT 3

| # | Test | Attendu |
|---|------|---------|
| 10.1 | `GET` public sans produit/avec produits et catégories | 200 ; forme exacte des payloads. |
| 10.2 | `404` produit inactif | Neutre, aucune fuite d'existence. |
| 10.3 | Prix en chaînes | `^\d+$`, aucun flottant. |
| 10.4 | Rejet prix invalide (décimal, négatif, vide) | 422. |
| 10.5 | `CHECK` SQL `min_select <= max_select` | Erreur de contrainte. |
| 10.6 | RBAC : sans `catalog:write` | 403. |
| 10.7 | Disponibilité admin → lecture publique | Test combiné des routes admin/public : une mutation devient visible dans la lecture publique et le filtre `available=true` l'exclut ; Prisma simulé, invalidations TanStack Query vérifiées dans le code. |
| 10.8 | Redis absent | Test `src/app.test.ts` : ping Redis en échec → 200 dégradé si PostgreSQL est disponible. |
| 10.9 | Seed deux fois | Pas de doublon. |
| 10.10 | Frontend lint + build | Passent. |

## 11. Critères d'acceptation globaux (« terminé » LOT 3)

- [x] Menu public alimenté par PostgreSQL (pas de source statique présentée comme réelle).
- [x] Changement de disponibilité admin reflété côté public ; invalidation des requêtes catalogue/staff.
- [x] Responsive mobile-first sur les écrans publics et staff ; parcours visuel menu → panier → choix retrait/livraison vérifié sans soumettre de commande.
- [x] Aucune information commerciale inventée (prix réels : **À CONFIRMER**).
- [x] Backend : lint, typecheck, tests unitaires + intégration au vert.
- [x] Frontend : lint + typecheck + build au vert.
- [x] Migration testée sur base vierge ; aucun secret committé.
- [x] `agents/PROJECT_STATUS.md` mis à jour.
- [x] Toute vérification non exécutée signalée explicitement.

## 12. Risques LOT 3

| Risque | Gravité | Atténuation |
|--------|---------|-------------|
| Droits/provenance des images (`references/`, `public/images/`) | Haute | Qualifier avant publication ; placeholders sinon. |
| Prix réels inconnus | Moyenne | Seed démo marqué ; placeholders `À CONFIRMER`. |
| Double source de vérité (statique + API) | Haute | Retirer ou clairement marquer `menu.ts` comme fallback ; jamais présenté comme réel. |
| Cache catalogue futur servant du contenu périmé | Moyenne | Aucun cache serveur actuellement ; si ajouté, prévoir TTL et invalidation avant activation. |
| Ajout de dépendance (TanStack Query) | Faible | Décision déjà validée ; justifiée en §7.1. |
| Sur-animation | Faible | Revue skills §9 ; ne pas refondre l'existant. |

## 13. Ordre d'exécution recommandé (micro-tâches)

1. Modèle/migration catalogue → vérifié sur base jetable, contraintes testées
2. API publique et admin (RBAC, validation, audit) → implémentées ; tests ciblés au vert
3. Console staff catalogue → implémentée ; revue navigateur authentifiée et responsive effectuée
4. Seed démo → script présent ; idempotence vérifiée sur base jetable, sans toucher à la base persistante
5. Revue responsive effectuée à 390/768/1280 px sur accueil, menu, recherche, panier, fiche produit et staff ; maquettes/validation propriétaire en attente
6. Tests d'intégration, route availability→public et Redis dégradé vérifiés ; validation propriétaire reste en attente

---

**Règle de sortie LOT 3** : aucun démarrage du LOT 4 (Commandes) tant que les
critères ci-dessus ne sont pas satisfaits et vérifiés.
