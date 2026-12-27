import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../src/common/password.js";
import { verifyAccessToken } from "../src/common/tokens.js";
import { parseEnv } from "../src/config/env.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { StaffService } from "../src/modules/staff/staff.service.js";
import type { Mailer } from "../src/common/mailer.js";

const env = parseEnv(process.env);
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

class TestMailer implements Mailer {
  readonly codes = new Map<string, string>();

  async sendOtp(email: string, code: string): Promise<void> {
    this.codes.set(email, code);
  }
}

const mailer = new TestMailer();
const service = new AuthService({ prisma, env, mailer });
const staffService = new StaffService(prisma);

const customerEmail = `customer-${Date.now()}@example.test`;
const reuseEmail = `reuse-${Date.now()}@example.test`;
const staffEmail = `staff-${Date.now()}@example.test`;
let customerAccountId = "";
let staffUserId = "";
let secondStaffUserId = "";

beforeAll(async () => {
  await prisma.$queryRawUnsafe("SELECT 1");
});

afterAll(async () => {
  await prisma.refreshSession.deleteMany({
    where: {
      OR: [
        { customerAccount: { email: { in: [customerEmail, reuseEmail] } } },
        { staffUser: { email: staffEmail } },
      ],
    },
  });
  await prisma.staffUserRole.deleteMany({
    where: {
      staffUserId: {
        in: [staffUserId, secondStaffUserId].filter(Boolean),
      },
    },
  });
  await prisma.customerAccount.deleteMany({
    where: { email: { in: [customerEmail, reuseEmail] } },
  });
  await prisma.staffUser.deleteMany({ where: { email: staffEmail } });
  await prisma.staffUser.deleteMany({
    where: { email: `second-${staffEmail}` },
  });
  await prisma.$disconnect();
});

describe("customer OTP authentication", () => {
  it("registers, verifies OTP and rotates the refresh token", async () => {
    await service.registerCustomer({
      email: customerEmail,
      fullName: "Client Test",
      password: "Password123!",
      phone: "+2290100000001",
    });

    const code = mailer.codes.get(customerEmail);
    expect(code).toMatch(/^\d{6}$/);

    const verified = await service.verifyCustomerOtp({
      email: customerEmail,
      code: code ?? "",
      purpose: "register",
    });
    customerAccountId = verified.profile.id;

    expect(verified.profile.email).toBe(customerEmail);
    expect(verified.profile.emailVerifiedAt).toBeInstanceOf(Date);
    expect(verified.tokens.accessToken).toBeTruthy();
    expect(verified.tokens.refreshToken).toBeTruthy();

    const claims = await verifyAccessToken(
      env.ACCESS_TOKEN_SECRET,
      verified.tokens.accessToken,
      env.JWT_ISSUER,
      env.JWT_AUDIENCE,
    );
    expect(claims.kind).toBe("customer");
    expect(claims.sub).toBe(customerAccountId);

    const refreshed = await service.refreshCustomer(verified.tokens.refreshToken);
    expect(refreshed.tokens.refreshToken).not.toBe(verified.tokens.refreshToken);

    await expect(service.refreshCustomer(verified.tokens.refreshToken)).rejects.toMatchObject({
      code: "AUTH_REFRESH_INVALID",
      statusCode: 401,
    });
  });

  it("rejects an invalid OTP code", async () => {
    await service.requestCustomerLogin({
      email: customerEmail,
      password: "Password123!",
    });
    const actualCode = mailer.codes.get(customerEmail);
    const invalidCode = actualCode === "000000" ? "000001" : "000000";
    await expect(
      service.verifyCustomerOtp({
        email: customerEmail,
        code: invalidCode,
        purpose: "login",
      }),
    ).rejects.toMatchObject({
      code: "OTP_INVALID",
      statusCode: 401,
    });
  });

  it("revokes the whole refresh family when an old token is replayed", async () => {
    await service.registerCustomer({
      email: reuseEmail,
      fullName: "Reuse Test",
      password: "Password123!",
    });
    const code = mailer.codes.get(reuseEmail);
    expect(code).toMatch(/^\d{6}$/);

    const verified = await service.verifyCustomerOtp({
      email: reuseEmail,
      code: code ?? "",
      purpose: "register",
    });
    const rotated = await service.refreshCustomer(verified.tokens.refreshToken);
    expect(rotated.tokens.refreshToken).not.toBe(verified.tokens.refreshToken);

    // Rejeu de l'ancien token : rejet ET révocation de toute la famille.
    await expect(service.refreshCustomer(verified.tokens.refreshToken)).rejects.toMatchObject({
      code: "AUTH_REFRESH_INVALID",
      statusCode: 401,
    });

    // Le token encore "valide" de la même famille doit maintenant être refusé.
    await expect(service.refreshCustomer(rotated.tokens.refreshToken)).rejects.toMatchObject({
      code: "AUTH_REFRESH_INVALID",
      statusCode: 401,
    });

    const audit = await prisma.auditLog.findFirst({
      where: { action: "REFRESH_REUSE_DETECTED", actorCustomer: { email: reuseEmail } },
    });
    expect(audit).not.toBeNull();
  });

  it("revokes the refresh family when the account is disabled", async () => {
    // Token frais : le précédent a été révoqué par la détection de réutilisation
    // du test « replayed old token » (révocation de famille maintenant persistante).
    await service.requestCustomerLogin({
      email: customerEmail,
      password: "Password123!",
    });
    const freshCode = mailer.codes.get(customerEmail);
    const fresh = await service.verifyCustomerOtp({
      email: customerEmail,
      code: freshCode ?? "",
      purpose: "login",
    });

    await prisma.customerAccount.update({
      where: { id: customerAccountId },
      data: { isActive: false },
    });
    await expect(service.refreshCustomer(fresh.tokens.refreshToken)).rejects.toMatchObject({
      code: "AUTH_ACCOUNT_DISABLED",
      statusCode: 403,
    });
  });
});

describe("staff password authentication", () => {
  it("logs in with Argon2id and reads owner permissions", async () => {
    const passwordHash = await hashPassword("StaffPassword123!");
    const staff = await prisma.staffUser.create({
      data: {
        email: staffEmail,
        fullName: "Staff Test",
        passwordHash,
        isActive: true,
      },
    });
    staffUserId = staff.id;

    const ownerRole = await prisma.role.findUniqueOrThrow({
      where: { code: "OWNER" },
    });
    await prisma.staffUserRole.create({
      data: {
        staffUserId,
        roleId: ownerRole.id,
      },
    });

    expect(
      await prisma.staffUserRole.count({
        where: {
          roleId: ownerRole.id,
          staffUserId: { not: staffUserId },
          staffUser: { isActive: true },
        },
      }),
    ).toBe(0);

    const login = await service.staffLogin({
      email: staffEmail,
      password: "StaffPassword123!",
    });
    expect(login.profile.permissions).toContain("staff:read");
    expect(login.profile.permissions).toContain("audit:read");

    const claims = await verifyAccessToken(
      env.ACCESS_TOKEN_SECRET,
      login.tokens.accessToken,
      env.JWT_ISSUER,
      env.JWT_AUDIENCE,
    );
    expect(claims.kind).toBe("staff");
    expect(claims.sub).toBe(staffUserId);

    await expect(staffService.disable(staffUserId, staffUserId)).rejects.toMatchObject({
      code: "STAFF_LAST_OWNER",
      statusCode: 409,
    });
    await expect(
      staffService.setRoles(staffUserId, ["MANAGER"], staffUserId),
    ).rejects.toMatchObject({
      code: "STAFF_LAST_OWNER",
      statusCode: 409,
    });

    const second = await staffService.create(
      {
        email: `second-${staffEmail}`,
        fullName: "Second Staff",
        password: "SecondPassword123!",
      },
      staffUserId,
    );
    secondStaffUserId = second.id;
    await prisma.staffUserRole.create({
      data: {
        staffUserId: secondStaffUserId,
        roleId: ownerRole.id,
      },
    });

    await expect(staffService.disable(staffUserId, staffUserId)).resolves.toMatchObject({
      isActive: false,
    });
  });

  describe("refresh session integrity", () => {
    it("rejects a session without exactly one subject", async () => {
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO refresh_session (id, token_hash, family_id, expires_at)
           VALUES (gen_random_uuid(), 'invalid-session-hash', gen_random_uuid(), now() + interval '1 day')`,
        ),
      ).rejects.toThrow();
    });
  });
});
