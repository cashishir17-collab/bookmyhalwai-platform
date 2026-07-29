"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { CalendarDays, CheckCircle2, Clock3, Download, MapPin, ShieldCheck, Users } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  formatInr,
  milliToQuantity,
  type CalculatedQuotationLine,
  type PaymentMilestone,
  type QuotationTotals,
} from "@/lib/eventos/quotation";

interface PublicQuotationSnapshot {
  quoteReference: string;
  vendorName: string;
  categoryId: string;
  status: string;
  active: boolean;
  validUntil: string;
  customer: { name: string };
  event: {
    type: string;
    date: string;
    location: string;
    guestCount: number;
    brief: string;
  };
  lines: CalculatedQuotationLine[];
  totals: QuotationTotals;
  content: {
    inclusions: string[];
    exclusions: string[];
    terms: string;
  };
  paymentSchedule: PaymentMilestone[];
  currency: "INR";
  contentHash: string;
}

export default function PublicQuotation({ token }: { token: string }) {
  const [quote, setQuote] = useState<PublicQuotationSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      if (!db || !token) {
        setError("This quotation link is not available.");
        setLoading(false);
        return;
      }
      try {
        const snapshot = await getDoc(doc(db, "publicQuotationSnapshots", token));
        if (!snapshot.exists()) {
          setError("This quotation is unavailable, expired or has been revoked.");
          return;
        }
        const data = snapshot.data() as PublicQuotationSnapshot;
        if (!data.active || data.status !== "SENT") {
          setError("This quotation is no longer active.");
          return;
        }
        setQuote(data);
      } catch {
        setError("This quotation is unavailable, expired or has been revoked.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [token]);

  if (loading) {
    return <main className="page-shell min-h-screen px-4 py-14 text-center text-slate-600">Opening secure quotation…</main>;
  }

  if (!quote || error) {
    return (
      <main className="page-shell min-h-screen px-4 py-14">
        <section className="section-shell mx-auto max-w-2xl rounded-[2rem] p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Quotation unavailable</h1>
          <p className="mt-3 text-slate-600">{error}</p>
          <Link href="/" className="btn btn-outline btn-md mt-6">Return to BookMyHalwai</Link>
        </section>
      </main>
    );
  }

  const payableLines = quote.lines.filter((line) => !line.optional);
  const optionalLines = quote.lines.filter((line) => line.optional);

  return (
    <main className="quotation-print-shell min-h-screen bg-[#F5F0E6] px-4 py-8 text-[#10233D] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-[2rem] border border-[#D8C7A7] bg-[#FFFDF8] shadow-[0_30px_80px_rgba(11,24,48,0.18)] print:rounded-none print:border-0 print:shadow-none">
        <header className="bg-gradient-to-br from-[#07172D] via-[#12304F] to-[#0F6456] p-8 text-white sm:p-12">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#E5C98F]">BookMyHalwai verified quotation</p>
              <h1 className="mt-4 text-3xl font-semibold text-white sm:text-5xl">{quote.event.type}</h1>
              <p className="mt-3 text-lg text-slate-200">Prepared for {quote.customer.name}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5C98F]">{quote.quoteReference}</p>
              <p className="mt-2 font-semibold">{quote.vendorName}</p>
              <p className="mt-1 text-xs text-slate-200">Valid until {quote.validUntil}</p>
            </div>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-xl bg-white/10 p-4"><CalendarDays className="h-5 w-5 text-[#E5C98F]" /><span className="text-sm">{quote.event.date}</span></div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 p-4"><MapPin className="h-5 w-5 text-[#E5C98F]" /><span className="text-sm">{quote.event.location}</span></div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 p-4"><Users className="h-5 w-5 text-[#E5C98F]" /><span className="text-sm">{quote.event.guestCount || "Quantity to confirm"} guests / units</span></div>
          </div>
        </header>

        <div className="space-y-9 p-6 sm:p-10">
          {quote.event.brief && <section className="rounded-2xl border border-[#D9E8E2] bg-[#F3FAF7] p-5"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0F6456]">Customer brief</p><p className="mt-3 text-sm leading-7 text-[#3A4D64]">{quote.event.brief}</p></section>}

          <section>
            <div className="flex items-center gap-3"><ShieldCheck className="h-6 w-6 text-[#0F6456]" /><h2 className="text-2xl font-semibold">Commercial offer</h2></div>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-[#DDD1BD]">
              <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
                <thead className="bg-[#F1E9DA] text-xs uppercase tracking-[0.12em] text-[#49607A]"><tr><th className="px-4 py-3">Scope</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Rate</th><th className="px-4 py-3">Tax</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
                <tbody>
                  {payableLines.map((line) => (
                    <tr key={line.id} className="border-t border-[#E7DDCB]">
                      <td className="px-4 py-4"><p className="font-semibold text-slate-900">{line.title}</p><p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{line.description}</p></td>
                      <td className="px-4 py-4">{milliToQuantity(line.quantityMilli)}<br /><span className="text-xs text-slate-500">{line.unit.replaceAll("_", " ").toLowerCase()}</span></td>
                      <td className="px-4 py-4">{formatInr(line.unitPricePaise)}</td>
                      <td className="px-4 py-4">{line.taxMode === "NOT_APPLICABLE" ? "N/A" : `${line.taxRateBps / 100}% ${line.taxMode.toLowerCase()}`}</td>
                      <td className="px-4 py-4 text-right font-bold">{formatInr(line.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ml-auto mt-5 max-w-sm space-y-3 rounded-2xl bg-[#0B1830] p-5 text-sm text-white">
              <div className="flex justify-between text-slate-200"><span>Subtotal</span><span>{formatInr(quote.totals.subtotalPaise)}</span></div>
              <div className="flex justify-between text-slate-200"><span>Discount</span><span>- {formatInr(quote.totals.discountPaise)}</span></div>
              <div className="flex justify-between text-slate-200"><span>Tax</span><span>{formatInr(quote.totals.taxPaise)}</span></div>
              <div className="flex justify-between border-t border-white/20 pt-3 text-lg font-bold"><span>Grand total</span><span>{formatInr(quote.totals.grandTotalPaise)}</span></div>
            </div>
          </section>

          {optionalLines.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">Optional add-ons</h2>
              <p className="mt-2 text-sm text-slate-600">These are not included in the grand total.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{optionalLines.map((line) => <div key={line.id} className="rounded-2xl border border-[#DDD1BD] p-4"><p className="font-semibold">{line.title}</p><p className="mt-2 text-sm text-slate-600">{formatInr(line.totalPaise)}</p></div>)}</div>
            </section>
          )}

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5"><h2 className="flex items-center gap-2 text-xl font-semibold"><CheckCircle2 className="h-5 w-5 text-emerald-700" /> Included</h2><ul className="mt-4 space-y-2 text-sm text-slate-700">{quote.content.inclusions.map((item) => <li key={item}>• {item}</li>)}</ul></div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5"><h2 className="text-xl font-semibold">Not included</h2><ul className="mt-4 space-y-2 text-sm text-slate-700">{quote.content.exclusions.map((item) => <li key={item}>• {item}</li>)}</ul></div>
          </section>

          <section className="rounded-2xl border border-[#DDD1BD] p-6">
            <div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-[#0F6456]" /><h2 className="text-xl font-semibold">Payment milestones</h2></div>
            <div className="mt-4 space-y-3">{quote.paymentSchedule.map((item) => <div key={item.label} className="flex flex-wrap justify-between gap-3 border-b border-[#EEE5D5] pb-3 text-sm"><span>{item.label} · {item.percentageBps / 100}%</span><strong>{formatInr(Math.round(quote.totals.grandTotalPaise * item.percentageBps / 10_000))}</strong></div>)}</div>
            <p className="mt-5 text-sm leading-7 text-slate-600">{quote.content.terms}</p>
          </section>

          <section className="rounded-2xl bg-[#F1E9DA] p-5 text-xs leading-6 text-[#52657A]">
            <p><strong>Important:</strong> This is a vendor quotation, not a tax invoice, payment receipt or confirmed booking. Final booking status changes only through an authorised BookMyHalwai workflow.</p>
            <p className="mt-2 break-all">Integrity reference: {quote.contentHash}</p>
          </section>

          <div className="flex flex-wrap justify-center gap-3 print:hidden">
            <button type="button" onClick={() => window.print()} className="btn btn-primary btn-lg"><Download className="h-5 w-5" /> Print / save as PDF</button>
            <Link href="/contact" className="btn btn-outline btn-lg">Ask a question or request revision</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
