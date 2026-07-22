"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { useAuth } from "@/hooks/useAuth";
import { db, storage } from "@/lib/firebase";
import ProgressStepper from "@/components/vendor/ProgressStepper";
import { getVendorCategoryBySlug, vendorCategories, type CategorySpecificField } from "@/lib/vendorCategories";

const steps = ["Business", "Service", "Commercial", "Uploads", "Bank & Consent"];

const trustPoints = [
  "Free onboarding during launch phase",
  "Verification before marketplace listing",
  "GST/FSSAI support available",
  "Direct support from BookMyHalwai team",
];

const VENDOR_COUNTER_COLLECTION = "systemCounters";
const VENDOR_COUNTER_DOCUMENT = "vendorRegistration";
const VENDOR_REGISTRATION_PREFIX = "BMH-V";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

type CategorySpecificDetails = Record<string, string | number | boolean | string[]>;

interface RegistrationForm {
  businessName: string;
  contactPerson: string;
  mobile: string;
  whatsapp: string;
  email: string;
  address: string;
  state: string;
  city: string;
  serviceLocations: string;
  yearsOfExperience: string;
  description: string;
  primaryCategory: string;
  additionalCategories: string[];
  serviceTypes: string[];
  categorySpecificDetails: CategorySpecificDetails;
  startingPrice: string;
  gstNumber: string;
  socialLinks: {
    instagram: string;
    facebook: string;
    website: string;
    googleBusinessProfile: string;
    googleReviewLink: string;
  };
  uploads: {
    profileImage: File | null;
    portfolioImages: File[];
    gstDocument: File | null;
    fssaiDocument: File | null;
    licenseDocument: File | null;
    brochure: File | null;
  };
  bankDetails: {
    accountHolder: string;
    bank: string;
    accountNumber: string;
    ifsc: string;
    upi: string;
  };
  termsAccepted: boolean;
}

const initialState: RegistrationForm = {
  businessName: "",
  contactPerson: "",
  mobile: "",
  whatsapp: "",
  email: "",
  address: "",
  state: "",
  city: "",
  serviceLocations: "",
  yearsOfExperience: "",
  description: "",
  primaryCategory: vendorCategories[0]?.slug || "caterers",
  additionalCategories: [],
  serviceTypes: [],
  categorySpecificDetails: {},
  startingPrice: "",
  gstNumber: "",
  socialLinks: {
    instagram: "",
    facebook: "",
    website: "",
    googleBusinessProfile: "",
    googleReviewLink: "",
  },
  uploads: {
    profileImage: null,
    portfolioImages: [],
    gstDocument: null,
    fssaiDocument: null,
    licenseDocument: null,
    brochure: null,
  },
  bankDetails: {
    accountHolder: "",
    bank: "",
    accountNumber: "",
    ifsc: "",
    upi: "",
  },
  termsAccepted: false,
};

function toNumber(value: string) {
  const numericValue = Number(value);
  return Number.isNaN(numericValue) ? 0 : numericValue;
}

function toServiceKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, operation: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${operation} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timeoutId!);
  }
}

async function getNextVendorRegistrationNumber() {
  if (!db) {
    throw new Error("Firestore is not configured yet.");
  }

  const currentYear = new Date().getFullYear();
  const counterRef = doc(db, VENDOR_COUNTER_COLLECTION, VENDOR_COUNTER_DOCUMENT);

  return runTransaction(db, async (transaction) => {
    const counterSnapshot = await transaction.get(counterRef);
    const counterData = counterSnapshot.data() as { currentYear?: unknown; lastSequence?: unknown } | undefined;

    const storedYear = typeof counterData?.currentYear === "number" ? counterData.currentYear : null;
    const storedSequence = typeof counterData?.lastSequence === "number" ? counterData.lastSequence : 0;
    const nextSequence = storedYear === currentYear ? storedSequence + 1 : 1;

    transaction.set(counterRef, {
      currentYear,
      lastSequence: nextSequence,
      updatedAt: serverTimestamp(),
    });

    return `${VENDOR_REGISTRATION_PREFIX}-${currentYear}-${String(nextSequence).padStart(6, "0")}`;
  });
}

type VendorRegistrationAlertPayload = {
  businessName: string;
  ownerName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  state: string;
  city: string;
  complianceStatus: string;
  source: string;
  campaign: string;
  createdAt: string;
};

export default function RegistrationWizard() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<RegistrationForm>(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  const activeCategory = useMemo(() => getVendorCategoryBySlug(form.primaryCategory), [form.primaryCategory]);

  const sendVendorRegistrationAlert = async (payload: VendorRegistrationAlertPayload) => {
    try {
      const response = await fetch("/api/vendor-registration-alert", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return;
      }
    } catch {
      // Ignore alert failures so registration is not blocked.
    }
  };

  const handleCopyRegistrationNumber = async () => {
    if (!registrationNumber) {
      return;
    }

    try {
      await navigator.clipboard.writeText(registrationNumber);
      setCopyMessage("Registration number copied.");
    } catch {
      setCopyMessage("Copy failed. Please copy the number manually.");
    }
  };

  const progressLabel = useMemo(() => `${step} of ${steps.length}`, [step]);

  const updateField = <T extends keyof RegistrationForm>(field: T, value: RegistrationForm[T]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateSocialField = <T extends keyof RegistrationForm["socialLinks"]>(field: T, value: RegistrationForm["socialLinks"][T]) => {
    setForm((current) => ({
      ...current,
      socialLinks: { ...current.socialLinks, [field]: value },
    }));
  };

  const updateBankField = <T extends keyof RegistrationForm["bankDetails"]>(field: T, value: RegistrationForm["bankDetails"][T]) => {
    setForm((current) => ({
      ...current,
      bankDetails: { ...current.bankDetails, [field]: value },
    }));
  };

  const updateCategoryDetails = (field: CategorySpecificField, value: string | number | boolean | string[]) => {
    setForm((current) => ({
      ...current,
      categorySpecificDetails: {
        ...current.categorySpecificDetails,
        [field.key]: value,
      },
    }));
  };

  const toggleMultiSelectDetail = (field: CategorySpecificField, selectedValue: string) => {
    const existing = Array.isArray(form.categorySpecificDetails[field.key])
      ? (form.categorySpecificDetails[field.key] as string[])
      : [];

    const updated = existing.includes(selectedValue)
      ? existing.filter((item) => item !== selectedValue)
      : [...existing, selectedValue];

    updateCategoryDetails(field, updated);
  };

  const toggleServiceType = (serviceType: string) => {
    setForm((current) => ({
      ...current,
      serviceTypes: current.serviceTypes.includes(serviceType)
        ? current.serviceTypes.filter((item) => item !== serviceType)
        : [...current.serviceTypes, serviceType],
    }));
  };

  const toggleAdditionalCategory = (slug: string) => {
    setForm((current) => ({
      ...current,
      additionalCategories: current.additionalCategories.includes(slug)
        ? current.additionalCategories.filter((item) => item !== slug)
        : [...current.additionalCategories, slug],
    }));
  };

  const handleSingleFileChange = (event: ChangeEvent<HTMLInputElement>, field: keyof RegistrationForm["uploads"]) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setErrors((current) => ({
        ...current,
        [field]: "File size must be less than 5MB.",
      }));
      return;
    }

    setForm((current) => ({
      ...current,
      uploads: { ...current.uploads, [field]: file },
    }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const handleMultipleFileChange = (event: ChangeEvent<HTMLInputElement>, field: "portfolioImages") => {
    const files = Array.from(event.target.files ?? []);
    const validFiles = files.filter((file) => file.size <= MAX_FILE_SIZE);

    if (validFiles.length !== files.length) {
      setErrors((current) => ({
        ...current,
        [field]: "Each image must be less than 5MB.",
      }));
      return;
    }

    setForm((current) => ({
      ...current,
      uploads: { ...current.uploads, [field]: validFiles },
    }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validateStep = () => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!form.businessName.trim()) newErrors.businessName = "Business name is required.";
      if (!form.contactPerson.trim()) newErrors.contactPerson = "Contact person is required.";
      if (!form.mobile.trim()) newErrors.mobile = "Mobile number is required.";
      if (!form.whatsapp.trim()) newErrors.whatsapp = "WhatsApp number is required.";
      if (!form.email.trim()) newErrors.email = "Email is required.";
      if (!form.state.trim()) newErrors.state = "State is required.";
      if (!form.city.trim()) newErrors.city = "City is required.";
      if (!form.address.trim()) newErrors.address = "Address is required.";
      if (!form.serviceLocations.trim()) newErrors.serviceLocations = "Service locations are required.";
      if (!form.primaryCategory.trim()) newErrors.primaryCategory = "Primary category is required.";
    }

    if (step === 2) {
      if (form.serviceTypes.length === 0) {
        newErrors.serviceTypes = "Select at least one service option.";
      }
      if (!form.yearsOfExperience.trim()) newErrors.yearsOfExperience = "Years of experience is required.";
      if (!form.description.trim()) newErrors.description = "Business description is required.";

      activeCategory.categorySpecificFields.forEach((field) => {
        if (!field.required) {
          return;
        }

        const value = form.categorySpecificDetails[field.key];
        if (field.type === "multiselect" && (!Array.isArray(value) || value.length === 0)) {
          newErrors[`detail.${field.key}`] = `${field.label} is required.`;
          return;
        }

        if (field.type === "boolean" && typeof value !== "boolean") {
          newErrors[`detail.${field.key}`] = `${field.label} is required.`;
          return;
        }

        if ((field.type === "text" || field.type === "select" || field.type === "number") && (value === undefined || value === "")) {
          newErrors[`detail.${field.key}`] = `${field.label} is required.`;
        }
      });
    }

    if (step === 3) {
      if (!form.startingPrice.trim()) {
        newErrors.startingPrice = "Starting price is required.";
      }
    }

    if (step === 4) {
      if (!form.uploads.profileImage) newErrors.profileImage = "Profile/logo image is required.";
      if (form.uploads.portfolioImages.length === 0) newErrors.portfolioImages = "Upload at least one portfolio image.";
    }

    if (step === 5) {
      if (!form.bankDetails.accountHolder.trim()) newErrors.accountHolder = "Account holder is required.";
      if (!form.bankDetails.bank.trim()) newErrors.bank = "Bank name is required.";
      if (!form.bankDetails.accountNumber.trim()) newErrors.accountNumber = "Account number is required.";
      if (!form.bankDetails.ifsc.trim()) newErrors.ifsc = "IFSC code is required.";
      if (!form.termsAccepted) newErrors.termsAccepted = "You must accept terms and consent.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const nextStep = () => {
    if (!validateStep()) {
      return;
    }
    setStep((current) => Math.min(current + 1, steps.length));
  };

  const prevStep = () => {
    setStep((current) => Math.max(current - 1, 1));
  };

  const uploadFile = async (file: File | null, path: string, operation: string) => {
    if (!file || !storage) {
      return null;
    }

    const storageRef = ref(storage, path);
    await withTimeout(uploadBytes(storageRef, file), 25000, `Upload ${operation}`);
    return withTimeout(getDownloadURL(storageRef), 25000, `Get URL ${operation}`);
  };

  const uploadMultipleFiles = async (files: File[], pathPrefix: string, operation: string) => {
    const uploads = await Promise.all(
      files.map((file, index) => uploadFile(file, `${pathPrefix}-${index + 1}-${file.name}`, `${operation} ${index + 1}`)),
    );

    return uploads.filter((url): url is string => Boolean(url));
  };

  const buildLegacyServicesMap = () => {
    return form.serviceTypes.reduce<Record<string, boolean>>((accumulator, serviceType) => {
      accumulator[toServiceKey(serviceType)] = true;
      return accumulator;
    }, {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting || !validateStep()) {
      return;
    }

    if (loading) {
      setSubmitMessage("Finishing sign in. Please wait a moment and submit again.");
      return;
    }

    if (!db) {
      setSubmitMessage("Firestore is not configured yet. Please contact support.");
      return;
    }

    if (!user?.uid) {
      setSubmitMessage("Please sign in to continue before submitting registration.");
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage("");

    try {
      const generatedRegistrationNumber = await getNextVendorRegistrationNumber();

      const profileImageUrl = await uploadFile(
        form.uploads.profileImage,
        `vendors/${generatedRegistrationNumber}/portfolio/profile-${form.uploads.profileImage?.name ?? "profile"}`,
        "Profile image",
      );

      const portfolioImages = await uploadMultipleFiles(
        form.uploads.portfolioImages,
        `vendors/${generatedRegistrationNumber}/portfolio/gallery`,
        "Portfolio image",
      );

      const gstDocumentUrl = await uploadFile(
        form.uploads.gstDocument,
        `vendors/${generatedRegistrationNumber}/documents/gst-${form.uploads.gstDocument?.name ?? "gst"}`,
        "GST document",
      );

      const fssaiDocumentUrl = await uploadFile(
        form.uploads.fssaiDocument,
        `vendors/${generatedRegistrationNumber}/documents/fssai-${form.uploads.fssaiDocument?.name ?? "fssai"}`,
        "FSSAI document",
      );

      const licenseDocumentUrl = await uploadFile(
        form.uploads.licenseDocument,
        `vendors/${generatedRegistrationNumber}/documents/license-${form.uploads.licenseDocument?.name ?? "license"}`,
        "License document",
      );

      const brochureUrl = await uploadFile(
        form.uploads.brochure,
        `vendors/${generatedRegistrationNumber}/brochures/brochure-${form.uploads.brochure?.name ?? "brochure"}`,
        "Brochure",
      );

      const serviceLocations = form.serviceLocations
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const categorySpecificDetails = Object.entries(form.categorySpecificDetails).reduce<CategorySpecificDetails>((accumulator, [key, value]) => {
        if (value === "" || value === undefined || value === null) {
          return accumulator;
        }
        if (Array.isArray(value) && value.length === 0) {
          return accumulator;
        }

        accumulator[key] = value;
        return accumulator;
      }, {});

      const categories = [form.primaryCategory, ...form.additionalCategories.filter((slug) => slug !== form.primaryCategory)];

      const vendorDoc = {
        vendorId: generatedRegistrationNumber,
        registrationNumber: generatedRegistrationNumber,
        userId: user.uid,
        businessName: form.businessName.trim(),
        contactPerson: form.contactPerson.trim(),
        ownerName: form.contactPerson.trim(),
        phone: form.mobile.trim(),
        mobile: form.mobile.trim(),
        whatsapp: form.whatsapp.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        serviceLocations,
        areasServed: serviceLocations.join(", "),
        yearsOfExperience: Number(form.yearsOfExperience),
        yearsExperience: form.yearsOfExperience.trim(),
        description: form.description.trim(),
        startingPrice: Number(form.startingPrice),
        primaryCategory: form.primaryCategory,
        categorySlug: form.primaryCategory,
        categories,
        serviceTypes: form.serviceTypes,
        categorySpecificDetails,
        services: buildLegacyServicesMap(),
        pricing: {
          startingPrice: Number(form.startingPrice),
        },
        portfolioImages,
        uploadedFiles: {
          profileImage: profileImageUrl,
          logo: profileImageUrl,
          portfolioImages,
          gst: gstDocumentUrl,
          fssai: fssaiDocumentUrl,
          license: licenseDocumentUrl,
          brochure: brochureUrl,
        },
        documents: {
          logo: profileImageUrl,
          kitchenPhotos: portfolioImages,
          foodPhotos: portfolioImages,
          staffPhotos: [],
          menuPdf: brochureUrl,
          fssai: fssaiDocumentUrl,
          gst: gstDocumentUrl,
          license: licenseDocumentUrl,
        },
        socialLinks: {
          instagram: form.socialLinks.instagram.trim(),
          facebook: form.socialLinks.facebook.trim(),
          website: form.socialLinks.website.trim(),
          googleBusinessProfile: form.socialLinks.googleBusinessProfile.trim(),
          googleReviewLink: form.socialLinks.googleReviewLink.trim(),
        },
        social: {
          instagram: form.socialLinks.instagram.trim(),
          facebook: form.socialLinks.facebook.trim(),
          website: form.socialLinks.website.trim(),
          googleBusinessProfile: form.socialLinks.googleBusinessProfile.trim(),
          googleReviewLink: form.socialLinks.googleReviewLink.trim(),
        },
        gstNumber: form.gstNumber.trim(),
        fssai: typeof categorySpecificDetails.fssaiNumber === "string" ? categorySpecificDetails.fssaiNumber : undefined,
        bankDetails: {
          accountHolder: form.bankDetails.accountHolder.trim(),
          bank: form.bankDetails.bank.trim(),
          accountNumber: form.bankDetails.accountNumber.trim(),
          ifsc: form.bankDetails.ifsc.trim(),
          upi: form.bankDetails.upi.trim(),
        },
        bank: {
          accountHolder: form.bankDetails.accountHolder.trim(),
          bank: form.bankDetails.bank.trim(),
          accountNumber: form.bankDetails.accountNumber.trim(),
          ifsc: form.bankDetails.ifsc.trim(),
          upi: form.bankDetails.upi.trim(),
        },
        verificationStatus: "Pending",
        publicationStatus: "Unpublished",
        leadStage: "Registered",
        profileCompletion: 65,
        assignedSalesExecutiveId: "",
        assignedTo: "",
        source: "Vendor Registration Wizard",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await withTimeout(
        setDoc(doc(db, "vendors", generatedRegistrationNumber), vendorDoc),
        25000,
        "Firestore setDoc",
      );

      await sendVendorRegistrationAlert({
        businessName: vendorDoc.businessName,
        ownerName: vendorDoc.ownerName,
        mobile: vendorDoc.mobile,
        whatsapp: vendorDoc.whatsapp,
        email: vendorDoc.email,
        state: vendorDoc.state,
        city: vendorDoc.city,
        complianceStatus: vendorDoc.verificationStatus,
        source: vendorDoc.source,
        campaign: "Vendor Registration Wizard",
        createdAt: new Date().toISOString(),
      });

      setSubmitMessage("Registration submitted successfully. Our team will verify your profile shortly.");
      setRegistrationNumber(generatedRegistrationNumber);
      setCopyMessage("");
    } catch (error) {
      setSubmitMessage(
        error instanceof Error
          ? `Unable to submit registration. ${error.message}`
          : "Unable to submit registration. Please try again later.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderCategorySpecificField = (field: CategorySpecificField) => {
    const fieldError = errors[`detail.${field.key}`];
    const value = form.categorySpecificDetails[field.key];

    if (field.type === "multiselect") {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div key={field.key} className="md:col-span-2">
          <p className="text-sm font-medium text-slate-700">{field.label}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(field.options || []).map((option) => (
              <label key={option} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={selected.includes(option)}
                  onChange={() => toggleMultiSelectDetail(field, option)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {fieldError ? <p className="mt-1 text-sm text-red-600">{fieldError}</p> : null}
        </div>
      );
    }

    if (field.type === "select") {
      return (
        <label key={field.key} className="block text-sm font-medium text-slate-700">
          {field.label}
          <select
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateCategoryDetails(field, event.target.value)}
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
          >
            <option value="">Select</option>
            {(field.options || []).map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          {fieldError ? <p className="mt-1 text-sm text-red-600">{fieldError}</p> : null}
        </label>
      );
    }

    if (field.type === "boolean") {
      return (
        <label key={field.key} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          <span>{field.label}</span>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => updateCategoryDetails(field, event.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
        </label>
      );
    }

    return (
      <label key={field.key} className="block text-sm font-medium text-slate-700">
        {field.label}
        <input
          type={field.type === "number" ? "number" : "text"}
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={(event) => updateCategoryDetails(field, field.type === "number" ? toNumber(event.target.value) : event.target.value)}
          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder={field.placeholder || ""}
        />
        {fieldError ? <p className="mt-1 text-sm text-red-600">{fieldError}</p> : null}
      </label>
    );
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              What type of service do you provide?
              <select value={form.primaryCategory} onChange={(event) => updateField("primaryCategory", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
                {vendorCategories.map((category) => (
                  <option key={category.slug} value={category.slug}>{category.displayName}</option>
                ))}
              </select>
              {errors.primaryCategory ? <p className="mt-1 text-sm text-red-600">{errors.primaryCategory}</p> : null}
            </label>

            <div className="md:col-span-2">
              <p className="text-sm font-medium text-slate-700">Additional categories (optional)</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {vendorCategories.filter((item) => item.slug !== form.primaryCategory).map((category) => (
                  <label key={category.slug} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.additionalCategories.includes(category.slug)}
                      onChange={() => toggleAdditionalCategory(category.slug)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>{category.displayName}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="block text-sm font-medium text-slate-700">
              Business Name
              <input value={form.businessName} onChange={(event) => updateField("businessName", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="The Royal Events Co." />
              {errors.businessName ? <p className="mt-1 text-sm text-red-600">{errors.businessName}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Contact Person
              <input value={form.contactPerson} onChange={(event) => updateField("contactPerson", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Amit Sharma" />
              {errors.contactPerson ? <p className="mt-1 text-sm text-red-600">{errors.contactPerson}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Mobile
              <input value={form.mobile} onChange={(event) => updateField("mobile", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="+91 9876543210" />
              {errors.mobile ? <p className="mt-1 text-sm text-red-600">{errors.mobile}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              WhatsApp
              <input value={form.whatsapp} onChange={(event) => updateField("whatsapp", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="+91 9876543210" />
              {errors.whatsapp ? <p className="mt-1 text-sm text-red-600">{errors.whatsapp}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="vendor@example.com" />
              {errors.email ? <p className="mt-1 text-sm text-red-600">{errors.email}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              State
              <input value={form.state} onChange={(event) => updateField("state", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Uttar Pradesh" />
              {errors.state ? <p className="mt-1 text-sm text-red-600">{errors.state}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              City
              <input value={form.city} onChange={(event) => updateField("city", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Noida" />
              {errors.city ? <p className="mt-1 text-sm text-red-600">{errors.city}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              Address
              <input value={form.address} onChange={(event) => updateField("address", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Sector 18, Noida" />
              {errors.address ? <p className="mt-1 text-sm text-red-600">{errors.address}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              Service locations (comma separated)
              <input value={form.serviceLocations} onChange={(event) => updateField("serviceLocations", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Noida, Gurgaon, Delhi" />
              {errors.serviceLocations ? <p className="mt-1 text-sm text-red-600">{errors.serviceLocations}</p> : null}
            </label>
          </div>
        );
      case 2:
        return (
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-700">Service options for {activeCategory.displayName}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {activeCategory.serviceOptions.map((service) => (
                  <label key={service} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                    <span>{service}</span>
                    <input type="checkbox" checked={form.serviceTypes.includes(service)} onChange={() => toggleServiceType(service)} className="h-4 w-4 rounded border-slate-300" />
                  </label>
                ))}
              </div>
              {errors.serviceTypes ? <p className="mt-2 text-sm text-red-600">{errors.serviceTypes}</p> : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Years of experience
                <input value={form.yearsOfExperience} onChange={(event) => updateField("yearsOfExperience", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="8" />
                {errors.yearsOfExperience ? <p className="mt-1 text-sm text-red-600">{errors.yearsOfExperience}</p> : null}
              </label>
              <div className="hidden md:block" />
              <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                Business description
                <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} className="mt-2 min-h-24 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Describe your services, strengths, and event experience." />
                {errors.description ? <p className="mt-1 text-sm text-red-600">{errors.description}</p> : null}
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {activeCategory.categorySpecificFields.map((field) => renderCategorySpecificField(field))}
            </div>
          </div>
        );
      case 3:
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Starting price
              <input type="number" value={form.startingPrice} onChange={(event) => updateField("startingPrice", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="25000" />
              {errors.startingPrice ? <p className="mt-1 text-sm text-red-600">{errors.startingPrice}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              GST number (optional)
              <input value={form.gstNumber} onChange={(event) => updateField("gstNumber", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="27ABCDE1234F1Z5" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Instagram
              <input value={form.socialLinks.instagram} onChange={(event) => updateSocialField("instagram", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="https://instagram.com/yourbrand" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Facebook
              <input value={form.socialLinks.facebook} onChange={(event) => updateSocialField("facebook", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="https://facebook.com/yourbrand" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Website
              <input value={form.socialLinks.website} onChange={(event) => updateSocialField("website", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="https://yourbrand.com" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Google Business Profile
              <input value={form.socialLinks.googleBusinessProfile} onChange={(event) => updateSocialField("googleBusinessProfile", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="https://maps.google.com/..." />
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              Google review link
              <input value={form.socialLinks.googleReviewLink} onChange={(event) => updateSocialField("googleReviewLink", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="https://g.page/r/your-review" />
            </label>
          </div>
        );
      case 4:
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Logo/Profile image
              <input type="file" accept="image/*" onChange={(event) => handleSingleFileChange(event, "profileImage")} className="mt-2 block w-full text-sm text-slate-500" />
              {errors.profileImage ? <p className="mt-1 text-sm text-red-600">{errors.profileImage}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Portfolio images
              <input type="file" accept="image/*" multiple onChange={(event) => handleMultipleFileChange(event, "portfolioImages")} className="mt-2 block w-full text-sm text-slate-500" />
              {errors.portfolioImages ? <p className="mt-1 text-sm text-red-600">{errors.portfolioImages}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              GST document (optional)
              <input type="file" accept="application/pdf,image/*" onChange={(event) => handleSingleFileChange(event, "gstDocument")} className="mt-2 block w-full text-sm text-slate-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              FSSAI document (optional)
              <input type="file" accept="application/pdf,image/*" onChange={(event) => handleSingleFileChange(event, "fssaiDocument")} className="mt-2 block w-full text-sm text-slate-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              License document (optional)
              <input type="file" accept="application/pdf,image/*" onChange={(event) => handleSingleFileChange(event, "licenseDocument")} className="mt-2 block w-full text-sm text-slate-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Brochure/menu (optional)
              <input type="file" accept="application/pdf,image/*" onChange={(event) => handleSingleFileChange(event, "brochure")} className="mt-2 block w-full text-sm text-slate-500" />
            </label>
          </div>
        );
      case 5:
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Account holder
              <input value={form.bankDetails.accountHolder} onChange={(event) => updateBankField("accountHolder", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Amit Sharma" />
              {errors.accountHolder ? <p className="mt-1 text-sm text-red-600">{errors.accountHolder}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Bank
              <input value={form.bankDetails.bank} onChange={(event) => updateBankField("bank", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="HDFC Bank" />
              {errors.bank ? <p className="mt-1 text-sm text-red-600">{errors.bank}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Account number
              <input value={form.bankDetails.accountNumber} onChange={(event) => updateBankField("accountNumber", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="1234567890" />
              {errors.accountNumber ? <p className="mt-1 text-sm text-red-600">{errors.accountNumber}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700">
              IFSC
              <input value={form.bankDetails.ifsc} onChange={(event) => updateBankField("ifsc", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="HDFC0001234" />
              {errors.ifsc ? <p className="mt-1 text-sm text-red-600">{errors.ifsc}</p> : null}
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              UPI (optional)
              <input value={form.bankDetails.upi} onChange={(event) => updateBankField("upi", event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="amit@upi" />
            </label>

            <label className="md:col-span-2 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
              <input type="checkbox" checked={form.termsAccepted} onChange={(event) => updateField("termsAccepted", event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300" />
              <span>I confirm that all submitted details and uploaded documents are accurate and I consent to verification.</span>
            </label>
            {errors.termsAccepted ? <p className="md:col-span-2 text-sm text-red-600">{errors.termsAccepted}</p> : null}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="section-shell mx-auto max-w-5xl rounded-[2rem] p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#0F172A]">Vendor Onboarding</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Become a BookMyHalwai Partner</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
              Register your wedding and event service business. Approved and published profiles appear in the public marketplace.
            </p>
          </div>
          <div className="rounded-2xl border border-[#C4B5FD] bg-[#F5F3FF] px-4 py-3 text-sm font-medium text-[#0F172A]">Step {progressLabel}</div>
        </div>

        <div className="mt-6 grid gap-4 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> LIVE Onboarding
            </p>
            <p className="mt-3 text-sm leading-7 text-emerald-900">
              Category-specific onboarding fields are shown based on your selected primary service category.
            </p>
          </div>
          <ul className="space-y-2 text-sm text-emerald-900">
            {trustPoints.map((item) => (
              <li key={item} className="rounded-2xl border border-emerald-200 bg-white px-4 py-2.5">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8">
          <ProgressStepper steps={steps} currentStep={step} />
        </div>

        {registrationNumber ? (
          <div className="mt-8 rounded-3xl border border-emerald-300 bg-emerald-50 px-6 py-8 text-center sm:px-10">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">Registration Successful</p>
            <h2 className="mt-3 text-3xl font-semibold text-emerald-950">Your BookMyHalwai Vendor Registration Number is:</h2>
            <p className="mt-5 rounded-2xl border border-emerald-300 bg-white px-4 py-4 text-2xl font-bold tracking-wide text-emerald-800">{registrationNumber}</p>
            <p className="mt-4 text-sm text-emerald-900">Please save this number for future communication and verification.</p>

            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleCopyRegistrationNumber}
                className="w-full rounded-full bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 sm:w-auto"
              >
                Copy Registration Number
              </button>
              <button
                type="button"
                onClick={() => router.push("/vendor/dashboard")}
                className="w-full rounded-full border border-emerald-400 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:w-auto"
              >
                Go to Dashboard
              </button>
            </div>

            {copyMessage ? <p className="mt-3 text-sm font-medium text-emerald-700">{copyMessage}</p> : null}
            {submitMessage ? <p className="mt-2 text-sm text-emerald-700">{submitMessage}</p> : null}
          </div>
        ) : (
          <form className="vendor-form mt-8 space-y-6" onSubmit={handleSubmit}>
            {renderStep()}

            {submitMessage ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{submitMessage}</div> : null}

            <div className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-between">
              <button type="button" onClick={prevStep} disabled={step === 1} className="w-full rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">Back</button>

              {step < steps.length ? (
                <button type="button" onClick={nextStep} className="w-full rounded-full bg-[#0F172A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1E293B] sm:w-auto">Continue</button>
              ) : (
                <button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-[#0F172A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto">{isSubmitting ? "Submitting..." : "Submit Registration"}</button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
