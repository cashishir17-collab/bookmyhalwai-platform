import { getAllCategorySlugs } from "@/lib/vendorCategories";

export interface MarketplaceVendor {
  id: string;
  vendorId?: string;
  businessName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  state: string;
  city: string;
  serviceLocations: string[];
  description: string;
  yearsOfExperience: number;
  startingPrice: number;
  categories: string[];
  primaryCategory: string;
  categorySlug: string;
  serviceTypes: string[];
  categorySpecificDetails: Record<string, unknown>;
  portfolioImages: string[];
  uploadedFiles: Record<string, unknown>;
  socialLinks: Record<string, unknown>;
  gstNumber?: string;
  verificationStatus: string;
  publicationStatus: string;
  qualityScore?: number;
  rating?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizeCategorySlug(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return "caterers";
}

function deriveServiceTypes(data: Record<string, unknown>) {
  const direct = toStringArray(data.serviceTypes);
  if (direct.length > 0) {
    return direct;
  }

  const legacyServices = isObject(data.services) ? data.services : null;
  if (!legacyServices) {
    return [];
  }

  return Object.entries(legacyServices)
    .filter(([, value]) => Boolean(value))
    .map(([key]) => key);
}

function derivePortfolioImages(data: Record<string, unknown>) {
  const direct = toStringArray(data.portfolioImages);
  if (direct.length > 0) {
    return direct;
  }

  const uploadedFiles = isObject(data.uploadedFiles) ? data.uploadedFiles : {};
  const documents = isObject(data.documents) ? data.documents : uploadedFiles;

  return [
    ...toStringArray(documents.logo),
    ...toStringArray(documents.kitchenPhotos),
    ...toStringArray(documents.foodPhotos),
    ...toStringArray(documents.staffPhotos),
  ].filter(Boolean);
}

function deriveStartingPrice(data: Record<string, unknown>) {
  const direct = Number(data.startingPrice);
  if (!Number.isNaN(direct) && Number.isFinite(direct) && direct > 0) {
    return direct;
  }

  const pricing = isObject(data.pricing) ? data.pricing : null;
  if (pricing && typeof pricing.startingPrice === "number") {
    return pricing.startingPrice;
  }

  return 0;
}

export function mapVendorDocumentToMarketplaceVendor(id: string, rawData: unknown): MarketplaceVendor {
  const data = isObject(rawData) ? rawData : {};
  const primaryCategory = normalizeCategorySlug(data.primaryCategory ?? data.categorySlug);
  const allKnownCategories = new Set(getAllCategorySlugs());
  const categories = [
    ...new Set([
      primaryCategory,
      ...toStringArray(data.categories),
      ...toStringArray(data.categorySlug),
    ]),
  ].filter((slug) => allKnownCategories.has(slug));

  const publicationStatus =
    typeof data.publicationStatus === "string"
      ? data.publicationStatus
      : data.leadStage === "Published"
        ? "Published"
        : "Unpublished";

  return {
    id,
    vendorId: typeof data.vendorId === "string" ? data.vendorId : undefined,
    businessName: typeof data.businessName === "string" ? data.businessName : "Unnamed Vendor",
    contactPerson:
      typeof data.contactPerson === "string"
        ? data.contactPerson
        : typeof data.ownerName === "string"
          ? data.ownerName
          : "",
    mobile:
      typeof data.mobile === "string"
        ? data.mobile
        : typeof data.phone === "string"
          ? data.phone
          : "",
    email: typeof data.email === "string" ? data.email : "",
    state: typeof data.state === "string" ? data.state : "",
    city: typeof data.city === "string" ? data.city : "",
    serviceLocations:
      toStringArray(data.serviceLocations).length > 0
        ? toStringArray(data.serviceLocations)
        : toStringArray(data.areasServed),
    description: typeof data.description === "string" ? data.description : "",
    yearsOfExperience: Number(data.yearsOfExperience ?? data.yearsExperience ?? 0) || 0,
    startingPrice: deriveStartingPrice(data),
    categories: categories.length > 0 ? categories : [primaryCategory],
    primaryCategory,
    categorySlug: primaryCategory,
    serviceTypes: deriveServiceTypes(data),
    categorySpecificDetails: isObject(data.categorySpecificDetails) ? data.categorySpecificDetails : {},
    portfolioImages: derivePortfolioImages(data),
    uploadedFiles: isObject(data.uploadedFiles)
      ? data.uploadedFiles
      : isObject(data.documents)
        ? data.documents
        : {},
    socialLinks: isObject(data.socialLinks)
      ? data.socialLinks
      : isObject(data.social)
        ? data.social
        : {},
    gstNumber: typeof data.gstNumber === "string" ? data.gstNumber : typeof data.gst === "string" ? data.gst : undefined,
    verificationStatus: typeof data.verificationStatus === "string" ? data.verificationStatus : "Pending",
    publicationStatus,
    qualityScore: typeof data.qualityScore === "number" ? data.qualityScore : undefined,
    rating: typeof data.rating === "number" ? data.rating : undefined,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function isPublicVendor(vendor: MarketplaceVendor) {
  const verificationStatus = vendor.verificationStatus.toLowerCase();
  const publicationStatus = vendor.publicationStatus.toLowerCase();
  return (verificationStatus === "approved" || verificationStatus === "verified") && publicationStatus === "published";
}
