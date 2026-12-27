export type PaymentStatus =
  | "VOID"
  | "PENDING"
  | "UNPAID"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED"
  | "PAID"
  | "PARTIALLY_PAID";

export interface PaymentLedgerRow {
  id: string;
  kind: string;
  amountXof: bigint;
  originPaymentId: string | null;
}

export interface PaymentSummary {
  confirmedXof: bigint;
  refundedXof: bigint;
  netCollectedXof: bigint;
  hasVoid: boolean;
  hasOpenAttempt: boolean;
}

/** Agrégation du ledger en BigInt : ATTEMPT/FAILED/VOID ne contribuent jamais au net. */
export function summarizePayments(rows: PaymentLedgerRow[]): PaymentSummary {
  let confirmedXof = 0n;
  let refundedXof = 0n;
  let hasVoid = false;
  const attempts = new Set<string>();
  const terminalOrigins = new Set<string>();

  for (const row of rows) {
    switch (row.kind) {
      case "ATTEMPT":
        attempts.add(row.id);
        break;
      case "CONFIRMED":
        confirmedXof += row.amountXof;
        break;
      case "REFUND":
        refundedXof += row.amountXof;
        break;
      case "VOID":
        hasVoid = true;
        break;
      case "FAILED":
        break;
      default:
        break;
    }
    if (
      (row.kind === "CONFIRMED" || row.kind === "FAILED" || row.kind === "VOID") &&
      row.originPaymentId
    ) {
      terminalOrigins.add(row.originPaymentId);
    }
  }

  const hasOpenAttempt = [...attempts].some((attemptId) => !terminalOrigins.has(attemptId));

  return {
    confirmedXof,
    refundedXof,
    netCollectedXof: confirmedXof - refundedXof,
    hasVoid,
    hasOpenAttempt,
  };
}

/** PaymentStatus dérivé à la lecture par ordre de priorité (DATA_MODEL.md §4). */
export function derivePaymentStatus(
  summary: PaymentSummary,
  orderTotalXof: bigint,
  orderStatus: string,
): PaymentStatus {
  const { confirmedXof, refundedXof, netCollectedXof, hasVoid, hasOpenAttempt } = summary;

  if (confirmedXof === 0n && hasVoid && orderStatus === "CANCELLED") {
    return "VOID";
  }
  if (confirmedXof === 0n && hasOpenAttempt) {
    return "PENDING";
  }
  if (confirmedXof === 0n && refundedXof === 0n) {
    return "UNPAID";
  }
  if (refundedXof > 0n && netCollectedXof === 0n) {
    return "REFUNDED";
  }
  if (refundedXof > 0n && netCollectedXof > 0n && netCollectedXof < orderTotalXof) {
    return "PARTIALLY_REFUNDED";
  }
  if (orderTotalXof > 0n && netCollectedXof === orderTotalXof) {
    return "PAID";
  }
  if (netCollectedXof > 0n && netCollectedXof < orderTotalXof && refundedXof === 0n) {
    return "PARTIALLY_PAID";
  }
  return "UNPAID";
}
