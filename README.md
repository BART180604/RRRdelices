# Triple R Délices — LOT 2

Ce dépôt contient la fondation technique et l'authentification OTP/JWT. Le LOT 3
catalogue et le LOT 4 commandes ne sont pas encore implémentés.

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

4. Générer Prisma et appliquer les migrations :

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

## Authentification

Le backend propose :

- `POST /auth/customer/register`
- `POST /auth/customer/login`
- `POST /auth/customer/otp/verify`
- `POST /auth/customer/refresh`
- `POST /auth/customer/logout`
- `GET /auth/customer/me`
- `POST /auth/staff/login`
- `POST /auth/staff/refresh`
- `POST /auth/staff/logout`
- `GET /auth/staff/me`
- `GET /staff/users`

Les OTP sont envoyés par SMTP. Configurez `SMTP_URL` et `SMTP_FROM`.
L'envoi réel doit être testé avec un fournisseur SMTP de production.

Le frontend utilise `NEXT_PUBLIC_API_URL`. Copiez
`frontend/.env.example` vers `frontend/.env.local`.

## Docker Compose

Pour démarrer les trois services :

```bash
docker compose up --build
```

Le backend Docker est publié sur `http://localhost:3002`. Les endpoints locaux du mode
développement restent sur `http://localhost:3000`.

La migration Prisma doit être appliquée avant que `/health/ready` puisse devenir `ready`.

## Commandes backend

Depuis `backend/` :

- `npm run dev` — démarrage développement
- `npm run test` — tests unitaires
- `npm run test:integration` — tests PostgreSQL/Redis/OTP/JWT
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
- Les refresh tokens sont persistés sous forme de hash.
- Les OTP sont persistés sous forme de hash HMAC.
