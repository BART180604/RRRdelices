import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.integration.test.ts"],
    setupFiles: ["tests/setup-env.ts"],
    // Les fichiers partagent la même base PostgreSQL : exécuter en parallèle
    // fait créer un OWNER actif par un fichier pendant qu'un autre asserte
    // « aucun autre OWNER actif » (course intermittente observée).
    fileParallelism: false,
    clearMocks: true,
    testTimeout: 20_000,
  },
});
