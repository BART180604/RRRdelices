# Triple R Délices

Application web Next.js et API Fastify : catalogue public, panier et commandes,
historique client, suivi et espace opérations du restaurant, dont l'administration du
catalogue. Les éléments suffixés `[DÉMO]` sont des données de développement/test ;
aucun paiement externe n'est intégré.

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

Pour démarrer le frontend en local :

```bash
npm --prefix frontend run dev -- --port 3001
```

## Docker Compose

Pour démarrer les services :

```bash
docker compose up --build
```

Le backend Docker est publié sur `http://localhost:3000`. Le mode backend local utilise
également le port `3000` ; ne les démarrez pas simultanément.
Mailpit reçoit les OTP sans les transmettre à un fournisseur externe : ouvrez
`http://localhost:8025` pour consulter les messages du développement. SMTP et interface
Mailpit sont liés à `127.0.0.1` uniquement.

`/health/ready` vérifie la connectivité des services, pas l'état des migrations.
Vérifiez les migrations disponibles avec `npm --prefix backend run migrate:status`
avant d'utiliser une fonctionnalité qui en dépend.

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
