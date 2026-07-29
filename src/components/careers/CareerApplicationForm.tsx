"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import {
  CheckCircle2,
  FileText,
  LoaderCircle,
  SendHorizontal,
  UploadCloud,
} from "lucide-react";
import {
  MAX_RESUME_SIZE_BYTES,
  sanitizeResumeFileName,
  validateResume,
} from "@/lib/careerApplication";
import { db, storage } from "@/lib/firebase";

type SubmissionState =
  | { kind: "idle"; message: "" }
  | { kind: "error"; message: string }
  | { kind: "success"; message: string; reference: string };

const fieldClassName =
  "mt-2 w-full rounded-2xl border border-[#D8C9AE] bg-white px-4 py-3 text-sm text-[#11233D] outline-none transition placeholder:text-slate-400 focus:border-[#0F6456] focus:ring-2 focus:ring-[#0F6456]/15";

const selectClassName = `${fieldClassName} appearance-none`;

export default function CareerApplicationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submission, setSubmission] = useState<SubmissionState>({
    kind: "idle",
    message: "",
  });

  const handleResumeChange = (file: File | null) => {
    setSubmission({ kind: "idle", message: "" });

    if (!file) {
      setResume(null);
      return;
    }

    const validationError = validateResume(file);
    if (validationError) {
      setResume(null);
      setSubmission({ kind: "error", message: validationError });
      if (formRef.current) {
        formRef.current.resume.value = "";
      }
      return;
    }

    setResume(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    const selectedResume = formData.get("resume");

    if (!(selectedResume instanceof File)) {
      setSubmission({
        kind: "error",
        message: "Please attach your résumé before submitting.",
      });
      return;
    }

    const validationError = validateResume(selectedResume);
    if (validationError) {
      setSubmission({ kind: "error", message: validationError });
      return;
    }

    if (!db || !storage) {
      setSubmission({
        kind: "error",
        message:
          "Applications are temporarily unavailable. Please try again shortly.",
      });
      return;
    }

    setSubmission({ kind: "idle", message: "" });
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/careers/apply", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as {
        message?: string;
        reference?: string;
        applicationId?: string;
      };

      if (!response.ok) {
        setSubmission({
          kind: "error",
          message:
            payload.message ||
            "We could not submit your application. Please try again.",
        });
        return;
      }

      if (!payload.applicationId || !payload.reference) {
        setSubmission({
          kind: "error",
          message:
            "We could not prepare your application. Please try again.",
        });
        return;
      }

      const resumeName = sanitizeResumeFileName(selectedResume.name);
      const resumePath = `career-resumes/${payload.applicationId}/${resumeName}`;
      await uploadBytes(ref(storage, resumePath), selectedResume, {
        contentType: selectedResume.type,
        customMetadata: {
          applicationReference: payload.reference,
        },
      });

      const readField = (name: string) => {
        const value = formData.get(name);
        return typeof value === "string" ? value.trim() : "";
      };

      await setDoc(doc(db, "careerApplications", payload.applicationId), {
        schemaVersion: 1,
        applicationReference: payload.reference,
        fullName: readField("fullName"),
        email: readField("email"),
        phone: readField("phone"),
        whatsapp: readField("whatsapp"),
        city: readField("city"),
        state: readField("state"),
        roleAppliedFor: readField("roleAppliedFor"),
        department: readField("department"),
        employmentType: readField("employmentType"),
        workPreference: readField("workPreference"),
        willingToRelocate: readField("willingToRelocate"),
        noticePeriod: readField("noticePeriod"),
        experience: readField("experience"),
        currentOrganization: readField("currentOrganization"),
        currentDesignation: readField("currentDesignation"),
        highestQualification: readField("highestQualification"),
        currentCtc: readField("currentCtc"),
        expectedCtc: readField("expectedCtc"),
        skills: readField("skills"),
        linkedInUrl: readField("linkedInUrl"),
        portfolioUrl: readField("portfolioUrl"),
        motivation: readField("motivation"),
        resumeName,
        resumeOriginalName: selectedResume.name.slice(0, 180),
        resumePath,
        resumeSize: selectedResume.size,
        resumeContentType:
          selectedResume.type || "application/octet-stream",
        status: "New",
        consent: true,
        source: "Careers Page",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      formElement.reset();
      setResume(null);
      setSubmission({
        kind: "success",
        message:
          "Your application and résumé have been received. Our team will review your profile and contact you if it aligns with a current requirement.",
        reference: payload.reference || "",
      });
    } catch {
      setSubmission({
        kind: "error",
        message:
          "A network issue interrupted the submission. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="apply"
      className="section-shell scroll-mt-28 rounded-[2rem] p-6 sm:p-8 lg:p-10"
    >
      <div className="max-w-3xl">
        <p className="type-label text-[#0F6456]">Candidate application</p>
        <h2 className="mt-3 type-h2 text-[#0B1830]">
          Tell us where you can make an impact
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#4B5F76] sm:text-base">
          Complete the form below. Fields marked with an asterisk are required.
          If your exact role is not listed, choose General Application.
        </p>
      </div>

      {submission.kind === "success" ? (
        <div
          className="mt-8 rounded-[2rem] border border-emerald-200 bg-emerald-50 p-6"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-4">
            <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-700" />
            <div>
              <h3 className="text-xl font-semibold text-emerald-950">
                Application submitted
              </h3>
              <p className="mt-2 text-sm leading-7 text-emerald-900">
                {submission.message}
              </p>
              {submission.reference ? (
                <p className="mt-3 rounded-xl bg-white px-4 py-3 font-mono text-sm font-semibold text-emerald-900">
                  Reference: {submission.reference}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  setSubmission({ kind: "idle", message: "" })
                }
                className="btn btn-outline btn-sm type-button mt-5"
              >
                Submit another application
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form
          ref={formRef}
          className="mt-8 space-y-8"
          onSubmit={handleSubmit}
        >
          <div className="rounded-[1.75rem] border border-[#DED2BE] bg-[#FFFCF6] p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-[#0B1830]">
              Personal and contact details
            </h3>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#31475F]">
                Full name *
                <input
                  name="fullName"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  className={fieldClassName}
                  placeholder="Your full name"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Email address *
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={160}
                  className={fieldClassName}
                  placeholder="you@example.com"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Mobile number *
                <input
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  pattern="[+0-9() -]{7,20}"
                  maxLength={20}
                  className={fieldClassName}
                  placeholder="+91 98765 43210"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                WhatsApp number
                <input
                  type="tel"
                  name="whatsapp"
                  inputMode="tel"
                  pattern="[+0-9() -]{7,20}"
                  maxLength={20}
                  className={fieldClassName}
                  placeholder="If different from mobile"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Current city *
                <input
                  name="city"
                  autoComplete="address-level2"
                  required
                  minLength={2}
                  maxLength={80}
                  className={fieldClassName}
                  placeholder="Noida"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                State / Union Territory *
                <input
                  name="state"
                  autoComplete="address-level1"
                  required
                  minLength={2}
                  maxLength={80}
                  className={fieldClassName}
                  placeholder="Uttar Pradesh"
                />
              </label>
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-[#DED2BE] bg-[#FFFCF6] p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-[#0B1830]">
              Role preferences
            </h3>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#31475F]">
                Role applied for *
                <input
                  name="roleAppliedFor"
                  required
                  minLength={2}
                  maxLength={100}
                  className={fieldClassName}
                  placeholder="e.g. City Operations Manager"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Department *
                <select
                  name="department"
                  required
                  defaultValue=""
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select department
                  </option>
                  <option>Technology & Engineering</option>
                  <option>Product & Design</option>
                  <option>Sales & Partner Growth</option>
                  <option>Marketing & Content</option>
                  <option>Marketplace Operations</option>
                  <option>Customer Success</option>
                  <option>Finance, Legal & Compliance</option>
                  <option>People & Administration</option>
                  <option>General Application</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Employment type *
                <select
                  name="employmentType"
                  required
                  defaultValue=""
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select employment type
                  </option>
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Internship</option>
                  <option>Contract / Freelance</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Work preference *
                <select
                  name="workPreference"
                  required
                  defaultValue=""
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select work preference
                  </option>
                  <option>On-site</option>
                  <option>Hybrid</option>
                  <option>Remote</option>
                  <option>Open to any</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Willing to relocate? *
                <select
                  name="willingToRelocate"
                  required
                  defaultValue=""
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select an option
                  </option>
                  <option>Yes</option>
                  <option>No</option>
                  <option>Depends on the role</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Notice period / availability *
                <input
                  name="noticePeriod"
                  required
                  maxLength={80}
                  className={fieldClassName}
                  placeholder="Immediate / 30 days / available from..."
                />
              </label>
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-[#DED2BE] bg-[#FFFCF6] p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-[#0B1830]">
              Experience and education
            </h3>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#31475F]">
                Total experience *
                <select
                  name="experience"
                  required
                  defaultValue=""
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select experience
                  </option>
                  <option>Fresher</option>
                  <option>Less than 1 year</option>
                  <option>1–3 years</option>
                  <option>3–5 years</option>
                  <option>5–8 years</option>
                  <option>8–12 years</option>
                  <option>12+ years</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Current organisation
                <input
                  name="currentOrganization"
                  maxLength={120}
                  className={fieldClassName}
                  placeholder="Organisation name"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Current designation
                <input
                  name="currentDesignation"
                  maxLength={100}
                  className={fieldClassName}
                  placeholder="Your present role"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Highest qualification *
                <input
                  name="highestQualification"
                  required
                  maxLength={120}
                  className={fieldClassName}
                  placeholder="Degree / diploma / certification"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Current CTC
                <input
                  name="currentCtc"
                  maxLength={60}
                  className={fieldClassName}
                  placeholder="Optional"
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Expected CTC *
                <input
                  name="expectedCtc"
                  required
                  maxLength={60}
                  className={fieldClassName}
                  placeholder="Annual expectation or negotiable"
                />
              </label>
            </div>

            <label className="mt-5 block text-sm font-semibold text-[#31475F]">
              Key skills *
              <textarea
                name="skills"
                required
                minLength={10}
                maxLength={800}
                rows={3}
                className={fieldClassName}
                placeholder="List the skills most relevant to this role."
              />
            </label>
          </div>

          <div className="rounded-[1.75rem] border border-[#DED2BE] bg-[#FFFCF6] p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-[#0B1830]">
              Profile and résumé
            </h3>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#31475F]">
                LinkedIn profile
                <input
                  type="url"
                  name="linkedInUrl"
                  maxLength={240}
                  className={fieldClassName}
                  placeholder="https://linkedin.com/in/..."
                />
              </label>
              <label className="text-sm font-semibold text-[#31475F]">
                Portfolio / work samples
                <input
                  type="url"
                  name="portfolioUrl"
                  maxLength={240}
                  className={fieldClassName}
                  placeholder="https://..."
                />
              </label>
            </div>

            <label className="mt-5 block text-sm font-semibold text-[#31475F]">
              Why would you like to join BookMyHalwai? *
              <textarea
                name="motivation"
                required
                minLength={40}
                maxLength={2000}
                rows={5}
                className={fieldClassName}
                placeholder="Tell us about your interest, relevant achievements, and the impact you hope to create."
              />
            </label>

            <div className="mt-5">
              <label
                htmlFor="resume"
                className="block text-sm font-semibold text-[#31475F]"
              >
                Attach résumé *
              </label>
              <label
                htmlFor="resume"
                className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-[#BDA77C] bg-[#F8F1E4] px-5 py-7 text-center transition hover:border-[#0F6456] hover:bg-[#F2F8F5]"
              >
                <UploadCloud className="h-8 w-8 text-[#0F6456]" />
                <span className="mt-3 text-sm font-semibold text-[#0B1830]">
                  {resume ? resume.name : "Choose résumé file"}
                </span>
                <span id="resume-help" className="mt-1 text-xs text-[#5A6E84]">
                  PDF, DOC, or DOCX. Only files less than 2 MB are accepted.
                </span>
                {resume ? (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0F6456]">
                    <FileText className="h-3.5 w-3.5" />
                    {(resume.size / 1024).toFixed(0)} KB selected
                  </span>
                ) : null}
              </label>
              <input
                id="resume"
                name="resume"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                required
                aria-describedby="resume-help"
                className="sr-only"
                onChange={(event) =>
                  handleResumeChange(event.target.files?.[0] || null)
                }
              />
              <input
                type="hidden"
                name="resumeLimit"
                value={String(MAX_RESUME_SIZE_BYTES)}
              />
            </div>
          </div>

          <div
            className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden"
            aria-hidden="true"
          >
            <label>
              Company website
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-[#D8C9AE] bg-white p-4 text-sm leading-6 text-[#40536A]">
            <input
              type="checkbox"
              name="consent"
              required
              className="mt-1 h-4 w-4 shrink-0 accent-[#0F6456]"
            />
            <span>
              I confirm that the information provided is accurate and consent
              to BookMyHalwai processing my application and résumé for
              recruitment purposes in accordance with the{" "}
              <Link
                href="/privacy"
                className="font-semibold text-[#0F6456] underline"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {submission.kind === "error" ? (
            <p
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              role="alert"
              aria-live="assertive"
            >
              {submission.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary btn-lg type-button w-full disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Submitting application...
              </>
            ) : (
              <>
                <SendHorizontal className="h-4 w-4" />
                Submit application
              </>
            )}
          </button>
        </form>
      )}
    </section>
  );
}
