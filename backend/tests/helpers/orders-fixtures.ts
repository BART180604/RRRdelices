import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createAccessToken } from "../../src/common/tokens.js";
import { parseEnv } from "../../src/config/env.js";
import { buildApp } from "../../src/app.js";

export const env = parseEnv(process.env);
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

const ALL_PERMISSIONS = [
  "orders:read",
  "orders:create_manual",
  "orders:status:update",
  "orders:cancel",
  "payments:read",
  "payments:create",
  "payments:refund",
  "deliveries:read",
  "deliveries:update",
];

export async function buildTestApp() {
  const app = await buildApp({ env, prismaClient: prisma, rateLimit: { max: 10_000, timeWindow: 60_000 } });
  await app.ready();
  return app;
}

export async function createStaff(permissions = ALL_PERMISSIONS): Promise<{
  staffUserId: string;
  token: string;
  headers: Record<string, string>;
}> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const staff = await prisma.staffUser.create({
    data: {
      email: `test-staff-${suffix}@example.test`,
      fullName: "Test Staff",
      passwordHash: "not-used-in-http-tests",
    },
  });
  const token = await createAccessToken(
    env.ACCESS_TOKEN_SECRET,
    staff.id,
    "staff",
    permissions,
    env.JWT_ISSUER,
    env.JWT_AUDIENCE,
    env.ACCESS_TOKEN_TTL_SECONDS,
  );
  return {
    staffUserId: staff.id,
    token,
    headers: {
      authorization: `Bearer ${token}`,
      origin: "http://localhost:3000",
    },
  };
}

export async function createCustomer(): Promise<{
  customerAccountId: string;
  token: string;
  headers: Record<string, string>;
}> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const customer = await prisma.customerAccount.create({
    data: {
      email: `test-customer-${suffix}@example.test`,
      fullName: "Test Customer",
      passwordHash: "not-used-in-http-tests",
      isActive: true,
      emailVerifiedAt: new Date(),
    },
  });
  const token = await createAccessToken(
    env.ACCESS_TOKEN_SECRET,
    customer.id,
    "customer",
    [],
    env.JWT_ISSUER,
    env.JWT_AUDIENCE,
    env.ACCESS_TOKEN_TTL_SECONDS,
  );
  return {
    customerAccountId: customer.id,
    token,
    headers: { authorization: `Bearer ${token}`, origin: "http://localhost:3000" },
  };
}

export interface CatalogFixture {
  categoryId: string;
  productId: string;
  secondProductId: string;
  groupId: string;
  optionFreeId: string;
  optionPaidId: string;
  zoneCode: string;
  cleanup: () => Promise<void>;
}

/** Fixtures explicites de test (aucune valeur commerciale semée en production). */
export async function createCatalogFixture(options?: {
  basePriceXof?: bigint;
  optionDeltaXof?: bigint;
  zoneFeeXof?: bigint;
}): Promise<CatalogFixture> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const category = await prisma.category.create({
    data: { name: "Test Category", slug: `test-cat-${suffix}`, position: 0 },
  });
  const product = await prisma.product.create({
    data: {
      categoryId: category.id,
      name: "Test Dish",
      slug: `test-dish-${suffix}`,
      basePriceXof: options?.basePriceXof ?? 1500n,
      isActive: true,
      isAvailable: true,
      position: 0,
    },
  });
  const secondProduct = await prisma.product.create({
    data: {
      categoryId: category.id,
      name: "Unavailable Dish",
      slug: `test-unavailable-${suffix}`,
      basePriceXof: 900n,
      isActive: true,
      isAvailable: false,
      position: 1,
    },
  });
  const group = await prisma.productOptionGroup.create({
    data: {
      productId: product.id,
      name: "Accompagnement",
      minSelect: 0,
      maxSelect: 1,
      position: 0,
    },
  });
  const optionFree = await prisma.productOption.create({
    data: { groupId: group.id, name: "Sans supplément", priceDeltaXof: 0n, position: 0 },
  });
  const optionPaid = await prisma.productOption.create({
    data: {
      groupId: group.id,
      name: "Supplément test",
      priceDeltaXof: options?.optionDeltaXof ?? 300n,
      position: 1,
    },
  });
  const zoneCode = `ZONE-TEST-${suffix}`;
  const zone = await prisma.deliveryZone.create({
    data: { code: zoneCode, label: "Zone test", deliveryFeeXof: options?.zoneFeeXof ?? 500n },
  });

  return {
    categoryId: category.id,
    productId: product.id,
    secondProductId: secondProduct.id,
    groupId: group.id,
    optionFreeId: optionFree.id,
    optionPaidId: optionPaid.id,
    zoneCode: zone.code,
    cleanup: async () => {
      await prisma.deliveryZone.deleteMany({ where: { id: zone.id } });
      await prisma.productOption.deleteMany({ where: { groupId: group.id } });
      await prisma.productOptionGroup.deleteMany({ where: { id: group.id } });
      await prisma.product.deleteMany({ where: { id: { in: [product.id, secondProduct.id] } } });
      await prisma.category.deleteMany({ where: { id: category.id } });
    },
  };
}
