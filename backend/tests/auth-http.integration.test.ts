import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import type { Mailer } from "../src/common/mailer.js";
import { hashPassword } from "../src/common/password.js";
import { parseEnv } from "../src/config/env.js";
import authRoutes from "../src/modules/auth/auth.routes.js";
import staffRoutes from "../src/modules/staff/staff.routes.js";

const env = parseEnv(process.env);
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  retryStrategy: () => null,
});
redis.on("error", () => undefined);

class TestMailer implements Mailer {
  readonly codes = new Map<string, string>();

  async sendOtp(email: string, code: string): Promise<void> {
    this.codes.set(email, code);
  }
}

const mailer = new TestMailer();
const customerEmail = `http-customer-${Date.now()}@example.test`;
const staffEmail = `http-staff-${Date.now()}@example.test`;
const noRoleStaffEmail = `http-no-role-${Date.now()}@example.test`;
let customerAccountId = "";
let staffUserId = "";
let noRoleStaffUserId = "";
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ env, dependencies: { prisma, redis } });
  await app.register(authRoutes, { env, prisma, mailer });
  await app.register(staffRoutes, { prisma });
  await app.ready();
});

afterAll(async () => {
  await prisma.refreshSession.deleteMany({
    where: {
      OR: [{ customerAccountId }, { staffUserId: { in: [staffUserId, noRoleStaffUserId] } }],
    },
  });
  await prisma.staffUserRole.deleteMany({
    where: {
      staffUserId: { in: [staffUserId, noRoleStaffUserId] },
    },
  });
  await prisma.customerAccount.deleteMany({ where: { email: customerEmail } });
  await prisma.staffUser.deleteMany({
    where: { email: { in: [staffEmail, noRoleStaffEmail] } },
  });
  await app.close();
  await prisma.$disconnect();
  redis.disconnect();
});

describe("auth HTTP contract", () => {
  it("registers a customer, verifies OTP and reads the profile", async () => {
    const register = await app.inject({
      method: "POST",
      url: "/auth/customer/register",
      payload: {
        email: customerEmail,
        fullName: "HTTP Customer",
        password: "Password123!",
      },
    });
    expect(register.statusCode).toBe(202);

    const code = mailer.codes.get(customerEmail);
    expect(code).toMatch(/^\d{6}$/);
    const verify = await app.inject({
      method: "POST",
      url: "/auth/customer/otp/verify",
      payload: {
        email: customerEmail,
        code,
        purpose: "register",
      },
    });
    expect(verify.statusCode).toBe(200);
    expect(verify.headers["set-cookie"]).toContain("refresh_token=");

    const body = verify.json();
    customerAccountId = body.profile.id;
    expect(body.accessToken).toBeTruthy();

    const me = await app.inject({
      method: "GET",
      url: "/auth/customer/me",
      headers: {
        authorization: `Bearer ${body.accessToken}`,
      },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({
      id: customerAccountId,
      email: customerEmail,
    });
  });

  it("requires staff permissions on protected staff routes", async () => {
    const ownerRole = await prisma.role.findUniqueOrThrow({
      where: { code: "OWNER" },
    });
    const staff = await prisma.staffUser.create({
      data: {
        email: staffEmail,
        fullName: "HTTP Staff",
        passwordHash: await hashPassword("StaffPassword123!"),
      },
    });
    staffUserId = staff.id;
    await prisma.staffUserRole.create({
      data: {
        staffUserId,
        roleId: ownerRole.id,
      },
    });

    const login = await app.inject({
      method: "POST",
      url: "/auth/staff/login",
      payload: {
        email: staffEmail,
        password: "StaffPassword123!",
      },
    });
    expect(login.statusCode).toBe(200);
    const ownerToken = login.json().accessToken;

    const list = await app.inject({
      method: "GET",
      url: "/staff/users",
      headers: {
        authorization: `Bearer ${ownerToken}`,
      },
    });
    expect(list.statusCode).toBe(200);

    const noRoleStaff = await prisma.staffUser.create({
      data: {
        email: noRoleStaffEmail,
        fullName: "No Role Staff",
        passwordHash: await hashPassword("NoRolePassword123!"),
      },
    });
    noRoleStaffUserId = noRoleStaff.id;
    const noRoleLogin = await app.inject({
      method: "POST",
      url: "/auth/staff/login",
      payload: {
        email: noRoleStaffEmail,
        password: "NoRolePassword123!",
      },
    });
    const noRoleToken = noRoleLogin.json().accessToken;

    const denied = await app.inject({
      method: "GET",
      url: "/staff/users",
      headers: {
        authorization: `Bearer ${noRoleToken}`,
      },
    });
    expect(denied.statusCode).toBe(403);
  });
});
