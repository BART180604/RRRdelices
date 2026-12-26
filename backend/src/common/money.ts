export function parseXof(value: string): bigint {
  if (!/^\d+$/.test(value)) {
    throw new Error("XOF amount must be a non-negative decimal integer");
  }

  return BigInt(value);
}

export function addXof(left: bigint, right: bigint): bigint {
  assertNonNegative(left);
  assertNonNegative(right);
  return left + right;
}

export function multiplyXof(amount: bigint, quantity: bigint): bigint {
  assertNonNegative(amount);
  assertNonNegative(quantity);
  return amount * quantity;
}

export function formatXof(amount: bigint): string {
  assertNonNegative(amount);
  return amount.toString();
}

function assertNonNegative(value: bigint): void {
  if (value < 0n) {
    throw new Error("XOF amount cannot be negative");
  }
}
