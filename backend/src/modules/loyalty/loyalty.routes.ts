import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { AuthenticatedRequest } from "../../common/authorization.js";
import { AppError } from "../../common/errors.js";
import {
  computeRedeemableValueXof,
  getPublicLoyaltyRules,
} from "./loyalty.service.js";

const customerIdParamSchema = z.object({
  customerAccountId: z.string().uuid(),
});

interface LoyaltyRoutesOptions {
  prisma: PrismaClient;
}

export const loyaltyRoutes: FastifyPluginAsync<LoyaltyRoutesOptions> = async (
  app,
  opts,
) => {
  const { prisma } = opts;

  async function readLoyaltySummary(customerAccountId: string) {
    const account = await prisma.loyaltyAccount.upsert({
      where: { customerAccountId },
      update: {},
      create: { customerAccountId },
      select: { id: true, customerAccountId: true, createdAt: true },
    });

    const [aggregate, transactions] = await Promise.all([
      prisma.loyaltyTransaction.aggregate({
        where: { loyaltyAccountId: account.id },
        _sum: { pointsDelta: true },
        _count: { id: true },
      }),
      prisma.loyaltyTransaction.findMany({
        where: { loyaltyAccountId: account.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          orderId: true,
          type: true,
          pointsDelta: true,
          reason: true,
          createdAt: true,
        },
      }),
    ]);

    const balancePoints = aggregate._sum.pointsDelta ?? 0;

    return {
      accountId: account.id,
      customerAccountId: account.customerAccountId,
      balancePoints,
      redeemableValueXof: computeRedeemableValueXof(balancePoints).toString(),
      transactionCount: aggregate._count.id,
      rulesConfigured: true,
      rules: getPublicLoyaltyRules(),
      transactions: transactions.map((tx) => ({
        id: tx.id,
        orderId: tx.orderId,
        type: tx.type,
        pointsDelta: tx.pointsDelta,
        reason: tx.reason,
        createdAt: tx.createdAt.toISOString(),
      })),
    };
  }

  // GET /me/loyalty — authenticated customer's append-only loyalty ledger
  app.get("/me/loyalty", async (request) => {
    const auth = (request as AuthenticatedRequest).auth;
    if (!auth || auth.kind !== "customer") {
      throw new AppError(
        "AUTH_REQUIRED",
        "Authentification client requise pour consulter la fidélité.",
        401,
      );
    }

    return readLoyaltySummary(auth.subject);
  });

  // GET /admin/customers/:customerAccountId/loyalty — staff read-only view
  app.get("/admin/customers/:customerAccountId/loyalty", async (request) => {
    const auth = (request as AuthenticatedRequest).auth;
    if (!auth || auth.kind !== "staff") {
      throw new AppError("AUTH_REQUIRED", "Authentification staff requise.", 401);
    }

    const parsedParams = customerIdParamSchema.safeParse(request.params);
    if (!parsedParams.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Identifiant client invalide.",
        400,
      );
    }

    const customer = await prisma.customerAccount.findUnique({
      where: { id: parsedParams.data.customerAccountId },
      select: { id: true },
    });
    if (!customer) {
      throw new AppError("NOT_FOUND", "Compte client introuvable.", 404);
    }

    return readLoyaltySummary(customer.id);
  });
};

export default loyaltyRoutes;
