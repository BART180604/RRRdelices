// Charge `.env` (chemin `DOTENV_CONFIG_PATH`, sinon `.env` du dossier courant)
// pour les tests d'intégration, qui lisent `process.env` via `parseEnv`.
// Les variables déjà présentes dans l'environnement ne sont pas écrasées.
import "dotenv/config";
