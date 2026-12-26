# Triple R Délices — LOT 1

Ce dépôt contient la fondation technique minimale du backend. Le LOT 1 n'implémente aucun
module métier.

## Prérequis

- Linux
- Node.js `20.19.4`
- npm
- Docker `29.2.1`
- Docker Compose v2

## Démarrage local

1. Copier les variables d'environnement factices :

   ```bash
   cp .env.example .env
   ```

2. Installer les dépendances du backend :

   ```bash
   npm --prefix backend ci
   ```

3. Démarrer PostgreSQL et Redis :

   ```bash
   docker compose up -d postgres redis
   ```

4. Générer Prisma et appliquer la première migration :

   ```bash
   npm --prefix backend run prisma:generate
   npm --prefix backend run migrate
   ```

5. Démarrer le backend :

   ```bash
   npm --prefix backend run dev
   ```

6. Vérifier les endpoints :

   ```bash
   curl http://localhost:3000/health/live
   curl http://localhost:3000/health/ready
   ```

## Docker Compose

Pour démarrer les trois services :

```bash
docker compose up --build
```

Le backend Docker est publié sur `http://localhost:3001`. Les endpoints locaux du mode
développement restent sur `http://localhost:3000`.

La migration Prisma doit être appliquée avant que `/health/ready` puisse devenir `ready`.

## Commandes backend

Depuis `backend/` :

- `npm run dev` — démarrage développement
- `npm run test` — tests unitaires
- `npm run test:integration` — tests PostgreSQL/Redis
- `npm run lint` — ESLint
- `npm run format:check` — formatage
- `npm run typecheck` — contrôle TypeScript strict
- `npm run build` — build de production
- `npm run migrate` — appliquer les migrations
- `npm run migrate:status` — état des migrations

## Santé

- `/health/live` retourne `200` lorsque le processus répond.
- `/health/ready` retourne `503` si PostgreSQL est indisponible.
- `/health/ready` retourne `200` avec `status: degraded` si Redis est indisponible.

Redis est une dépendance auxiliaire. Il ne remplace jamais PostgreSQL.

## Sécurité

- `.env` est ignoré par Git.
- `.env.example` contient uniquement des valeurs factices.
- Les secrets ne doivent pas être journalisés.
- Les logs redigent les mots de passe, tokens, cookies et liens de suivi.
- Les montants XOF utilisent `bigint`, jamais `number`.
