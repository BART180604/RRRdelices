# TODO — LOT 3 : Catalogue & site public (Triple R Délices)

> **Statut** : organisé, **non commencé**.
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
| 2.1 | Vérifier les permissions seedées | `catalog:write` et `catalog:availability:write` déjà présentes dans la migration LOT 2 — vérifier leur présence en base et leur attribution aux rôles appropriés (OWNER ; MANAGER **À CONFIRMER**). | Requête de vérification exécutée ; écarts documentés. |
| 2.2 | Routes admin protégées | Chaque route §2.6 derrière `requirePermission` (pré-handler LOT 2). | Test 403 sans permission ; 200 avec. |

## 3. API catalogue public (`API_CONTRACTS.md` §2.5)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 3.1 | `GET /catalog/categories` | Catégories actives seules, triées `position`. | 200 ; seules les `is_active` renvoyées. |
| 3.2 | `GET /catalog/products` | Filtres `category` (slug) et `available` ; tri `(position)` ; produits actifs uniquement. | 200 ; filtres testés. |
| 3.3 | `GET /catalog/products/:slug` | Détail + groupes + options (`min_select`/`max_select`/`position`). | 200 ; `404` neutre si absent **ou inactif** (pas d'information sur l'existence). |
| 3.4 | Montants en chaînes | `basePriceXof`, `priceDeltaXof` en chaînes entières `^\d+$` + `currencyCode: "XOF"` informatif ; aucun nombre flottant dans la réponse. | Test de format ; aucun `float` dans le payload. |
| 3.5 | Aucune donnée commerciale inventée | Horaires, zones, frais : jamais inventés ici (sortent de `RestaurantConfig` / décisions à confirmer). | Revue du code. |

## 4. API catalogue admin (`API_CONTRACTS.md` §2.6)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 4.1 | CRUD catégories | `POST/PATCH /admin/catalog/categories` — `catalog:write`. | Tests création/modification/403. |
| 4.2 | CRUD produits | `POST/PATCH /admin/catalog/products...` — `catalog:write`. | Idem. |
| 4.3 | Groupes et options | `POST/PATCH /admin/catalog/products/:id/options...` — `catalog:write`. | `CHECK min<=max` testé (422). |
| 4.4 | Disponibilité | `POST /admin/catalog/products/:id/availability` — `catalog:availability:write`. | Test : bascule `is_available` reflétée côté public. |
| 4.5 | Validation des prix | `basePriceXof`/`priceDeltaXof` : chaînes `^\d+$`, `BigInt >= 0` ; rejet des décimaux/négatifs/non-numériques (422). | Tests des cas invalides. |
| 4.6 | Audit | Écritures sensibles tracées dans `AuditLog` (sans secret/PII superflu), selon le pattern LOT 2. | Ligne d'audit présente après mutation. |

## 5. Cache Redis (accélérateur facultatif)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 5.1 | Cache lecture publique | TTL court (60 s proposé, **À CONFIRMER**), préfixe `cache:` (jamais `idem:`). | Clés visibles avec préfixe `cache:`. |
| 5.2 | Invalidation | Tout `POST/PATCH` admin invalide les entrées catalogue concernées. | Test : mutation → lecture publique à jour (pas d'attente TTL). |
| 5.3 | Redis absent = dégradé | Sans Redis, les endpoints fonctionnent sans cache (pattern LOT 1). | Test avec Redis arrêté : 200 sans erreur. |

## 6. Seed de démo

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 6.1 | Script de seed | Données de démonstration **clairement marquées** (noms/explicitement « démo »), aucun prix ni horaire présenté comme réel ; séparable du seed de production. | Relu ; conforme à l'interdiction d'inventer des règles commerciales (AGENTS §3.3). |
| 6.2 | Idempotence du seed | Réexécution sans erreur ni doublon (`slug` unique). | Seed exécuté deux fois. |
| 6.3 | Prix réels | Les vrais prix/menu restent **À CONFIRMER** par le propriétaire. | Documenté comme décision en attente. |

## 7. Frontend Next.js — branchement API

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 7.1 | Installer TanStack Query | Décision validée (Zustand + TanStack Query) ; présent dans le plan mais **absent de `package.json`** aujourd'hui. Justification : cache/état serveur partagé entre pages menu/recherche/fiche. | Dépendance ajoutée + `QueryClientProvider` monté. |
| 7.2 | Client API catalogue | Helper sous `frontend/src/lib/` (`NEXT_PUBLIC_API_URL`, pattern de `auth-api.ts`), types des réponses. | Types partagés, pas de `any`. |
| 7.3 | Alimenter les pages existantes | Remplacer la lecture de `src/data/menu.ts` (données statiques) par l'API pour : `/menu`, `/menu/[slug]`, `/search`, accueil (carrousel). `menu.ts` conservé comme fallback explicite **ou** supprimé — choix à documenter (ne pas présenter des données statiques comme réelles). | Menu affiché = contenu de la base de test. |
| 7.4 | États UI | Chargement (squelettes), erreur (message + retry), vide (catégorie vide), succès sur chaque page branchée. | Les 4 états démontrés (test ou revue manuelle). |
| 7.5 | Montants | Chaînes entières depuis l'API → formatage à l'affichage ; aucun calcul flottant (`BigInt.parse` si calcul nécessaire). | Aucun `parseFloat`/`Number()` sur un prix. |
| 7.6 | Composants existants | Réutiliser `SemiCircularMenuCarousel`, `DishReviewsDrawer`, `DrinkVisual`, `BottomNav`… ; ne pas refondre l'identité visuelle existante. | Pas de refonte non demandée. |
| 7.7 | Disponibilité | Badge « indisponible » sur produit `is_available = false` ; action de commande bloquée côté UI **et** côté backend (LOT 4). | Bascule admin reflétée après invalidation cache. |

## 8. Écrans et maquettes

- [ ] L'inventaire des écrans (public + staff) est transmis au propriétaire
      pour création des maquettes — voir le rapport de session ; l'agent ne
      produit pas les maquettes.
- [ ] Intégrer les maquettes reçues sans changer le périmètre du lot.

## 9. Revue frontend (skills, sans installation automatique)

| # | Tâche | Détail |
|---|-------|--------|
| 9.1 | Skills de revue uniquement | `regle-60-30-10`, `audit-site-7-regles` (présents dans `agents/skills/`), `analyse-logo` si logo fourni — **aucune installation automatique** (`FRONTEND_SKILLS_AUDIT.md`). |
| 9.2 | Accessibilité de base | Navigation clavier, contrastes, `aria-label` sur les boutons icônes, alt des images. |
| 9.3 | Responsive mobile-first | Vérifié sur viewport mobile et desktop. |

## 10. Tests obligatoires LOT 3

| # | Test | Attendu |
|---|------|---------|
| 10.1 | `GET` public sans produit/avec produits | 200 ; forme exacte des payloads. |
| 10.2 | `404` produit inactif | Neutre, aucune fuite d'existence. |
| 10.3 | Prix en chaînes | `^\d+$`, aucun flottant. |
| 10.4 | Rejet prix invalide (décimal, négatif, vide) | 422. |
| 10.5 | `CHECK` SQL `min_select <= max_select` | Erreur de contrainte. |
| 10.6 | RBAC : sans `catalog:write` | 403. |
| 10.7 | Disponibilité admin → lecture publique | Bascule reflétée (invalidation cache). |
| 10.8 | Redis absent | 200 dégradé, pas de crash. |
| 10.9 | Seed deux fois | Pas de doublon. |
| 10.10 | Frontend lint + build | Passent. |

## 11. Critères d'acceptation globaux (« terminé » LOT 3)

- [ ] Menu public alimenté par PostgreSQL (pas de source statique présentée comme réelle).
- [ ] Changement de disponibilité admin reflété côté public (avec cache invalidé).
- [ ] Responsive mobile-first ; états chargement/erreur/vide présents.
- [ ] Aucune information commerciale inventée (prix réels : **À CONFIRMER**).
- [ ] Backend : lint, typecheck, tests unitaires + intégration au vert.
- [ ] Frontend : lint + build au vert.
- [ ] Migration testée sur base vierge ; aucun secret committé.
- [ ] `agents/PROJECT_STATUS.md` mis à jour.
- [ ] Toute vérification non exécutée signalée explicitement.

## 12. Risques LOT 3

| Risque | Gravité | Atténuation |
|--------|---------|-------------|
| Droits/provenance des images (`references/`, `public/images/`) | Haute | Qualifier avant publication ; placeholders sinon. |
| Prix réels inconnus | Moyenne | Seed démo marqué ; placeholders `À CONFIRMER`. |
| Double source de vérité (statique + API) | Haute | Retirer ou clairement marquer `menu.ts` comme fallback ; jamais présenté comme réel. |
| Cache servant du contenu périmé | Moyenne | TTL court + invalidation systématique sur mutation. |
| Ajout de dépendance (TanStack Query) | Faible | Décision déjà validée ; justifiée en §7.1. |
| Sur-animation | Faible | Revue skills §9 ; ne pas refondre l'existant. |

## 13. Ordre d'exécution recommandé (micro-tâches)

1. Migration catalogue (modèle + `CHECK` + index) → tests de contraintes
2. API publique (3 endpoints + formats) → tests publics
3. API admin (RBAC + validation + invalidation cache) → tests admin
4. Seed démo idempotent
5. Frontend : TanStack Query → client API → brancher `/menu`, `/menu/[slug]`, `/search`, accueil → états UI
6. Revue skills + accessibilité + responsive
7. `git status`, suite de tests complète, mise à jour `agents/PROJECT_STATUS.md`

---

**Règle de sortie LOT 3** : aucun démarrage du LOT 4 (Commandes) tant que les
critères ci-dessus ne sont pas satisfaits et vérifiés.
