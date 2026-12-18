import crypto from 'crypto';

export function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function generateCode(prefix: string): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ORDER_STATUS_FLOW = [
  'Request Received',
  'Design Under Review',
  'Quotation Sent',
  'Awaiting Customer Approval',
  'Payment Pending',
  'Order Confirmed',
  'Printing in Progress',
  'Quality Check',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
] as const;

export const MATERIAL_MULTIPLIERS: Record<string, number> = {
  PLA: 1.0,
  PETG: 1.18,
  ABS: 1.24,
  TPU: 1.38,
  Resin: 1.55,
};

export const SIZE_MULTIPLIERS: Record<string, number> = {
  Small: 0.85,
  Medium: 1.0,
  Large: 1.35,
  'Custom Dimensions': 1.5,
};

export function calculateConfiguredPrice(
  basePriceInr: number,
  material: string,
  size: string,
  quantity: number
): number {
  const matMult = MATERIAL_MULTIPLIERS[material] ?? 1.1;
  const sizeMult = SIZE_MULTIPLIERS[size] ?? 1.0;
  const unit = Math.round((basePriceInr * matMult * sizeMult) / 10) * 10;
  return unit * Math.max(1, quantity);
}
