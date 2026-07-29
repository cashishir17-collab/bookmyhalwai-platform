"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  type Timestamp,
} from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import {
  Download,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { db, storage } from "@/lib/firebase";

const applicationStatuses = [
  "New",
  "Screening",
  "Shortlisted",
  "Interview",
  "On Hold",
  "Selected",
  "Rejected",
] as const;

type ApplicationStatus = (typeof applicationStatuses)[number];

type CareerApplication = {
  id: string;
  applicationReference: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  city: string;
  state: string;
  roleAppliedFor: string;
  department: string;
  employmentType: string;
  workPreference: string;
  willingToRelocate: string;
  noticePeriod: string;
  experience: string;
  currentOrganization?: string;
  currentDesignation?: string;
  highestQualification: string;
  currentCtc?: string;
  expectedCtc: string;
  skills: string;
  linkedInUrl?: string;
  portfolioUrl?: string;
  motivation: string;
  resumePath: string;
  resumeOriginalName?: string;
  resumeName: string;
  resumeSize: number;
  status: ApplicationStatus;
  createdAt?: Timestamp | null;
};

function formatSubmittedAt(value?: Timestamp | null) {
  if (!value?.toDate) return "Just received";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value.toDate());
}

export default function CareersAdminPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [applications, setApplications] = useState<CareerApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const loadApplications = useCallback(async () => {
    if (!db) {
      setApplications([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setNotice("");

    try {
      const snapshot = await getDocs(
        query(
          collection(db, "careerApplications"),
          orderBy("createdAt", "desc"),
        ),
      );
      setApplications(
        snapshot.docs.map((snapshotDoc) => ({
          id: snapshotDoc.id,
          ...(snapshotDoc.data() as Omit<CareerApplication, "id">),
        })),
      );
    } catch (error) {
      console.error("Failed to load career applications", error);
      setNotice(
        "Career applications could not be loaded. Check Firebase rules and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && user?.role !== "admin") {
      router.replace("/");
      return;
    }

    if (!loading && user?.role === "admin") {
      const timeoutId = window.setTimeout(() => {
        void loadApplications();
      }, 0);

      return () => window.clearTimeout(timeoutId);
    }
  }, [loadApplications, loading, router, user?.role]);

  const filteredApplications = useMemo(
    () =>
      statusFilter === "All"
        ? applications
        : applications.filter(
            (application) => application.status === statusFilter,
          ),
    [applications, statusFilter],
  );

  const updateStatus = async (
    applicationId: string,
    status: ApplicationStatus,
  ) => {
    if (!db) return;
    setNotice("");

    try {
      await updateDoc(doc(db, "careerApplications", applicationId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId
            ? { ...application, status }
            : application,
        ),
      );
    } catch (error) {
      console.error("Failed to update career application", error);
      setNotice("The application status could not be updated.");
    }
  };

  const downloadResume = async (application: CareerApplication) => {
    if (!storage) {
      setNotice("Résumé storage is unavailable.");
      return;
    }

    try {
      const downloadUrl = await getDownloadURL(
        ref(storage, application.resumePath),
      );
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Failed to open candidate résumé", error);
      setNotice("The candidate résumé could not be opened.");
    }
  };

  if (loading || isLoading) {
    return (
      <main className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
        <div className="section-shell mx-auto max-w-7xl rounded-[2rem] p-8 text-center">
          <p className="text-lg font-semibold text-[#0B1830]">
            Loading career applications...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="section-shell rounded-[2rem] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="type-label text-[#0F6456]">Admin recruitment</p>
              <h1 className="mt-3 type-h1 text-[#0B1830]">
                Career applications
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-[#52677D]">
                Review candidate details, download résumés, and track every
                application through the recruitment pipeline.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadApplications()}
                className="btn btn-outline btn-sm type-button"
              >
                <RefreshCw className="h-4 w-4" /> Refresh
              </button>
              <Link href="/admin" className="btn btn-primary btn-sm type-button">
                Back to admin
              </Link>
            </div>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            <article className="rounded-2xl border border-[#D8C9AE] bg-white p-5">
              <p className="text-sm text-[#5A6E84]">Total applications</p>
              <p className="mt-2 text-3xl font-bold text-[#0B1830]">
                {applications.length}
              </p>
            </article>
            <article className="rounded-2xl border border-[#D8C9AE] bg-white p-5">
              <p className="text-sm text-[#5A6E84]">New</p>
              <p className="mt-2 text-3xl font-bold text-[#0F6456]">
                {
                  applications.filter(
                    (application) => application.status === "New",
                  ).length
                }
              </p>
            </article>
            <article className="rounded-2xl border border-[#D8C9AE] bg-white p-5">
              <p className="text-sm text-[#5A6E84]">Shortlisted / interview</p>
              <p className="mt-2 text-3xl font-bold text-[#0B1830]">
                {
                  applications.filter((application) =>
                    ["Shortlisted", "Interview"].includes(application.status),
                  ).length
                }
              </p>
            </article>
          </div>
        </section>

        <section className="section-shell rounded-[2rem] p-6 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-[#0B1830]">
                Candidate pipeline
              </h2>
              <p className="mt-2 text-sm text-[#5A6E84]">
                {filteredApplications.length} application
                {filteredApplications.length === 1 ? "" : "s"} shown
              </p>
            </div>
            <label className="text-sm font-semibold text-[#31475F]">
              Status
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="ml-3 rounded-full border border-[#D8C9AE] bg-white px-4 py-2 text-sm"
              >
                <option>All</option>
                {applicationStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>

          {notice ? (
            <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {notice}
            </p>
          ) : null}

          <div className="mt-7 space-y-5">
            {filteredApplications.length === 0 ? (
              <div className="rounded-[1.75rem] border border-dashed border-[#D8C9AE] bg-white p-10 text-center">
                <UsersRound className="mx-auto h-9 w-9 text-[#8A9AA9]" />
                <p className="mt-4 font-semibold text-[#0B1830]">
                  No applications in this view
                </p>
              </div>
            ) : (
              filteredApplications.map((application) => (
                <details
                  key={application.id}
                  className="group rounded-[1.75rem] border border-[#D8C9AE] bg-white p-5 shadow-sm open:border-[#BDA77C] sm:p-6"
                >
                  <summary className="cursor-pointer list-none">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-sans text-lg font-bold text-[#0B1830]">
                            {application.fullName}
                          </h3>
                          <span className="rounded-full bg-[#E7F3EF] px-3 py-1 text-xs font-bold text-[#0F6456]">
                            {application.status}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[#40536A]">
                          {application.roleAppliedFor} ·{" "}
                          {application.department}
                        </p>
                        <p className="mt-2 text-xs text-[#75879A]">
                          {application.applicationReference} ·{" "}
                          {formatSubmittedAt(application.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-[#52677D]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {application.city}, {application.state}
                        </span>
                        <span>{application.experience}</span>
                        <span className="font-semibold text-[#0B1830]">
                          Open details
                        </span>
                      </div>
                    </div>
                  </summary>

                  <div className="mt-6 border-t border-[#E5DAC8] pt-6">
                    <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
                      <div className="space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <a
                            href={`mailto:${application.email}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#F6F2EA] px-4 py-3 text-sm text-[#31475F]"
                          >
                            <Mail className="h-4 w-4" />
                            {application.email}
                          </a>
                          <a
                            href={`tel:${application.phone}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#F6F2EA] px-4 py-3 text-sm text-[#31475F]"
                          >
                            <Phone className="h-4 w-4" />
                            {application.phone}
                          </a>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          {[
                            [
                              "Current role",
                              [
                                application.currentDesignation,
                                application.currentOrganization,
                              ]
                                .filter(Boolean)
                                .join(" at ") || "Not provided",
                            ],
                            [
                              "Qualification",
                              application.highestQualification,
                            ],
                            ["Availability", application.noticePeriod],
                            [
                              "Work preference",
                              `${application.workPreference} · Relocate: ${application.willingToRelocate}`,
                            ],
                            [
                              "Compensation",
                              `Current: ${application.currentCtc || "Not provided"} · Expected: ${application.expectedCtc}`,
                            ],
                            [
                              "Employment type",
                              application.employmentType,
                            ],
                          ].map(([label, value]) => (
                            <div
                              key={label}
                              className="rounded-2xl border border-[#E5DAC8] p-4"
                            >
                              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#75879A]">
                                {label}
                              </p>
                              <p className="mt-2 text-sm leading-6 text-[#31475F]">
                                {value}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-2xl border border-[#E5DAC8] p-4">
                          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#75879A]">
                            Key skills
                          </p>
                          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[#31475F]">
                            {application.skills}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#E5DAC8] p-4">
                          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#75879A]">
                            Why BookMyHalwai
                          </p>
                          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[#31475F]">
                            {application.motivation}
                          </p>
                        </div>
                      </div>

                      <aside className="rounded-[1.5rem] border border-[#D8C9AE] bg-[#F8F3EA] p-5">
                        <label className="text-sm font-semibold text-[#31475F]">
                          Recruitment status
                          <select
                            value={application.status}
                            onChange={(event) =>
                              void updateStatus(
                                application.id,
                                event.target.value as ApplicationStatus,
                              )
                            }
                            className="mt-2 w-full rounded-xl border border-[#D8C9AE] bg-white px-4 py-3 text-sm"
                          >
                            {applicationStatuses.map((status) => (
                              <option key={status}>{status}</option>
                            ))}
                          </select>
                        </label>

                        <button
                          type="button"
                          onClick={() => void downloadResume(application)}
                          className="btn btn-primary btn-md type-button mt-4 w-full"
                        >
                          <Download className="h-4 w-4" />
                          Download résumé
                        </button>
                        <p className="mt-2 text-center text-xs text-[#6D7F91]">
                          {application.resumeOriginalName ||
                            application.resumeName}{" "}
                          · {(application.resumeSize / 1024).toFixed(0)} KB
                        </p>

                        <div className="mt-5 space-y-2">
                          {application.linkedInUrl ? (
                            <a
                              href={application.linkedInUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#0F6456]"
                            >
                              LinkedIn profile
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : null}
                          {application.portfolioUrl ? (
                            <a
                              href={application.portfolioUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#0F6456]"
                            >
                              Portfolio
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : null}
                        </div>
                      </aside>
                    </div>
                  </div>
                </details>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
