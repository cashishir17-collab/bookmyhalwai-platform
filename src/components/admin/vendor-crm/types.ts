export interface VendorRecord {
  id: string;
  registrationNumber?: string;
  businessName?: string;
  ownerName?: string;
  contactPerson?: string;
  primaryCategory?: string;
  categorySlug?: string;
  categories?: string[];
  serviceTypes?: string[];
  categorySpecificDetails?: Record<string, unknown>;
  city?: string;
  state?: string;
  serviceLocations?: string[];
  mobile?: string;
  whatsapp?: string;
  email?: string;
  description?: string;
  startingPrice?: number;
  gstNumber?: string;
  profileCompletion?: number;
  verificationStatus?: string;
  publicationStatus?: string;
  leadStage?: string;
  qualityScore?: number;
  createdAt?: unknown;
  assignedTo?: string;
  nextFollowUpDate?: string;
  internalNotes?: string;
  fssai?: string;
  gst?: string;
  yearsExperience?: string | number;
  documents?: {
    logo?: string | null;
    kitchenPhotos?: string[] | null;
    foodPhotos?: string[] | null;
    staffPhotos?: string[] | null;
    menuPdf?: string | null;
    fssai?: string | null;
    gst?: string | null;
    license?: string | null;
  };
  uploadedFiles?: {
    logo?: string | null;
    portfolioImages?: string[] | null;
    brochure?: string | null;
    fssai?: string | null;
    gst?: string | null;
  };
  social?: {
    instagram?: string;
    facebook?: string;
    website?: string;
    googleBusinessProfile?: string;
    googleReviewLink?: string;
  };
  bank?: {
    accountHolder?: string;
    bank?: string;
    accountNumber?: string;
    ifsc?: string;
    upi?: string;
  };
  services?: Record<string, unknown>;
  pricing?: Record<string, unknown>;
}

export interface VendorTimelineEntry {
  id: string;
  vendorId: string;
  type: string;
  note: string;
  createdAt?: unknown;
  createdBy?: string;
}
