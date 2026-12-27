import "dotenv/config";
import type { PrismaClient } from "@prisma/client";
import { SmtpMailer } from "./common/mailer.js";
import { buildApp, buildServerLogger } from "./app.js";
import { parseEnv } from "./config/env.js";
import authRoutes from "./modules/auth/auth.routes.js";
import staffRoutes from "./modules/staff/staff.routes.js";

async function main() {
  const env = parseEnv(process.env);
  const app = await buildApp({
    env,
    logger: buildServerLogger(env),
  });
  await app.register(authRoutes, {
    env,
    prisma: app.prisma as PrismaClient,
    mailer: new SmtpMailer(env.SMTP_URL, env.SMTP_FROM),
  });
  await app.register(staffRoutes, {
    prisma: app.prisma as PrismaClient,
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
