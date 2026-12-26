import "dotenv/config";
import { buildApp, buildServerLogger } from "./app.js";
import { parseEnv } from "./config/env.js";

async function main() {
  const env = parseEnv(process.env);
  const app = await buildApp({
    env,
    logger: buildServerLogger(env),
  });

  await app.listen({
    host: "0.0.0.0",
    port: env.PORT,
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
