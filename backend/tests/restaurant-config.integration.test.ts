import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.js";

const env = parseEnv(process.env);
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

beforeAll(async () => {
  await prisma.$queryRawUnsafe("SELECT 1");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("RestaurantConfig migration", () => {
  it("rejects a second singleton identifier", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        "INSERT INTO restaurant_config (id, timezone, currency_code) VALUES (2, 'Africa/Porto-Novo', 'XOF')",
      ),
    ).rejects.toThrow();
  });

  it("rejects a currency other than XOF", async () => {
    await expect(
      prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.$executeRawUnsafe(
          "UPDATE restaurant_config SET currency_code = 'USD' WHERE id = 1",
        );
      }),
    ).rejects.toThrow();
  });
});
