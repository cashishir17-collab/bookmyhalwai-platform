"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Copy, FilePlus2, Send } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/firebase";
import { formatInr, type QuotationStatus, type QuotationTotals } from "@/lib/eventos/quotation";

interface QuotationRow {
  id: string;
  quoteReference: string;
  customerName?: string;
  eventType?: string;
  eventDate?: string;
  status: QuotationStatus;
  totals: QuotationTotals;
  shareToken?: string | null;
  currentVersionNumber?: number;
}

export default function QuotationList() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.uid;
  const userRole = user?.role;
  const router = useRouter();
  const [rows, setRows] = useState<QuotationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!db || !userId) return;
    setLoading(true);
    try {
      const snapshot = await getDocs(query(collection(db, "quotations"), where("ownerId", "==", userId)));
      setRows(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<QuotationRow, "id">) })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load quotations.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      router.replace("/login");
      return;
    }
    if (userRole !== "vendor") {
      router.replace(userRole === "admin" ? "/admin" : "/customer/dashboard");
      return;
    }
    void load();
  }, [authLoading, load, router, userId, userRole]);

  const copyShareLink = async (token: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/quotation/${token}`);
    setMessage("Customer quotation link copied.");
  };

  if (authLoading || loading) {
    return <main className="page-shell min-h-screen px-4 py-12 text-center text-slate-600">Loading quotations…</main>;
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-7">
        <section className="section-shell rounded-[2rem] p-8 sm:p-10">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="type-label text-[#0F6456]">EventOS Quotations</p>
              <h1 className="mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">Professional offers with an audit trail</h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">Every record retains its structured calculation, immutable version and customer share state.</p>
            </div>
            <Link href="/vendor/quotations/new" className="btn btn-primary btn-lg"><FilePlus2 className="h-5 w-5" /> New quotation</Link>
          </div>
        </section>

        {(message || error) && <div className={error ? "alert alert-danger" : "alert alert-success"}>{error || message}</div>}

        <section className="grid gap-5">
          {rows.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-[#D7C8AC] bg-white/70 p-10 text-center">
              <h2 className="text-xl font-semibold text-slate-900">No structured quotations yet</h2>
              <p className="mt-2 text-sm text-slate-600">Open a customer enquiry or create a manual quotation.</p>
            </div>
          ) : rows.map((row) => (
            <article key={row.id} className="premium-card rounded-[1.75rem] p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`badge ${row.status === "SENT" ? "badge-success" : "badge-warning"}`}>{row.status}</span>
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{row.quoteReference}</span>
                  </div>
                  <h2 className="mt-3 text-xl font-semibold text-slate-900">{row.customerName || "Customer"} · {row.eventType || "Event"}</h2>
                  <p className="mt-2 text-sm text-slate-600">{row.eventDate || "Date to be confirmed"} · Version {row.currentVersionNumber || 1}</p>
                </div>
                <div className="flex flex-col items-start gap-3 lg:items-end">
                  <p className="text-2xl font-bold text-[#0B1830]">{formatInr(row.totals?.grandTotalPaise || 0)}</p>
                  <div className="flex flex-wrap gap-2">
                    {row.shareToken && <Link href={`/quotation/${row.shareToken}`} className="btn btn-outline btn-sm"><Send className="h-4 w-4" /> Open customer view</Link>}
                    {row.shareToken && <button type="button" onClick={() => void copyShareLink(row.shareToken as string)} className="btn btn-ghost btn-sm"><Copy className="h-4 w-4" /> Copy link</button>}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
