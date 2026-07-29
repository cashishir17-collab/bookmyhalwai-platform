import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  formatApplicationReference,
  validateResume,
} from "@/lib/careerApplication";

export const runtime = "nodejs";

const MAX_REQUEST_SIZE_BYTES = 3 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_SUBMISSIONS = 5;

const submissionWindows = new Map<
  string,
  { count: number; resetAt: number }
>();

const requiredFields = [
  "fullName",
  "email",
  "phone",
  "city",
  "state",
  "roleAppliedFor",
  "department",
  "employmentType",
  "workPreference",
  "willingToRelocate",
  "noticePeriod",
  "experience",
  "highestQualification",
  "expectedCtc",
  "skills",
  "motivation",
] as const;

const allowedSelections = {
  department: new Set([
    "Technology & Engineering",
    "Product & Design",
    "Sales & Partner Growth",
    "Marketing & Content",
    "Marketplace Operations",
    "Customer Success",
    "Finance, Legal & Compliance",
    "People & Administration",
    "General Application",
  ]),
  employmentType: new Set([
    "Full-time",
    "Part-time",
    "Internship",
    "Contract / Freelance",
  ]),
  workPreference: new Set([
    "On-site",
    "Hybrid",
    "Remote",
    "Open to any",
  ]),
  willingToRelocate: new Set([
    "Yes",
    "No",
    "Depends on the role",
  ]),
  experience: new Set([
    "Fresher",
    "Less than 1 year",
    "1–3 years",
    "3–5 years",
    "5–8 years",
    "8–12 years",
    "12+ years",
  ]),
};

function normalize(value: FormDataEntryValue | null, maxLength = 2000) {
  return typeof value === "string"
    ? value.trim().replace(/\r\n/g, "\n").slice(0, maxLength)
    : "";
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string) {
  return /^\+?[0-9\s()-]{7,20}$/.test(phone);
}

function isValidOptionalUrl(value: string) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isRateLimited(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientKey =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const now = Date.now();
  const currentWindow = submissionWindows.get(clientKey);

  if (!currentWindow || currentWindow.resetAt <= now) {
    submissionWindows.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  if (currentWindow.count >= RATE_LIMIT_MAX_SUBMISSIONS) {
    return true;
  }

  currentWindow.count += 1;

  if (submissionWindows.size > 5_000) {
    for (const [key, window] of submissionWindows) {
      if (window.resetAt <= now) submissionWindows.delete(key);
    }
  }

  return false;
}

export async function POST(request: Request) {
  try {
    if (isRateLimited(request)) {
      return NextResponse.json(
        {
          message:
            "Too many applications were submitted from this connection. Please try again later.",
        },
        { status: 429, headers: { "Retry-After": "900" } },
      );
    }

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > MAX_REQUEST_SIZE_BYTES) {
      return NextResponse.json(
        {
          message:
            "The application is too large. Your résumé must be less than 2 MB.",
        },
        { status: 413 },
      );
    }

    const formData = await request.formData();

    // Honeypot: return a neutral response without preparing an application.
    if (normalize(formData.get("website"), 200)) {
      return NextResponse.json({
        success: true,
        message: "Your application has been received.",
        reference: "",
        applicationId: "",
      });
    }

    const payload = {
      fullName: normalize(formData.get("fullName"), 100),
      email: normalize(formData.get("email"), 160),
      phone: normalize(formData.get("phone"), 20),
      whatsapp: normalize(formData.get("whatsapp"), 20),
      city: normalize(formData.get("city"), 80),
      state: normalize(formData.get("state"), 80),
      roleAppliedFor: normalize(formData.get("roleAppliedFor"), 100),
      department: normalize(formData.get("department"), 100),
      employmentType: normalize(formData.get("employmentType"), 50),
      workPreference: normalize(formData.get("workPreference"), 50),
      willingToRelocate: normalize(
        formData.get("willingToRelocate"),
        50,
      ),
      noticePeriod: normalize(formData.get("noticePeriod"), 80),
      experience: normalize(formData.get("experience"), 50),
      highestQualification: normalize(
        formData.get("highestQualification"),
        120,
      ),
      expectedCtc: normalize(formData.get("expectedCtc"), 60),
      skills: normalize(formData.get("skills"), 800),
      linkedInUrl: normalize(formData.get("linkedInUrl"), 240),
      portfolioUrl: normalize(formData.get("portfolioUrl"), 240),
      motivation: normalize(formData.get("motivation"), 2000),
    };

    const missingFields = requiredFields.filter((field) => !payload[field]);
    if (missingFields.length > 0) {
      return NextResponse.json(
        { message: "Please complete all required fields before submitting." },
        { status: 400 },
      );
    }

    if (
      payload.fullName.length < 2 ||
      payload.city.length < 2 ||
      payload.state.length < 2 ||
      payload.skills.length < 10 ||
      payload.motivation.length < 40
    ) {
      return NextResponse.json(
        {
          message:
            "Please provide complete candidate details, skills, and motivation.",
        },
        { status: 400 },
      );
    }

    if (!isValidEmail(payload.email)) {
      return NextResponse.json(
        { message: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    if (
      !isValidPhone(payload.phone) ||
      (payload.whatsapp && !isValidPhone(payload.whatsapp))
    ) {
      return NextResponse.json(
        { message: "Please provide a valid mobile and WhatsApp number." },
        { status: 400 },
      );
    }

    if (
      !isValidOptionalUrl(payload.linkedInUrl) ||
      !isValidOptionalUrl(payload.portfolioUrl)
    ) {
      return NextResponse.json(
        { message: "Please provide a valid LinkedIn or portfolio URL." },
        { status: 400 },
      );
    }

    if (
      !allowedSelections.department.has(payload.department) ||
      !allowedSelections.employmentType.has(payload.employmentType) ||
      !allowedSelections.workPreference.has(payload.workPreference) ||
      !allowedSelections.willingToRelocate.has(payload.willingToRelocate) ||
      !allowedSelections.experience.has(payload.experience)
    ) {
      return NextResponse.json(
        { message: "One or more selected application options are invalid." },
        { status: 400 },
      );
    }

    if (normalize(formData.get("consent"), 10) !== "on") {
      return NextResponse.json(
        { message: "Please provide recruitment-data consent to continue." },
        { status: 400 },
      );
    }

    const resume = formData.get("resume");
    if (!(resume instanceof File)) {
      return NextResponse.json(
        { message: "Please attach your résumé." },
        { status: 400 },
      );
    }

    const resumeError = validateResume(resume);
    if (resumeError) {
      return NextResponse.json({ message: resumeError }, { status: 400 });
    }

    const receivedAt = new Date();
    const applicationId = randomUUID();
    const reference = formatApplicationReference(
      receivedAt,
      applicationId.slice(0, 6),
    );

    return NextResponse.json({
      success: true,
      message: "Your application is ready to upload.",
      reference,
      applicationId,
    });
  } catch (error) {
    console.error("CAREER_APPLICATION_VALIDATION_FAILED", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return NextResponse.json(
      {
        message:
          "We could not prepare your application right now. Please try again shortly.",
      },
      { status: 500 },
    );
  }
}
