# TODO — LOT 1 : Fondation technique minimale (Triple R Délices)

> **Statut** : **implémenté et vérifié sur la branche `lot-1-fondation`**.  
> **Dépendance** : LOT 0 validé explicitement par le propriétaire.  
> **Règle** : fondation minimale uniquement. Aucun module métier, endpoint métier, migration métier ou commit n'est créé.
> **Sources** : `docs/architecture/IMPLEMENTATION_PLAN.md` § LOT 1, `ARCHITECTURE.md`, `DATA_MODEL.md`, `API_CONTRACTS.md`, `agents/AGENTS.md`.

---

## 0. Prérequis avant toute tâche LOT 1

- [x] Lire `agents/AGENTS.md`, `agents/CAHIER_DES_CHARGES.md`, `agents/PROJECT_STATUS.md`.
- [x] Lire `docs/architecture/IMPLEMENTATION_PLAN.md` (§0 prérequis transverses, § LOT 1).
- [x] Vérifier `git status` : branche `lot-1-fondation`, aucun commit.
- [x] Créer une branche dédiée `lot-1-fondation`.
- [x] Confirmer la validation explicite du LOT 0 par le propriétaire.

---

## 1. Structure et scaffolding du backend

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 1.1 | Initialiser `backend/` | Fastify + TypeScript strict ; dossiers `config/`, `plugins/`, `common/`, `modules/` (vide ou minimal). | `backend/` existe avec structure cohérente. |
| 1.2 | Gestion centralisée des erreurs | Enveloppe `{ "error": { "code", "message", "details" } }` ; codes HTTP 400/401/403/404/409/422/429/500/503. | Tests unitaires d'enveloppe passent. |
| 1.3 | Utilitaire `*_xof` en `BigInt` | Helpers de conversion/validation des montants XOF (chaîne entière JSON → `bigint`, jamais `float`/`double`). | Aucun `float`/`double`/`Number()` sur un montant. |
| 1.4 | Logs JSON structurés (pino) | `requestId` ; redaction obligatoire : mots de passe, `Authorization`, `X-Tracking-Token`, `raw_token`, `trackingUrl`, cookie `__Host-guest_sid`, corps sensibles, PII inutile. | Redaction testée. |
| 1.5 | `modules/` vide ou minimal | Aucune règle métier prématurée ; pas de modèle `Order`, `Payment`, etc. à ce stade. | `modules/` ne contient que du squelette. |

---

## 2. Configuration et environnement

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 2.1 | `.env.example` (valeurs factices) | `DATABASE_URL`, `REDIS_URL`, `PORT`, `BUSINESS_TIMEZONE` (`Africa/Porto-Novo`), `REFRESH_TOKEN_SECRET`, `TRACKING_TOKEN_SECRET_V1`, `IDEMPOTENCY_SCOPE_SECRET`. **Aucun `.env` commité.** | `.env.example` présent ; `.env` ignoré par Git. |
| 2.2 | Validation fail-fast au démarrage | Vérifier présence des variables obligatoires : `DATABASE_URL`, `REDIS_URL`, `PORT`, `BUSINESS_TIMEZONE`, secrets ; échouer proprement si absente. | Échec propre si variable manquante. |
| 2.3 | Constante devise | `currency_code = 'XOF'` informatif unique ; **pas de `CURRENCY_CODE` multi-devises** en v1. | `CHECK (currency_code = 'XOF')` en base. |

---

## 3. Docker et orchestration

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 3.1 | `docker-compose.yml` minimal | PostgreSQL + Redis + backend ; 3 services maximum (ressources machine limitées). | `docker compose up` démarre sans erreur. |
| 3.2 | Volumes nommés PostgreSQL | Persistance locale de test. | Données survivent au redémarrage du conteneur DB. |
| 3.3 | README.md de démarrage Linux | Commandes de build, lancement, santé, arrêt. | Un développeur peut démarrer l'environnement seul. |
| 3.4 | Épinglage des versions | Node 20.19.4 et Docker 29.2.1 observés ; épingler dans `package.json` et Dockerfile. | Versions cohérentes et documentées. |

---

## 4. Backend Fastify : plugins et base

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 4.1 | Plugin Prisma | Connexion PostgreSQL via Prisma Client ; pas de `migrate reset` sur base non jetable. | Connexion DB établie en test. |
| 4.2 | Redis optionnel / non bloquant | Connexion paresseuse ; dégradée sans faire échouer le démarrage ; préfixes `rl:`, `cache:` uniquement (aucun `idem:`). | Démarrage réussi même si Redis absent. |
| 4.3 | CORS strict | Liste blanche d'origines autorisées ; headers limités. | CORS configuré. |
| 4.4 | Rate-limit de base dégradé | Si Redis indisponible, le rate-limit est dégradé sans bloquer les opérations métier. | Fonctionne sans Redis. |
| 4.5 | Gestion centralisée des erreurs | Middleware global Fastify ; logs redactés. | Pas de stack trace sensible exposée. |

---

## 5. Première migration : `RestaurantConfig` (singleton)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 5.1 | Migration SQL versionnée | Fichier `.sql` exécuté par Prisma Migrate ; relu et testé sur base de test. | Migration s'applique sur base vierge de test. |
| 5.2 | `RestaurantConfig` singleton | `id SMALLINT PRIMARY KEY` + `CHECK (id = 1)` ; `CHECK (currency_code = 'XOF')` ; `timezone` (`Africa/Porto-Novo` initial, configurable) ; `currency_code` ; `created_at` ; `updated_at`. | `CHECK (id = 1)` : insertion `id = 2` ou seconde ligne `id = 1` rejetée. |
| 5.3 | Prisma schema | `id Int @id @db.SmallInt` ; migration SQL personnalisée pour le `CHECK`. | Prisma Migrate génère et applique sans erreur. |
| 5.4 | Aucune table métier v1 | Pas de `Order`, `Payment`, `RefreshSession`, `IdempotencyRecord` à ce stade. | Seul `RestaurantConfig` existe après migration. |

---

## 6. Healthchecks

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 6.1 | `/health/live` | Processus vivant. | Renvoie `200` si le backend tourne. |
| 6.2 | `/health/ready` — PostgreSQL obligatoire | PostgreSQL absent ou inaccessible → `503`. | `503` sans PostgreSQL. |
| 6.3 | `/health/ready` — Redis facultatif | Redis absent → `200` avec `{ "status": "degraded", "dependencies": { "postgres": "up", "redis": "down" } }`. | `200 degraded` sans Redis. |
| 6.4 | Test santé | Tests d'intégration contre PostgreSQL/Redis de test. | Tous les scénarios santé passent. |

---

## 7. Scripts et tooling

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 7.1 | `dev` | Lancement en mode développement. | Démarre le backend en local. |
| 7.2 | `test` | Exécution des tests (unitaire + intégration socle). | Tous les tests passent. |
| 7.3 | `lint` | Lint du backend (ESLint/Prettier ou équivalent). | Aucun avertissement bloquant. |
| 7.4 | `typecheck` | Contrôle de types TypeScript strict. | Aucun erreur de type. |
| 7.5 | `build` | Build de production du backend. | Build réussi. |
| 7.6 | `migrate` | Exécution des migrations Prisma. | Migration appliquée proprement. |

---

## 8. Tests d'intégration socle (LOT 1)

| # | Tâche | Détail | Critère d'acceptation |
|---|-------|--------|----------------------|
| 8.1 | `/health/live` | Vérifier processus vivant. | `200`. |
| 8.2 | `/health/ready` avec PostgreSQL seul | Redis absent → `200 degraded`. | `200` avec champ dégradé. |
| 8.3 | `/health/ready` sans PostgreSQL | PostgreSQL absent → `503`. | `503`. |
| 8.4 | Connexion Redis | Quand présent, fonctionne ; quand absent, dégradé. | Pas de crash. |
| 8.5 | `CHECK (id = 1)` | Insertion `id = 2` ou seconde ligne `id = 1` rejetée. | Erreur de contrainte levée. |
| 8.6 | `CHECK (currency_code = 'XOF')` | Valeur autre que `XOF` rejetée. | Erreur de contrainte levée. |

---

## 9. Vérifications et critères d'acceptation globaux (définition de « terminé » LOT 1)

- [x] `docker compose up` démarre (PostgreSQL + Redis + backend).
- [x] `/health/ready` OK avec Redis opérationnel ou en mode dégradé.
- [x] Migration `RestaurantConfig` s'applique sur base vierge de test.
- [x] Lint, typecheck, tests, build passent.
- [x] Aucun secret commité (`.env` ignoré, `.env.example` avec valeurs factices).
- [x] `agents/PROJECT_STATUS.md` mis à jour (lot en cours : LOT 1).
- [x] Toute vérification non exécutée est signalée explicitement.

---

## 10. Risques identifiés pour LOT 1

| Risque | Gravité | Atténuation |
|--------|---------|-------------|
| Épinglage des versions (Node 20.19.4, Docker 29.2.1 observés) | Moyenne | Épingler dans `package.json` et Dockerfile dès LOT 1. |
| Ressources machine limitées (3 services max) | Moyenne | Ne pas ajouter de service supplémentaire en LOT 1. |
| Migration SQL personnalisée oubliée ou non testée | Moyenne | Relire et tester sur base de test avant application (AGENTS §8). |
| Secret commité par erreur | Haute | `.env` dans `.gitignore` ; `.env.example` uniquement. |
| Multi-devises prématurée | Haute | `currency_code = 'XOF'` unique informatif ; aucune table d'échelle. |

---

## 11. Ordre d'exécution recommandé (micro-tâches)

1. `docker-compose.yml` → squelette Fastify → config env
2. Prisma + migration `RestaurantConfig` (`SMALLINT id=1` + `CHECK`)
3. Redis optionnel → health (DB obligatoire / Redis dégradé)
4. Tests d'intégration socle → lint/typecheck/build
5. `git status`, tests exécutés, mise à jour `agents/PROJECT_STATUS.md`

---

**Règle de sortie LOT 1** : aucun lot suivant (LOT 2…) n'est démarré tant que tous les critères d'acceptation ci-dessus ne sont pas satisfaits et vérifiés.
