import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import type { Env } from "../../config/env.js";
import { AppError } from "../../common/errors.js";
import { hashPassword, verifyPassword } from "../../common/password.js";
import { generateOtpCode, hashOtpCode, verifyOtpCode } from "../../common/otp.js";
import { createAccessToken, createOpaqueToken, hashOpaqueToken } from "../../common/tokens.js";
import type { Mailer } from "../../common/mailer.js";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface CustomerProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerifiedAt: Date;
}

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  permissions: string[];
}

interface AuthServiceOptions {
  prisma: PrismaClient;
  env: Env;
  mailer: Mailer;
}

type CustomerPurpose = "register" | "login";

export class AuthService {
  constructor(private readonly options: AuthServiceOptions) {}

  async registerCustomer(input: {
    email: string;
    fullName: string;
    password: string;
    phone?: string | undefined;
  }): Promise<void> {
    const email = normalizeEmail(input.email);
    const existing = await this.options.prisma.customerAccount.findUnique({
      where: { email },
    });

    if (existing?.isActive) {
      throw new AppError("CONFLICT", "An account already exists", 409);
    }

    const passwordHash = await hashPassword(input.password);
    const account = existing
      ? await this.options.prisma.customerAccount.update({
          where: { id: existing.id },
          data: {
            fullName: input.fullName,
            passwordHash,
            phone: input.phone ?? null,
          },
        })
      : await this.options.prisma.customerAccount.create({
          data: {
            email,
            fullName: input.fullName,
            passwordHash,
            phone: input.phone ?? null,
            isActive: false,
          },
        });

    await this.createOtpChallenge(account.id, email, "register");
  }

  async requestCustomerLogin(input: { email: string; password: string }): Promise<void> {
    const email = normalizeEmail(input.email);
    const account = await this.options.prisma.customerAccount.findUnique({
      where: { email },
    });

    if (
      !account ||
      !account.isActive ||
      !(await verifyPassword(input.password, account.passwordHash))
    ) {
      throw new AppError("AUTH_INVALID_CREDENTIALS", "Invalid credentials", 401);
    }

    await this.createOtpChallenge(account.id, email, "login");
  }

  async verifyCustomerOtp(input: {
    email: string;
    code: string;
    purpose: CustomerPurpose;
  }): Promise<{ profile: CustomerProfile; tokens: AuthTokens }> {
    const email = normalizeEmail(input.email);
    const challenge = await this.options.prisma.otpChallenge.findFirst({
      where: {
        email,
        purpose: input.purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!challenge || challenge.attemptCount >= this.options.env.OTP_MAX_ATTEMPTS) {
      throw new AppError("OTP_INVALID", "The verification code is invalid", 401);
    }

    if (!verifyOtpCode(this.options.env.OTP_SECRET, input.code, challenge.codeHash)) {
      await this.options.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attemptCount: { increment: 1 } },
      });
      throw new AppError("OTP_INVALID", "The verification code is invalid", 401);
    }

    const account = await this.options.prisma.$transaction(async (tx) => {
      await tx.otpChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });

      const current = await tx.customerAccount.findUnique({
        where: { id: challenge.customerAccountId ?? "" },
      });
      if (!current) {
        throw new AppError("AUTH_ACCOUNT_NOT_FOUND", "Account not found", 404);
      }

      if (input.purpose === "register") {
        const updated = await tx.customerAccount.update({
          where: { id: current.id },
          data: {
            isActive: true,
            emailVerifiedAt: new Date(),
          },
        });
        await tx.auditLog.create({
          data: {
            actorCustomerId: updated.id,
            action: "CUSTOMER_OTP_VERIFIED",
            entityType: "CustomerAccount",
            entityId: updated.id,
          },
        });
        return updated;
      }

      await tx.auditLog.create({
        data: {
          actorCustomerId: current.id,
          action: "CUSTOMER_OTP_VERIFIED",
          entityType: "CustomerAccount",
          entityId: current.id,
        },
      });
      return current;
    });

    const profile: CustomerProfile = {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      phone: account.phone,
      emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
    };
    const tokens = await this.createCustomerTokens(account.id);
    return { profile, tokens };
  }

  async refreshCustomer(refreshToken: string): Promise<{
    profile: CustomerProfile;
    tokens: AuthTokens;
  }> {
    const result = await this.rotateRefreshSession(refreshToken, "customer");
    const account = await this.options.prisma.customerAccount.findUnique({
      where: { id: result.subjectId },
    });
    if (!account || !account.isActive) {
      throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
    }

    const profile: CustomerProfile = {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      phone: account.phone,
      emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
    };
    const tokens = await this.createCustomerTokens(account.id, result.refreshToken);
    return { profile, tokens };
  }

  async logoutCustomer(refreshToken: string): Promise<void> {
    await this.revokeRefreshSession(refreshToken);
  }

  async customerMe(subject: string): Promise<CustomerProfile> {
    const account = await this.options.prisma.customerAccount.findUnique({
      where: { id: subject },
    });
    if (!account || !account.isActive) {
      throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
    }

    return {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      phone: account.phone,
      emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
    };
  }

  async staffLogin(input: {
    email: string;
    password: string;
  }): Promise<{ profile: StaffProfile; tokens: AuthTokens }> {
    const staff = await this.options.prisma.staffUser.findUnique({
      where: { email: normalizeEmail(input.email) },
    });
    if (!staff || !staff.isActive || !(await verifyPassword(input.password, staff.passwordHash))) {
      throw new AppError("AUTH_INVALID_CREDENTIALS", "Invalid credentials", 401);
    }

    const permissions = await this.readStaffPermissions(staff.id);
    await this.options.prisma.auditLog.create({
      data: {
        actorStaffUserId: staff.id,
        action: "STAFF_LOGIN",
        entityType: "StaffUser",
        entityId: staff.id,
      },
    });
    const tokens = await this.createStaffTokens(staff.id, permissions);
    return {
      profile: {
        id: staff.id,
        email: staff.email,
        fullName: staff.fullName,
        permissions,
      },
      tokens,
    };
  }

  async refreshStaff(refreshToken: string): Promise<{
    profile: StaffProfile;
    tokens: AuthTokens;
  }> {
    const result = await this.rotateRefreshSession(refreshToken, "staff");
    const staff = await this.options.prisma.staffUser.findUnique({
      where: { id: result.subjectId },
    });
    if (!staff || !staff.isActive) {
      throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
    }

    const permissions = await this.readStaffPermissions(staff.id);
    const tokens = await this.createStaffTokens(staff.id, permissions, result.refreshToken);
    return {
      profile: {
        id: staff.id,
        email: staff.email,
        fullName: staff.fullName,
        permissions,
      },
      tokens,
    };
  }

  async logoutStaff(refreshToken: string): Promise<void> {
    await this.revokeRefreshSession(refreshToken);
  }

  async staffMe(subject: string): Promise<StaffProfile> {
    const staff = await this.options.prisma.staffUser.findUnique({
      where: { id: subject },
    });
    if (!staff || !staff.isActive) {
      throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
    }

    const permissions = await this.readStaffPermissions(staff.id);
    return {
      id: staff.id,
      email: staff.email,
      fullName: staff.fullName,
      permissions,
    };
  }

  private async createOtpChallenge(
    customerAccountId: string,
    email: string,
    purpose: CustomerPurpose,
  ): Promise<void> {
    const code = generateOtpCode();
    const challenge = await this.options.prisma.otpChallenge.create({
      data: {
        customerAccountId,
        email,
        purpose,
        codeHash: hashOtpCode(this.options.env.OTP_SECRET, code),
        expiresAt: new Date(Date.now() + this.options.env.OTP_TTL_SECONDS * 1000),
      },
    });

    try {
      await this.options.mailer.sendOtp(email, code);
    } catch (error) {
      await this.options.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });
      throw error;
    }
  }

  private async createCustomerTokens(
    customerAccountId: string,
    existingRefreshToken?: string,
  ): Promise<AuthTokens> {
    const accessToken = await this.createAccessToken(customerAccountId, "customer", []);
    const refreshToken = existingRefreshToken ?? createOpaqueToken();
    const tokenHash = hashOpaqueToken(this.options.env.REFRESH_TOKEN_SECRET, refreshToken);

    if (!existingRefreshToken) {
      await this.options.prisma.refreshSession.create({
        data: {
          tokenHash,
          familyId: randomUUID(),
          customerAccountId,
          expiresAt: new Date(Date.now() + this.options.env.REFRESH_TOKEN_TTL_SECONDS * 1000),
        },
      });
    }

    return {
      accessToken,
      refreshToken,
      expiresIn: this.options.env.ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  private async createStaffTokens(
    staffUserId: string,
    permissions: string[],
    existingRefreshToken?: string,
  ): Promise<AuthTokens> {
    const accessToken = await this.createAccessToken(staffUserId, "staff", permissions);
    const refreshToken = existingRefreshToken ?? createOpaqueToken();
    const tokenHash = hashOpaqueToken(this.options.env.REFRESH_TOKEN_SECRET, refreshToken);

    if (!existingRefreshToken) {
      await this.options.prisma.refreshSession.create({
        data: {
          tokenHash,
          familyId: randomUUID(),
          staffUserId,
          expiresAt: new Date(Date.now() + this.options.env.REFRESH_TOKEN_TTL_SECONDS * 1000),
        },
      });
    }

    return {
      accessToken,
      refreshToken,
      expiresIn: this.options.env.ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  private async createAccessToken(
    subject: string,
    kind: "staff" | "customer",
    permissions: string[],
  ): Promise<string> {
    return createAccessToken(
      this.options.env.ACCESS_TOKEN_SECRET,
      subject,
      kind,
      permissions,
      this.options.env.JWT_ISSUER,
      this.options.env.JWT_AUDIENCE,
      this.options.env.ACCESS_TOKEN_TTL_SECONDS,
    );
  }

  private async readStaffPermissions(staffUserId: string): Promise<string[]> {
    const rows = await this.options.prisma.staffUserRole.findMany({
      where: {
        staffUserId,
        role: { isActive: true },
      },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    return [
      ...new Set(rows.flatMap((row) => row.role.permissions.map((entry) => entry.permission.code))),
    ].sort();
  }

  private async rotateRefreshSession(
    refreshToken: string,
    kind: "staff" | "customer",
  ): Promise<{ subjectId: string; refreshToken: string }> {
    const tokenHash = hashOpaqueToken(this.options.env.REFRESH_TOKEN_SECRET, refreshToken);
    const prisma = this.options.prisma;

    const current = await prisma.refreshSession.findUnique({ where: { tokenHash } });
    const subjectId = current
      ? kind === "staff"
        ? current.staffUserId
        : current.customerAccountId
      : null;

    // Chemins d'échec : la révocation de famille doit être committée AVANT le
    // `throw`. Précédemment elle était exécutée dans la même transaction que le
    // `throw` : le rollback l'annulait (réutilisation détectée mais famille
    // finalement intacte — couvert par le test « replayed old token »).
    if (!current || current.revokedAt || current.expiresAt <= new Date() || !subjectId) {
      if (current) {
        await this.revokeRefreshFamily(current, "REFRESH_REUSE_DETECTED");
      }
      throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is invalid", 401);
    }

    const subject =
      kind === "staff"
        ? await prisma.staffUser.findUnique({ where: { id: subjectId } })
        : await prisma.customerAccount.findUnique({ where: { id: subjectId } });
    if (!subject || !subject.isActive) {
      await this.revokeRefreshFamily(current);
      throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
    }

    return prisma.$transaction(async (tx) => {
      // Re-vérification atomique du token sous verrou de course : si une
      // réutilisation concurrente a révoqué la ligne entre la lecture et ici,
      // on refuse sans tourner (la révocation est déjà committée par l'autre
      // tentative ou interviendra au prochain essai).
      const live = await tx.refreshSession.findUnique({ where: { tokenHash } });
      if (!live || live.revokedAt || live.expiresAt <= new Date()) {
        throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is invalid", 401);
      }

      const liveSubject =
        kind === "staff"
          ? await tx.staffUser.findUnique({ where: { id: subjectId } })
          : await tx.customerAccount.findUnique({ where: { id: subjectId } });
      if (!liveSubject || !liveSubject.isActive) {
        throw new AppError("AUTH_ACCOUNT_DISABLED", "Account is disabled", 403);
      }

      const nextRefreshToken = createOpaqueToken();
      const nextId = randomUUID();
      const nextHash = hashOpaqueToken(this.options.env.REFRESH_TOKEN_SECRET, nextRefreshToken);
      await tx.refreshSession.create({
        data: {
          id: nextId,
          tokenHash: nextHash,
          familyId: live.familyId,
          staffUserId: kind === "staff" ? subjectId : null,
          customerAccountId: kind === "customer" ? subjectId : null,
          expiresAt: new Date(Date.now() + this.options.env.REFRESH_TOKEN_TTL_SECONDS * 1000),
        },
      });
      await tx.refreshSession.update({
        where: { id: live.id },
        data: {
          revokedAt: new Date(),
          replacedById: nextId,
        },
      });

      return { subjectId, refreshToken: nextRefreshToken };
    });
  }

  /**
   * Révoque toute une famille de refresh sessions dans une transaction dédiée
   * qui se committe avant le `throw` appelant (une révocation faite dans la
   * même transaction qu'une erreur est annulée par le rollback).
   */
  private async revokeRefreshFamily(
    session: {
      id: string;
      familyId: string;
      staffUserId: string | null;
      customerAccountId: string | null;
    },
    auditAction?: string,
  ): Promise<void> {
    await this.options.prisma.$transaction(async (tx) => {
      await tx.refreshSession.updateMany({
        where: { familyId: session.familyId },
        data: { revokedAt: new Date() },
      });
      if (auditAction) {
        await tx.auditLog.create({
          data: {
            ...(session.staffUserId ? { actorStaffUserId: session.staffUserId } : {}),
            ...(session.customerAccountId ? { actorCustomerId: session.customerAccountId } : {}),
            action: auditAction,
            entityType: "RefreshSession",
            entityId: session.id,
          },
        });
      }
    });
  }

  private async revokeRefreshSession(refreshToken: string): Promise<void> {
    const tokenHash = hashOpaqueToken(this.options.env.REFRESH_TOKEN_SECRET, refreshToken);
    await this.options.prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
