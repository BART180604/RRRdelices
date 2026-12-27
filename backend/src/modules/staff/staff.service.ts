import { Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "../../common/errors.js";
import { hashPassword } from "../../common/password.js";

export interface StaffUserSummary {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roles: string[];
}

export class StaffService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(): Promise<StaffUserSummary[]> {
    const users = await this.prisma.staffUser.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        staffRoles: {
          include: { role: true },
        },
      },
    });

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      roles: user.staffRoles.map((entry) => entry.role.code).sort(),
    }));
  }

  async create(
    input: {
      email: string;
      fullName: string;
      password: string;
    },
    actorStaffUserId: string,
  ): Promise<StaffUserSummary> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);
    let user;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.staffUser.create({
          data: {
            email,
            fullName: input.fullName,
            passwordHash,
          },
          include: {
            staffRoles: {
              include: { role: true },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            actorStaffUserId,
            action: "STAFF_CREATED",
            entityType: "StaffUser",
            entityId: created.id,
          },
        });
        return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("STAFF_IDENTIFIER_CONFLICT", "Staff identifier already exists", 409);
      }
      throw error;
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      roles: user.staffRoles.map((entry) => entry.role.code),
    };
  }

  async update(
    staffUserId: string,
    input: { email?: string | undefined; fullName?: string | undefined },
    actorStaffUserId: string,
  ): Promise<StaffUserSummary> {
    let user;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.staffUser.update({
          where: { id: staffUserId },
          data: {
            ...(input.email ? { email: input.email.trim().toLowerCase() } : {}),
            ...(input.fullName ? { fullName: input.fullName } : {}),
          },
          include: {
            staffRoles: {
              include: { role: true },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            actorStaffUserId,
            action: "STAFF_UPDATED",
            entityType: "StaffUser",
            entityId: staffUserId,
            afterSnapshot: input,
          },
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("STAFF_IDENTIFIER_CONFLICT", "Staff identifier already exists", 409);
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new AppError("STAFF_NOT_FOUND", "Staff user not found", 404);
      }
      throw error;
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      roles: user.staffRoles.map((entry) => entry.role.code),
    };
  }

  async setRoles(
    staffUserId: string,
    roleCodes: string[],
    actorStaffUserId: string,
  ): Promise<StaffUserSummary> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe("SELECT id FROM role WHERE code = 'OWNER' FOR UPDATE");

      const user = await tx.staffUser.findUnique({
        where: { id: staffUserId },
        include: {
          staffRoles: {
            include: { role: true },
          },
        },
      });
      if (!user) {
        throw new AppError("STAFF_NOT_FOUND", "Staff user not found", 404);
      }

      const currentOwner = user.staffRoles.some((entry) => entry.role.code === "OWNER");
      const nextOwner = roleCodes.includes("OWNER");
      if (currentOwner && !nextOwner && user.isActive) {
        await this.assertAnotherActiveOwner(tx, staffUserId);
      }

      const roles = await tx.role.findMany({
        where: { code: { in: roleCodes }, isActive: true },
      });
      if (roles.length !== roleCodes.length) {
        throw new AppError("STAFF_NOT_FOUND", "A role was not found", 404);
      }

      await tx.staffUserRole.deleteMany({ where: { staffUserId } });
      await tx.staffUserRole.createMany({
        data: roles.map((role) => ({
          staffUserId,
          roleId: role.id,
        })),
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "STAFF_ROLES_UPDATED",
          entityType: "StaffUser",
          entityId: staffUserId,
          afterSnapshot: { roleCodes },
        },
      });

      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isActive: user.isActive,
        roles: roleCodes.sort(),
      };
    });
  }

  async disable(staffUserId: string, actorStaffUserId: string): Promise<StaffUserSummary> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe("SELECT id FROM role WHERE code = 'OWNER' FOR UPDATE");

      const user = await tx.staffUser.findUnique({
        where: { id: staffUserId },
        include: {
          staffRoles: {
            include: { role: true },
          },
        },
      });
      if (!user) {
        throw new AppError("STAFF_NOT_FOUND", "Staff user not found", 404);
      }
      if (!user.isActive) {
        return {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          isActive: false,
          roles: user.staffRoles.map((entry) => entry.role.code),
        };
      }

      const isOwner = user.staffRoles.some((entry) => entry.role.code === "OWNER");
      if (isOwner) {
        await this.assertAnotherActiveOwner(tx, staffUserId);
      }

      const updated = await tx.staffUser.update({
        where: { id: staffUserId },
        data: { isActive: false },
        include: {
          staffRoles: {
            include: { role: true },
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "STAFF_DISABLED",
          entityType: "StaffUser",
          entityId: staffUserId,
        },
      });

      return {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        isActive: updated.isActive,
        roles: updated.staffRoles.map((entry) => entry.role.code),
      };
    });
  }

  private async assertAnotherActiveOwner(
    tx: Prisma.TransactionClient,
    excludedStaffUserId: string,
  ): Promise<void> {
    const ownerRole = await tx.role.findUniqueOrThrow({
      where: { code: "OWNER" },
    });
    const count = await tx.staffUserRole.count({
      where: {
        roleId: ownerRole.id,
        staffUserId: { not: excludedStaffUserId },
        staffUser: { isActive: true },
      },
    });
    if (count === 0) {
      throw new AppError("STAFF_LAST_OWNER", "At least one active owner is required", 409);
    }
  }
}
