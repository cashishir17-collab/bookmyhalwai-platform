import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import {
  formatApplicationReference,
  validateResume,
} from "@/lib/careerApplication";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_REQUEST_SIZE_BYTES = 3 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_SUBMISSIONS = 5;

const submissionWindows = new Map<
  string,
  { count: number; resetAt: number }
>();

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

type RequiredField = (typeof requiredFields)[number];
type CareerPayload = Record<RequiredField, string> & {
  whatsapp: string;
  currentOrganization: string;
  currentDesignation: string;
  currentCtc: string;
  linkedInUrl: string;
  portfolioUrl: string;
};

function normalize(value: FormDataEntryValue | null, maxLength = 2000) {
  return typeof value === "string"
    ? value.trim().replace(/\r\n/g, "\n").slice(0, maxLength)
    : "";
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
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

function getSmtpConfiguration() {
  const host = process.env.SMTP_HOST?.trim() || "";
  const port = Number(process.env.SMTP_PORT?.trim() || "");
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASS?.trim() || "";
  const from = process.env.SMTP_FROM?.trim() || "";
  const recipient =
    process.env.ADMIN_CAREER_EMAIL?.trim() ||
    process.env.ADMIN_VENDOR_ALERT_EMAIL?.trim() ||
    "";

  if (
    !host ||
    !Number.isInteger(port) ||
    port <= 0 ||
    !user ||
    !pass ||
    !from ||
    !recipient
  ) {
    return null;
  }

  return { host, port, user, pass, from, recipient };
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
        { message: "The application is too large. Your résumé must be less than 2 MB." },
        { status: 413 },
      );
    }

    const formData = await request.formData();

    // Honeypot: return a neutral success response to automated submissions.
    if (normalize(formData.get("website"), 200)) {
      return NextResponse.json({
        success: true,
        message: "Your application has been received.",
        reference: "",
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
      willingToRelocate: normalize(formData.get("willingToRelocate"), 50),
      noticePeriod: normalize(formData.get("noticePeriod"), 80),
      experience: normalize(formData.get("experience"), 50),
      currentOrganization: normalize(formData.get("currentOrganization"), 120),
      currentDesignation: normalize(formData.get("currentDesignation"), 100),
      highestQualification: normalize(formData.get("highestQualification"), 120),
      currentCtc: normalize(formData.get("currentCtc"), 60),
      expectedCtc: normalize(formData.get("expectedCtc"), 60),
      skills: normalize(formData.get("skills"), 800),
      linkedInUrl: normalize(formData.get("linkedInUrl"), 240),
      portfolioUrl: normalize(formData.get("portfolioUrl"), 240),
      motivation: normalize(formData.get("motivation"), 2000),
    } satisfies CareerPayload;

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

    const smtp = getSmtpConfiguration();
    if (!smtp) {
      console.error("CAREER_APPLICATION_SMTP_NOT_CONFIGURED");
      return NextResponse.json(
        {
          message:
            "Applications are temporarily unavailable. Please try again shortly.",
        },
        { status: 503 },
      );
    }

    const receivedAt = new Date();
    const reference = formatApplicationReference(
      receivedAt,
      randomUUID().slice(0, 6),
    );
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const resumeBuffer = Buffer.from(await resume.arrayBuffer());

    const detailRows: Array<[string, string]> = [
      ["Application reference", reference],
      ["Received at", receivedAt.toISOString()],
      ["Full name", payload.fullName],
      ["Email", payload.email],
      ["Mobile", payload.phone],
      ["WhatsApp", payload.whatsapp || "Same / not provided"],
      ["City", payload.city],
      ["State / UT", payload.state],
      ["Role applied for", payload.roleAppliedFor],
      ["Department", payload.department],
      ["Employment type", payload.employmentType],
      ["Work preference", payload.workPreference],
      ["Willing to relocate", payload.willingToRelocate],
      ["Notice period / availability", payload.noticePeriod],
      ["Total experience", payload.experience],
      ["Current organisation", payload.currentOrganization || "Not provided"],
      ["Current designation", payload.currentDesignation || "Not provided"],
      ["Highest qualification", payload.highestQualification],
      ["Current CTC", payload.currentCtc || "Not provided"],
      ["Expected CTC", payload.expectedCtc],
      ["LinkedIn", payload.linkedInUrl || "Not provided"],
      ["Portfolio", payload.portfolioUrl || "Not provided"],
      ["Key skills", payload.skills],
      ["Why BookMyHalwai", payload.motivation],
    ];

    await transporter.sendMail({
      from: smtp.from,
      to: smtp.recipient,
      replyTo: payload.email,
      subject: `[${reference}] Career Application: ${payload.roleAppliedFor} — ${payload.fullName}`,
      text: detailRows.map(([label, value]) => `${label}: ${value}`).join("\n"),
      html: `
        <h2>New BookMyHalwai career application</h2>
        <table cellpadding="7" cellspacing="0" border="1" style="border-collapse:collapse;border-color:#d1d5db;font-family:Arial,sans-serif;font-size:14px">
          ${detailRows
            .map(
              ([label, value]) =>
                `<tr><td><strong>${escapeHtml(label)}</strong></td><td style="white-space:pre-wrap">${escapeHtml(value)}</td></tr>`,
            )
            .join("")}
        </table>
        <p style="font-family:Arial,sans-serif;font-size:13px;color:#475569">The candidate consented to recruitment processing through the BookMyHalwai Careers form. The résumé is attached.</p>
      `,
      attachments: [
        {
          filename: resume.name,
          content: resumeBuffer,
          contentType: resume.type || undefined,
        },
      ],
    });

    try {
      await transporter.sendMail({
        from: smtp.from,
        to: payload.email,
        subject: `We received your BookMyHalwai application — ${reference}`,
        text: [
          `Hello ${payload.fullName},`,
          "",
          `Thank you for applying for ${payload.roleAppliedFor} at BookMyHalwai.`,
          `Your application reference is ${reference}.`,
          "",
          "Our team will review your profile and contact you if your experience aligns with a current requirement.",
          "",
          "Regards,",
          "BookMyHalwai Careers",
        ].join("\n"),
      });
    } catch (acknowledgementError) {
      console.error("CAREER_ACKNOWLEDGEMENT_EMAIL_FAILED", {
        reference,
        message:
          acknowledgementError instanceof Error
            ? acknowledgementError.message
            : "Unknown error",
      });
    }

    console.log("CAREER_APPLICATION_RECEIVED", {
      reference,
      roleAppliedFor: payload.roleAppliedFor,
      department: payload.department,
      receivedAt: receivedAt.toISOString(),
    });

    return NextResponse.json({
      success: true,
      message:
        "Your application and résumé have been received. A confirmation has been sent to your email.",
      reference,
    });
  } catch (error) {
    console.error("CAREER_APPLICATION_FAILED", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return NextResponse.json(
      {
        message:
          "We could not submit your application right now. Please try again shortly.",
      },
      { status: 500 },
    );
  }
}
