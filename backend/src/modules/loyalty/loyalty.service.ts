import type { Prisma } from "@prisma/client";

type LoyaltyDbClient = Pick<
  Prisma.TransactionClient,
  "order" | "loyaltyAccount" | "loyaltyTransaction"
>;

/**
 * Règles commerciales de fidélité validées par le propriétaire (LOT 7) :
 * - 1 point par 1 000 XOF dépensés (arrondi inférieur)
 * - Crédit uniquement pour les clients authentifiés sur commande COMPLETED et payée
 * - Conversion : 10 points = 1 000 XOF de réduction (1 point = 100 XOF)
 */
export const LOYALTY_RULES = {
  xofPerPoint: 1000n,
  rewardXofPerPoint: 100n,
  minRedeemPoints: 10,
  creditTrigger: "COMPLETED_AND_PAID",
} as const;

export function getPublicLoyaltyRules() {
  return {
    xofPerPoint: Number(LOYALTY_RULES.xofPerPoint),
    rewardXofPerPoint: Number(LOYALTY_RULES.rewardXofPerPoint),
    minRedeemPoints: LOYALTY_RULES.minRedeemPoints,
    minRedeemDiscountXof:
      LOYALTY_RULES.minRedeemPoints * Number(LOYALTY_RULES.rewardXofPerPoint),
    creditTrigger: LOYALTY_RULES.creditTrigger,
  };
}

export function computeEarnedPoints(totalXof: bigint): number {
  if (totalXof <= 0n) return 0;
  return Number(totalXof / LOYALTY_RULES.xofPerPoint);
}

export function computeRedeemableValueXof(balancePoints: number): bigint {
  if (balancePoints <= 0) return 0n;
  return BigInt(balancePoints) * LOYALTY_RULES.rewardXofPerPoint;
}

/**
 * Crédite les points d'une commande de manière idempotente si et seulement si :
 * - la commande appartient à un compte client authentifié (jamais d'invité)
 * - status === 'COMPLETED'
 * - les paiements confirmés nets couvrent totalXof
 */
export async function creditOrderPointsIfEligible(
  prisma: LoyaltyDbClient,
  orderId: string,
): Promise<{ credited: boolean; points: number }> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerAccountId: true,
      status: true,
      totalXof: true,
      payments: {
        select: { kind: true, amountXof: true },
      },
    },
  });

  if (!order || !order.customerAccountId || order.status !== "COMPLETED") {
    return { credited: false, points: 0 };
  }

  const netCollectedXof = order.payments.reduce((acc, p) => {
    if (p.kind === "CONFIRMED") return acc + p.amountXof;
    if (p.kind === "REFUND") return acc - p.amountXof;
    return acc;
  }, 0n);

  if (netCollectedXof < order.totalXof) {
    return { credited: false, points: 0 };
  }

  const points = computeEarnedPoints(order.totalXof);
  if (points <= 0) {
    return { credited: false, points: 0 };
  }

  const account = await prisma.loyaltyAccount.upsert({
    where: { customerAccountId: order.customerAccountId },
    update: {},
    create: { customerAccountId: order.customerAccountId },
    select: { id: true },
  });

  const existing = await prisma.loyaltyTransaction.findUnique({
    where: {
      loyaltyAccountId_orderId_type: {
        loyaltyAccountId: account.id,
        orderId: order.id,
        type: "EARN",
      },
    },
    select: { id: true },
  });

  if (existing) {
    return { credited: false, points: 0 };
  }

  await prisma.loyaltyTransaction.create({
    data: {
      loyaltyAccountId: account.id,
      orderId: order.id,
      type: "EARN",
      pointsDelta: points,
      reason: "Commande terminée et payée",
    },
  });

  return { credited: true, points };
}

/**
 * Écriture compensatoire REVERSE si la commande avait généré un EARN.
 */
export async function reverseOrderPointsIfEarned(
  prisma: LoyaltyDbClient,
  orderId: string,
  reason = "Annulation ou remboursement de commande",
): Promise<{ reversed: boolean; points: number }> {
  const earnTx = await prisma.loyaltyTransaction.findFirst({
    where: { orderId, type: "EARN" },
    select: { loyaltyAccountId: true, pointsDelta: true },
  });

  if (!earnTx || earnTx.pointsDelta <= 0) {
    return { reversed: false, points: 0 };
  }

  const existingReverse = await prisma.loyaltyTransaction.findUnique({
    where: {
      loyaltyAccountId_orderId_type: {
        loyaltyAccountId: earnTx.loyaltyAccountId,
        orderId,
        type: "REVERSE",
      },
    },
    select: { id: true },
  });

  if (existingReverse) {
    return { reversed: false, points: 0 };
  }

  await prisma.loyaltyTransaction.create({
    data: {
      loyaltyAccountId: earnTx.loyaltyAccountId,
      orderId,
      type: "REVERSE",
      pointsDelta: -earnTx.pointsDelta,
      reason,
    },
  });

  return { reversed: true, points: earnTx.pointsDelta };
}
