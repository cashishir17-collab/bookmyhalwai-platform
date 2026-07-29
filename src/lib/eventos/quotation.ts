export const PRICE_UNITS = [
  "PER_GUEST",
  "PER_EVENT",
  "PACKAGE",
  "PER_HOUR",
  "PER_DAY",
  "PER_ITEM",
  "PER_DELIVERABLE",
  "PER_PERSON",
  "CUSTOM",
] as const;

export type PriceUnit = (typeof PRICE_UNITS)[number];
export type TaxMode = "EXCLUSIVE" | "INCLUSIVE" | "NOT_APPLICABLE";
export type QuotationStatus = "DRAFT" | "SENT" | "VIEWED" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "REVOKED";

export interface QuotationLineInput {
  id: string;
  title: string;
  description: string;
  quantityMilli: number;
  unit: PriceUnit;
  unitPricePaise: number;
  discountPaise: number;
  taxMode: TaxMode;
  taxRateBps: number;
  optional: boolean;
}

export interface CalculatedQuotationLine extends QuotationLineInput {
  basePaise: number;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
}

export interface QuotationTotals {
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  taxPaise: number;
  grandTotalPaise: number;
}

export interface PaymentMilestone {
  label: string;
  percentageBps: number;
}

export interface QuotationCalculation {
  lines: CalculatedQuotationLine[];
  totals: QuotationTotals;
}

export interface QuotationValidationInput {
  lines: QuotationLineInput[];
  inclusions: string[];
  exclusions: string[];
  validUntil: string;
  paymentSchedule: PaymentMilestone[];
}

function assertSafeMoney(value: number, field: string) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative integer amount in paise.`);
  }
}

function roundRatio(numerator: number, denominator: number) {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new Error("The quotation calculation exceeded its supported numeric range.");
  }
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function parseRupeesToPaise(value: string) {
  const normalized = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return 0;
  const [rupees, decimals = ""] = normalized.split(".");
  const paise = Number(rupees) * 100 + Number((decimals + "00").slice(0, 2));
  return Number.isSafeInteger(paise) ? paise : 0;
}

export function paiseToRupeeInput(value: number) {
  assertSafeMoney(value, "Amount");
  return (value / 100).toFixed(2);
}

export function formatInr(value: number) {
  assertSafeMoney(value, "Amount");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 100 === 0 ? 0 : 2,
  }).format(value / 100);
}

export function quantityToMilli(value: string) {
  const normalized = value.trim();
  if (!/^\d+(\.\d{0,3})?$/.test(normalized)) return 0;
  const [whole, decimals = ""] = normalized.split(".");
  const quantity = Number(whole) * 1000 + Number((decimals + "000").slice(0, 3));
  return Number.isSafeInteger(quantity) ? quantity : 0;
}

export function milliToQuantity(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) return "0";
  return (value / 1000).toFixed(3).replace(/\.?0+$/, "");
}

export function calculateQuotationLine(line: QuotationLineInput): CalculatedQuotationLine {
  if (!line.title.trim()) throw new Error("Every quotation line requires a title.");
  if (!PRICE_UNITS.includes(line.unit)) throw new Error("Unsupported quotation price unit.");
  if (!Number.isSafeInteger(line.quantityMilli) || line.quantityMilli <= 0) {
    throw new Error(`${line.title}: quantity must be greater than zero.`);
  }
  assertSafeMoney(line.unitPricePaise, `${line.title} unit price`);
  assertSafeMoney(line.discountPaise, `${line.title} discount`);
  if (!Number.isSafeInteger(line.taxRateBps) || line.taxRateBps < 0 || line.taxRateBps > 5000) {
    throw new Error(`${line.title}: tax rate must be between 0% and 50%.`);
  }

  const multiplication = line.quantityMilli * line.unitPricePaise;
  if (!Number.isSafeInteger(multiplication)) {
    throw new Error(`${line.title}: amount is too large to calculate safely.`);
  }
  const basePaise = roundRatio(multiplication, 1000);
  if (line.discountPaise > basePaise) {
    throw new Error(`${line.title}: discount cannot exceed the line amount.`);
  }
  const discountedPaise = basePaise - line.discountPaise;
  let taxablePaise = discountedPaise;
  let taxPaise = 0;
  let totalPaise = discountedPaise;

  if (line.taxMode === "EXCLUSIVE") {
    const taxProduct = discountedPaise * line.taxRateBps;
    if (!Number.isSafeInteger(taxProduct)) throw new Error(`${line.title}: tax calculation is too large.`);
    taxPaise = roundRatio(taxProduct, 10_000);
    totalPaise = discountedPaise + taxPaise;
  } else if (line.taxMode === "INCLUSIVE" && line.taxRateBps > 0) {
    const taxProduct = discountedPaise * line.taxRateBps;
    if (!Number.isSafeInteger(taxProduct)) throw new Error(`${line.title}: tax calculation is too large.`);
    taxPaise = roundRatio(taxProduct, 10_000 + line.taxRateBps);
    taxablePaise = discountedPaise - taxPaise;
  } else if (line.taxMode === "NOT_APPLICABLE") {
    taxablePaise = 0;
  }

  return {
    ...line,
    basePaise,
    taxablePaise,
    taxPaise,
    totalPaise,
  };
}

export function calculateQuotation(lines: QuotationLineInput[]): QuotationCalculation {
  const calculatedLines = lines.map(calculateQuotationLine);
  const totals = calculatedLines.reduce<QuotationTotals>(
    (sum, line) => line.optional ? sum : ({
        subtotalPaise: sum.subtotalPaise + line.basePaise,
        discountPaise: sum.discountPaise + line.discountPaise,
        taxablePaise: sum.taxablePaise + line.taxablePaise,
        taxPaise: sum.taxPaise + line.taxPaise,
        grandTotalPaise: sum.grandTotalPaise + line.totalPaise,
      }),
    {
      subtotalPaise: 0,
      discountPaise: 0,
      taxablePaise: 0,
      taxPaise: 0,
      grandTotalPaise: 0,
    },
  );

  Object.entries(totals).forEach(([key, value]) => assertSafeMoney(value, key));
  return { lines: calculatedLines, totals };
}

export function validateQuotationForSend(input: QuotationValidationInput, now = new Date()) {
  const errors: string[] = [];
  if (!input.lines.length) errors.push("Add at least one quotation line.");
  try {
    calculateQuotation(input.lines);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Quotation calculation is invalid.");
  }
  if (!input.inclusions.some(Boolean)) errors.push("Add at least one clear inclusion.");
  if (!input.exclusions.some(Boolean)) errors.push("Add at least one clear exclusion.");

  const expiry = new Date(input.validUntil);
  if (!input.validUntil || Number.isNaN(expiry.getTime()) || expiry <= now) {
    errors.push("Set a future quotation validity date.");
  }

  const scheduleTotal = input.paymentSchedule.reduce((sum, milestone) => sum + milestone.percentageBps, 0);
  if (scheduleTotal !== 10_000) errors.push("Payment milestones must total 100%.");
  if (input.paymentSchedule.some((milestone) => !milestone.label.trim() || milestone.percentageBps <= 0)) {
    errors.push("Every payment milestone needs a label and positive percentage.");
  }
  return errors;
}

export function createQuotationReference(now = new Date()) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (value) => value.toString(36).padStart(2, "0")).join("").slice(0, 7).toUpperCase();
  return `BMH-Q-${now.getUTCFullYear()}-${suffix}`;
}

export function createShareToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => `${JSON.stringify(key)}:${stableStringify(child)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function hashQuotationVersion(value: unknown) {
  const payload = new TextEncoder().encode(stableStringify(value));
  const hash = await crypto.subtle.digest("SHA-256", payload);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
