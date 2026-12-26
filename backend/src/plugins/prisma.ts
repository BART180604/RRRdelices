import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

interface PrismaOptions {
  databaseUrl: string;
}

const prismaPlugin: FastifyPluginAsync<PrismaOptions> = async (app, options) => {
  const adapter = new PrismaPg({ connectionString: options.databaseUrl });
  const prisma = new PrismaClient({ adapter });

  app.decorate("prisma", prisma);
  app.addHook("onClose", async () => {
    await prisma.$disconnect();
  });
};

export default fp(prismaPlugin);
