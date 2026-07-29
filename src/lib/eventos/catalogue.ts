import type { PriceUnit, TaxMode } from "@/lib/eventos/quotation";

export type CatalogueStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface CatalogueItem {
  id: string;
  ownerId: string;
  vendorId: string;
  categoryId: string;
  title: string;
  description: string;
  priceUnit: PriceUnit;
  unitPricePaise: number;
  taxMode: TaxMode;
  taxRateBps: number;
  minimumQuantityMilli: number;
  inclusions: string[];
  exclusions: string[];
  status: CatalogueStatus;
  version: number;
  schemaVersion: 1;
}

export function catalogueReadinessErrors(item: Omit<CatalogueItem, "id" | "ownerId" | "vendorId">) {
  const errors: string[] = [];
  if (!item.categoryId.trim()) errors.push("Choose a category.");
  if (!item.title.trim()) errors.push("Add a service or package title.");
  if (!item.description.trim()) errors.push("Add a short description.");
  if (item.unitPricePaise <= 0) errors.push("Add a price greater than zero.");
  if (item.minimumQuantityMilli <= 0) errors.push("Add a minimum quantity.");
  if (!item.inclusions.some(Boolean)) errors.push("Add at least one inclusion.");
  if (!item.exclusions.some(Boolean)) errors.push("Add at least one exclusion.");
  if (item.taxMode !== "NOT_APPLICABLE" && item.taxRateBps <= 0) {
    errors.push("Declare the applicable tax rate.");
  }
  return errors;
}

export const PILOT_CATEGORY_OPTIONS = [
  { value: "halwai_caterer", label: "Halwai / Caterer" },
  { value: "photographers_videographers", label: "Photography / Videography" },
] as const;
