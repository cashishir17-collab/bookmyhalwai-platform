export type CategoryFieldType = "text" | "number" | "select" | "multiselect" | "boolean";

export interface CategorySpecificField {
  key: string;
  label: string;
  type: CategoryFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  helperText?: string;
}

export interface VendorCategoryConfig {
  slug: string;
  displayName: string;
  shortDescription: string;
  icon: string;
  serviceOptions: string[];
  searchLabel: string;
  isActive: boolean;
  sortOrder: number;
  categorySpecificFields: CategorySpecificField[];
}

const legacyCatererFields: CategorySpecificField[] = [
  { key: "minGuests", label: "Minimum guests", type: "number", required: true, placeholder: "50" },
  { key: "maxGuests", label: "Maximum guests", type: "number", required: true, placeholder: "500" },
  { key: "cuisineStyles", label: "Cuisine styles", type: "multiselect", options: ["North Indian", "South Indian", "Jain", "Live Counters", "Desserts", "Corporate Menus"] },
];

export const vendorCategories = [
  {
    slug: "caterers",
    displayName: "Caterers",
    shortDescription: "Full-service catering teams for weddings and celebrations.",
    icon: "utensils-crossed",
    serviceOptions: ["Veg", "Non-Veg", "Jain", "Live Counter", "Outdoor Catering", "Wedding", "Corporate", "House Party"],
    searchLabel: "Caterers",
    isActive: true,
    sortOrder: 1,
    categorySpecificFields: legacyCatererFields,
  },
  {
    slug: "wedding-planners",
    displayName: "Wedding Planners",
    shortDescription: "End-to-end planning and coordination for weddings.",
    icon: "clipboard-list",
    serviceOptions: ["Full Planning", "Partial Planning", "Day-Of Coordination", "Destination Wedding", "Budget Planning"],
    searchLabel: "Wedding Planners",
    isActive: true,
    sortOrder: 2,
    categorySpecificFields: [
      { key: "weddingTypesHandled", label: "Wedding types handled", type: "multiselect", options: ["Traditional", "Destination", "Intimate", "Luxury", "Interfaith"], required: true },
      { key: "planningServices", label: "Planning services", type: "multiselect", options: ["Venue Selection", "Budgeting", "Vendor Coordination", "Guest Management", "Theme Planning"], required: true },
      { key: "coordinationServices", label: "Coordination services", type: "multiselect", options: ["On-site Coordination", "Timeline Management", "Ceremony Coordination", "Logistics"], required: true },
      { key: "destinationWeddingExperience", label: "Destination-wedding experience", type: "boolean" },
      { key: "eventsCompleted", label: "Events completed", type: "number", placeholder: "75" },
      { key: "startingPlanningFee", label: "Starting planning fee", type: "number", required: true, placeholder: "75000" },
    ],
  },
  {
    slug: "florists",
    displayName: "Florists",
    shortDescription: "Floral artists for wedding and event decor.",
    icon: "flower-2",
    serviceOptions: ["Mandap Decor", "Stage Decor", "Aisle Decor", "Bouquets", "Car Decor"],
    searchLabel: "Florists",
    isActive: true,
    sortOrder: 3,
    categorySpecificFields: [
      { key: "floralDecorationTypes", label: "Floral decoration types", type: "multiselect", options: ["Mandap", "Stage", "Entrance", "Table Decor", "Ceiling Decor"], required: true },
      { key: "flowerType", label: "Fresh/artificial flowers", type: "select", options: ["Fresh", "Artificial", "Both"], required: true },
      { key: "mandapDecoration", label: "Mandap decoration available", type: "boolean" },
      { key: "stageDecoration", label: "Stage decoration available", type: "boolean" },
      { key: "bridalBouquets", label: "Bridal bouquets available", type: "boolean" },
      { key: "startingPackage", label: "Starting package", type: "number", required: true, placeholder: "25000" },
    ],
  },
  {
    slug: "cakes-desserts",
    displayName: "Cakes & Desserts",
    shortDescription: "Custom cakes and dessert counters for events.",
    icon: "cake-slice",
    serviceOptions: ["Theme Cakes", "Dessert Tables", "Traditional Sweets", "Cupcakes", "Live Dessert Counter"],
    searchLabel: "Cakes & Desserts",
    isActive: true,
    sortOrder: 4,
    categorySpecificFields: [
      { key: "productTypes", label: "Product types", type: "multiselect", options: ["Theme Cakes", "Cupcakes", "Dessert Jars", "Indian Sweets", "Wedding Cake"], required: true },
      { key: "egglessAvailability", label: "Eggless availability", type: "boolean" },
      { key: "customThemeCakes", label: "Custom/theme cakes", type: "boolean" },
      { key: "deliveryAvailability", label: "Delivery availability", type: "boolean" },
      { key: "fssaiNumber", label: "FSSAI number (optional)", type: "text", placeholder: "FSSAI-XXXXXX" },
      { key: "startingPricePerKg", label: "Starting price per kilogram", type: "number", required: true, placeholder: "1200" },
    ],
  },
  {
    slug: "bands-djs-live-artists",
    displayName: "Bands, DJs & Live Artists",
    shortDescription: "Live performers and DJ teams for celebrations.",
    icon: "music-4",
    serviceOptions: ["Wedding DJ", "Live Band", "Singer", "Percussion", "Sound Setup"],
    searchLabel: "Bands, DJs & Live Artists",
    isActive: true,
    sortOrder: 5,
    categorySpecificFields: [
      { key: "performerType", label: "Performer type", type: "multiselect", options: ["DJ", "Band", "Singer", "Instrumentalist", "Emcee"], required: true },
      { key: "musicGenres", label: "Music genres", type: "multiselect", options: ["Bollywood", "Punjabi", "Sufi", "EDM", "Retro", "Folk"], required: true },
      { key: "teamSize", label: "Team size", type: "number", required: true, placeholder: "5" },
      { key: "equipmentProvided", label: "Equipment provided", type: "boolean" },
      { key: "performanceDuration", label: "Performance duration", type: "text", placeholder: "4 hours" },
      { key: "startingEventFee", label: "Starting event fee", type: "number", required: true, placeholder: "30000" },
    ],
  },
  {
    slug: "invitations",
    displayName: "Invitations",
    shortDescription: "Design and production of wedding/event invitations.",
    icon: "mail",
    serviceOptions: ["Printed Invitations", "Digital E-Invites", "Video Invites", "RSVP Cards", "Custom Artwork"],
    searchLabel: "Invitations",
    isActive: true,
    sortOrder: 6,
    categorySpecificFields: [
      { key: "invitationFormats", label: "Invitation formats", type: "multiselect", options: ["Printed", "Digital", "Video"], required: true },
      { key: "customDesignAvailability", label: "Custom design availability", type: "boolean" },
      { key: "minimumOrderQuantity", label: "Minimum order quantity", type: "number", placeholder: "100" },
      { key: "deliveryTime", label: "Delivery time", type: "text", placeholder: "7-10 days" },
      { key: "startingPrice", label: "Starting price", type: "number", required: true, placeholder: "35" },
    ],
  },
  {
    slug: "event-rentals",
    displayName: "Event Rentals",
    shortDescription: "Rental inventory for complete event infrastructure.",
    icon: "tent-tree",
    serviceOptions: ["Furniture", "Tents", "Lighting", "Sound Systems", "Tableware", "Generators"],
    searchLabel: "Event Rentals",
    isActive: true,
    sortOrder: 7,
    categorySpecificFields: [
      { key: "rentalItems", label: "Rental items", type: "multiselect", options: ["Furniture", "Tents", "Lighting", "Sound Systems", "Tableware", "Generators", "Cooling", "Heating"], required: true },
      { key: "rentalPricingBasis", label: "Rental pricing basis", type: "select", options: ["Per Day", "Per Event", "Per Item", "Package"], required: true },
    ],
  },
  {
    slug: "transport-services",
    displayName: "Transport Services",
    shortDescription: "Guest and wedding transport fleets with chauffeur options.",
    icon: "car-front",
    serviceOptions: ["Wedding Cars", "Guest Buses", "Luxury Cars", "Outstation Trips", "Airport Transfers"],
    searchLabel: "Transport Services",
    isActive: true,
    sortOrder: 8,
    categorySpecificFields: [
      { key: "vehicleTypes", label: "Vehicle types", type: "multiselect", options: ["Sedan", "SUV", "Luxury Car", "Tempo Traveller", "Bus"], required: true },
      { key: "numberOfVehicles", label: "Number of vehicles", type: "number", required: true, placeholder: "12" },
      { key: "chauffeurAvailability", label: "Chauffeur availability", type: "boolean" },
      { key: "weddingCarDecoration", label: "Wedding-car decoration", type: "boolean" },
      { key: "outstationService", label: "Outstation service", type: "boolean" },
      { key: "pricingBasis", label: "Pricing basis", type: "select", options: ["Per Hour", "Per Km", "Per Day", "Per Event"], required: true },
    ],
  },
  {
    slug: "attire-jewellery",
    displayName: "Attire & Jewellery",
    shortDescription: "Bridal/groom attire and jewellery services.",
    icon: "gem",
    serviceOptions: ["Bridal Wear", "Groom Wear", "Jewellery Rental", "Custom Stitching", "Styling"],
    searchLabel: "Attire & Jewellery",
    isActive: true,
    sortOrder: 9,
    categorySpecificFields: [
      { key: "attireTypes", label: "Bridal/groom attire", type: "multiselect", options: ["Bridal", "Groom", "Family Outfits", "Occasion Wear"], required: true },
      { key: "rentalPurchaseOptions", label: "Rental/purchase options", type: "select", options: ["Rental", "Purchase", "Both"], required: true },
      { key: "jewelleryTypes", label: "Jewellery types", type: "multiselect", options: ["Bridal Sets", "Polki", "Kundan", "Temple", "Imitation"], required: true },
      { key: "customisation", label: "Customisation available", type: "boolean" },
      { key: "trialAvailability", label: "Trial availability", type: "boolean" },
      { key: "startingPrice", label: "Starting price", type: "number", required: true, placeholder: "15000" },
    ],
  },
  {
    slug: "guest-accommodation",
    displayName: "Guest Accommodation",
    shortDescription: "Hotels and stays for wedding/event guest blocks.",
    icon: "hotel",
    serviceOptions: ["Hotels", "Resorts", "Homestays", "Guesthouse", "Group Booking"],
    searchLabel: "Guest Accommodation",
    isActive: true,
    sortOrder: 10,
    categorySpecificFields: [
      { key: "propertyType", label: "Property type", type: "select", options: ["Hotel", "Resort", "Villa", "Guest House", "Homestay"], required: true },
      { key: "numberOfRooms", label: "Number of rooms", type: "number", required: true, placeholder: "45" },
      { key: "maximumGuestCapacity", label: "Maximum guest capacity", type: "number", required: true, placeholder: "120" },
      { key: "amenities", label: "Amenities", type: "multiselect", options: ["Wi-Fi", "Breakfast", "Parking", "Banquet Hall", "Shuttle", "24x7 Check-in"] },
      { key: "checkInCheckOut", label: "Check-in/check-out information", type: "text", placeholder: "Check-in 1 PM, Check-out 11 AM" },
      { key: "groupBookingAvailability", label: "Group-booking availability", type: "boolean" },
      { key: "startingRoomRate", label: "Starting room rate", type: "number", required: true, placeholder: "3500" },
    ],
  },
  {
    slug: "beverage-services",
    displayName: "Beverage Services",
    shortDescription: "Beverage counters, mocktails, coffee and bartending.",
    icon: "martini",
    serviceOptions: ["Tea/Coffee", "Mocktails", "Fresh Juices", "Bartending", "Beverage Counters"],
    searchLabel: "Beverage Services",
    isActive: true,
    sortOrder: 11,
    categorySpecificFields: [
      { key: "beverageTypes", label: "Beverage types", type: "multiselect", options: ["Tea/Coffee", "Mocktails", "Juices", "Bartending", "Beverage Counter"], required: true },
      { key: "alcoholService", label: "Alcohol service (where legally permitted)", type: "boolean" },
      { key: "licenseDetails", label: "Licence details, if applicable", type: "text", placeholder: "Excise licence no. / details" },
      { key: "pricingBasis", label: "Pricing basis", type: "select", options: ["Per Counter", "Per Guest", "Per Event", "Package"], required: true },
    ],
  },
].sort((left, right) => left.sortOrder - right.sortOrder) as VendorCategoryConfig[];

export const vendorCategoryMap = new Map(vendorCategories.map((item) => [item.slug, item]));

export function getVendorCategoryBySlug(slug?: string | null) {
  if (!slug) {
    return vendorCategories[0];
  }
  return vendorCategoryMap.get(slug) || vendorCategories[0];
}

export function getVendorCategoryName(slug?: string | null) {
  return getVendorCategoryBySlug(slug).displayName;
}

export function getAllCategorySlugs() {
  return vendorCategories.map((item) => item.slug);
}
