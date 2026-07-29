import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQuotation,
  calculateQuotationLine,
  parseRupeesToPaise,
  quantityToMilli,
  validateQuotationForSend,
  type QuotationLineInput,
} from "../src/lib/eventos/quotation.ts";

const line: QuotationLineInput = {
  id: "line-1",
  title: "Wedding catering",
  description: "Dinner service",
  quantityMilli: 500_000,
  unit: "PER_GUEST",
  unitPricePaise: 800_00,
  discountPaise: 10_000_00,
  taxMode: "EXCLUSIVE",
  taxRateBps: 500,
  optional: false,
};

test("parses rupees and decimal quantities without floating point persistence", () => {
  assert.equal(parseRupeesToPaise("1,250.50"), 125_050);
  assert.equal(quantityToMilli("1.5"), 1_500);
  assert.equal(parseRupeesToPaise("12.345"), 0);
});

test("calculates exclusive tax in integer paise", () => {
  const result = calculateQuotationLine(line);
  assert.equal(result.basePaise, 400_000_00);
  assert.equal(result.taxPaise, 19_500_00);
  assert.equal(result.totalPaise, 409_500_00);
});

test("extracts inclusive tax without adding it twice", () => {
  const result = calculateQuotationLine({
    ...line,
    quantityMilli: 1_000,
    unitPricePaise: 118_00,
    discountPaise: 0,
    taxMode: "INCLUSIVE",
    taxRateBps: 1800,
  });
  assert.equal(result.taxPaise, 18_00);
  assert.equal(result.taxablePaise, 100_00);
  assert.equal(result.totalPaise, 118_00);
});

test("excludes optional add-ons from payable total", () => {
  const result = calculateQuotation([
    { ...line, quantityMilli: 1_000, unitPricePaise: 1_000_00, discountPaise: 0, taxRateBps: 0 },
    { ...line, id: "optional", optional: true, quantityMilli: 1_000, unitPricePaise: 2_000_00, discountPaise: 0, taxRateBps: 0 },
  ]);
  assert.equal(result.totals.grandTotalPaise, 1_000_00);
});

test("send validation enforces scope, future validity and 100 percent payment schedule", () => {
  const errors = validateQuotationForSend(
    {
      lines: [line],
      inclusions: [],
      exclusions: [],
      validUntil: "2026-01-01",
      paymentSchedule: [{ label: "Advance", percentageBps: 3000 }],
    },
    new Date("2026-07-29T00:00:00Z"),
  );
  assert.equal(errors.length, 4);
});
