# Décision LOT 2 — Authentification OTP/JWT

## Statut

Décision technique mise en œuvre pour le LOT 2, en attente de revue du propriétaire.

## Décision retenue

- Authentification client par OTP à 6 chiffres envoyé par e-mail.
- Inscription avec mot de passe Argon2id.
- Connexion avec e-mail + mot de passe, puis OTP.
- Access token JWT de courte durée.
- Refresh token opaque, stocké uniquement sous forme de HMAC dans PostgreSQL.
- Rotation transactionnelle du refresh token.
- Révocation de famille après réutilisation.
- Cookie web `HttpOnly`, `SameSite=Strict`, `Secure` en production.
- Header `X-Client-Type: mobile` pour recevoir le refresh token dans le JSON.
- Permissions staff vérifiées côté backend.
- Garde du dernier propriétaire actif.

## Pourquoi

- Le frontend possède déjà un parcours d'inscription/connexion OTP par e-mail.
- Le mot de passe reste protégé avec Argon2id.
- Le backend reste la source de vérité pour les permissions et les sessions.
- PostgreSQL conserve les refresh sessions malgré l'indisponibilité de Redis.

## Limites

- Aucun fournisseur SMTP réel n'est fourni dans le dépôt.
- `SMTP_URL` et `SMTP_FROM` sont obligatoires au démarrage.
- La livraison réelle d'e-mails doit être testée avec un fournisseur réel.
- Le mécanisme de mot de passe oublié n'est pas implémenté dans le backend.

## Validation requise

- Choix du fournisseur SMTP de production.
- Durée exacte des access/refresh tokens.
- Politique de rétention des sessions.
- Méthode de connexion client définitive.
