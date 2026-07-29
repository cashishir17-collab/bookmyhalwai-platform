"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { Calculator, CheckCircle2, FileText, Plus, Send, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/firebase";
import type { CatalogueItem } from "@/lib/eventos/catalogue";
import {
  PRICE_UNITS,
  calculateQuotation,
  createQuotationReference,
  createShareToken,
  formatInr,
  hashQuotationVersion,
  milliToQuantity,
  paiseToRupeeInput,
  parseRupeesToPaise,
  quantityToMilli,
  validateQuotationForSend,
  type PriceUnit,
  type QuotationLineInput,
  type TaxMode,
} from "@/lib/eventos/quotation";

interface QuotationStudioProps {
  enquiryId?: string;
}

interface VendorIdentity {
  id: string;
  businessName?: string;
  primaryCategory?: string;
}

interface EnquiryContext {
  id: string;
  customerId?: string;
  customerName?: string;
  eventType?: string;
  eventDate?: string;
  location?: string;
  guests?: number;
  budget?: number;
  requirements?: string;
}

interface EventDraft {
  customerName: string;
  eventType: string;
  eventDate: string;
  location: string;
  guestCount: string;
  customerBrief: string;
}

const unitLabels: Record<PriceUnit, string> = {
  PER_GUEST: "Per guest / plate",
  PER_EVENT: "Per event",
  PACKAGE: "Package",
  PER_HOUR: "Per hour",
  PER_DAY: "Per day",
  PER_ITEM: "Per item",
  PER_DELIVERABLE: "Per deliverable",
  PER_PERSON: "Per person / artist",
  CUSTOM: "Custom amount",
};

function futureDate(days: number) {
  const value = new Date();
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
}

function newLine(): QuotationLineInput {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    quantityMilli: 1_000,
    unit: "PACKAGE",
    unitPricePaise: 0,
    discountPaise: 0,
    taxMode: "EXCLUSIVE",
    taxRateBps: 500,
    optional: false,
  };
}

function lineFromCatalogue(item: CatalogueItem, guestCount: number): QuotationLineInput {
  const isGuestPrice = item.priceUnit === "PER_GUEST";
  return {
    id: crypto.randomUUID(),
    title: item.title,
    description: item.description,
    quantityMilli: isGuestPrice && guestCount > 0 ? guestCount * 1000 : item.minimumQuantityMilli,
    unit: item.priceUnit,
    unitPricePaise: item.unitPricePaise,
    discountPaise: 0,
    taxMode: item.taxMode,
    taxRateBps: item.taxRateBps,
    optional: false,
  };
}

function stringList(value: string) {
  return value.split("\n").map((item) => item.trim()).filter(Boolean);
}

export default function QuotationStudio({ enquiryId = "" }: QuotationStudioProps) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.uid;
  const userRole = user?.role;
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorIdentity | null>(null);
  const [enquiry, setEnquiry] = useState<EnquiryContext | null>(null);
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>([]);
  const [event, setEvent] = useState<EventDraft>({
    customerName: "",
    eventType: "Wedding",
    eventDate: "",
    location: "",
    guestCount: "100",
    customerBrief: "",
  });
  const [lines, setLines] = useState<QuotationLineInput[]>([newLine()]);
  const [inclusions, setInclusions] = useState("Professional service team\nSetup and execution as described");
  const [exclusions, setExclusions] = useState("Anything not expressly listed above\nVenue permissions and statutory charges");
  const [validUntil, setValidUntil] = useState(futureDate(7));
  const [advancePercent, setAdvancePercent] = useState("30");
  const [terms, setTerms] = useState("Final quantities and event timings must be confirmed before the validity date. Any change in scope requires a revised quotation.");
  const [commercialApproval, setCommercialApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!db || !userId) return;
    setLoading(true);
    setError("");
    try {
      const [vendorSnapshot, catalogueResult, enquiryResult] = await Promise.all([
        getDocs(query(collection(db, "vendors"), where("userId", "==", userId))),
        getDocs(query(collection(db, "catalogueItems"), where("ownerId", "==", userId))),
        enquiryId ? getDoc(doc(db, "enquiries", enquiryId)) : Promise.resolve(undefined),
      ]);
      const vendorDoc = vendorSnapshot.docs[0];
      if (!vendorDoc) {
        setVendor(null);
        return;
      }
      const identity = { id: vendorDoc.id, ...(vendorDoc.data() as Omit<VendorIdentity, "id">) };
      setVendor(identity);

      const published = catalogueResult.docs
        .map((item) => ({ id: item.id, ...(item.data() as Omit<CatalogueItem, "id">) }))
        .filter((item) => item.status === "PUBLISHED");
      setCatalogue(published);

      if (enquiryResult?.exists()) {
        const row = { id: enquiryResult.id, ...(enquiryResult.data() as Omit<EnquiryContext, "id">) };
        setEnquiry(row);
        const nextEvent = {
          customerName: row.customerName || "",
          eventType: row.eventType || "Wedding",
          eventDate: row.eventDate || "",
          location: row.location || "",
          guestCount: String(row.guests || 100),
          customerBrief: row.requirements || "",
        };
        setEvent(nextEvent);
        if (published[0]) setLines([lineFromCatalogue(published[0], Number(nextEvent.guestCount))]);
      } else if (published[0]) {
        setLines([lineFromCatalogue(published[0], 100)]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to initialise the quotation studio.");
    } finally {
      setLoading(false);
    }
  }, [enquiryId, userId]);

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
  }, [authLoading, enquiryId, load, router, userId, userRole]);

  const calculation = useMemo(() => {
    try {
      return { result: calculateQuotation(lines), error: "" };
    } catch (cause) {
      return {
        result: calculateQuotation([]),
        error: cause instanceof Error ? cause.message : "Unable to calculate this quotation.",
      };
    }
  }, [lines]);
  const calculatedLineById = useMemo(
    () => new Map(calculation.result.lines.map((line) => [line.id, line])),
    [calculation.result.lines],
  );

  const advanceBps = Math.max(0, Math.min(10_000, Math.round(Number(advancePercent || 0) * 100)));
  const paymentSchedule = [
    { label: "Advance on acceptance", percentageBps: advanceBps },
    { label: "Balance before event / as agreed", percentageBps: 10_000 - advanceBps },
  ].filter((item) => item.percentageBps > 0);
  const inclusionList = stringList(inclusions);
  const exclusionList = stringList(exclusions);

  const hasHighDiscount = calculation.result.lines.some(
    (line) => line.basePaise > 0 && line.discountPaise * 100 > line.basePaise * 10,
  );

  const updateLine = <Key extends keyof QuotationLineInput>(
    id: string,
    key: Key,
    value: QuotationLineInput[Key],
  ) => {
    setLines((current) => current.map((line) => line.id === id ? { ...line, [key]: value } : line));
  };

  const addCatalogueItem = (item: CatalogueItem) => {
    setLines((current) => [...current, lineFromCatalogue(item, Number(event.guestCount || 0))]);
  };

  const persist = async (sendQuote: boolean) => {
    if (!db || !user || !vendor) return;
    setMessage("");
    setError("");
    if (calculation.error) {
      setError(calculation.error);
      return;
    }
    if (!event.customerName.trim() || !event.eventType.trim() || !event.eventDate || !event.location.trim()) {
      setError("Complete the customer name, event, date and location.");
      return;
    }
    if (sendQuote) {
      const validationErrors = validateQuotationForSend({
        lines,
        inclusions: inclusionList,
        exclusions: exclusionList,
        validUntil,
        paymentSchedule,
      });
      if (hasHighDiscount && !commercialApproval) {
        validationErrors.push("A discount above 10% requires explicit owner approval.");
      }
      if (validationErrors.length) {
        setError(validationErrors.join(" "));
        return;
      }
    }

    setSaving(true);
    try {
      const quoteReference = createQuotationReference();
      const shareToken = sendQuote ? createShareToken() : null;
      const quoteRef = doc(collection(db, "quotations"));
      const versionRef = doc(db, "quotations", quoteRef.id, "versions", "v1");
      const expiry = Timestamp.fromDate(new Date(`${validUntil}T23:59:59+05:30`));
      const versionPayload = {
        schemaVersion: 1,
        versionNumber: 1,
        quoteReference,
        quotationId: quoteRef.id,
        ownerId: user.uid,
        vendorId: vendor.id,
        vendorName: vendor.businessName || "BookMyHalwai event partner",
        categoryId: vendor.primaryCategory || "event_services",
        enquiryId: enquiry?.id || null,
        customerId: enquiry?.customerId || null,
        customer: {
          name: event.customerName.trim(),
        },
        event: {
          type: event.eventType.trim(),
          date: event.eventDate,
          location: event.location.trim(),
          guestCount: Number(event.guestCount || 0),
          brief: event.customerBrief.trim(),
        },
        lines: calculation.result.lines,
        totals: calculation.result.totals,
        content: {
          inclusions: inclusionList,
          exclusions: exclusionList,
          terms: terms.trim(),
        },
        paymentSchedule,
        validUntil,
        calculationPolicy: "BMH_PRICING_V1_INTEGER_PAISE",
        currency: "INR",
        templateVersion: "BMH_QUOTE_WEB_V1",
        commercialApproval: hasHighDiscount ? {
          required: true,
          approvedBy: commercialApproval ? user.uid : null,
          approvedAt: commercialApproval ? new Date().toISOString() : null,
        } : { required: false, approvedBy: null, approvedAt: null },
      };
      const contentHash = await hashQuotationVersion(versionPayload);
      const status = sendQuote ? "SENT" : "DRAFT";
      const batch = writeBatch(db);
      batch.set(quoteRef, {
        schemaVersion: 1,
        quoteReference,
        ownerId: user.uid,
        vendorId: vendor.id,
        vendorName: vendor.businessName || "BookMyHalwai event partner",
        customerId: enquiry?.customerId || null,
        customerName: event.customerName.trim(),
        enquiryId: enquiry?.id || null,
        eventType: event.eventType.trim(),
        eventDate: event.eventDate,
        status,
        currentVersionId: "v1",
        currentVersionNumber: 1,
        totals: calculation.result.totals,
        validUntil: expiry,
        shareToken,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        sentAt: sendQuote ? serverTimestamp() : null,
      });
      batch.set(versionRef, {
        ...versionPayload,
        contentHash,
        immutable: true,
        createdAt: serverTimestamp(),
      });

      if (sendQuote && shareToken) {
        batch.set(doc(db, "publicQuotationSnapshots", shareToken), {
          ...versionPayload,
          contentHash,
          status: "SENT",
          active: true,
          expiresAt: expiry,
          createdAt: serverTimestamp(),
        });
        if (enquiry?.id) {
          batch.update(doc(db, "enquiries", enquiry.id), {
            quoteId: quoteRef.id,
            quoteReference,
            quoteAmount: calculation.result.totals.grandTotalPaise / 100,
            quoteMessage: "Structured quotation with itemised scope, taxes and terms",
            quoteValidity: validUntil,
            quoteShareToken: shareToken,
            status: "Quoted",
            quotedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      if (sendQuote && shareToken) {
        router.push(`/quotation/${shareToken}`);
      } else {
        setMessage(`Draft ${quoteReference} saved with immutable version 1.`);
        router.push("/vendor/quotations");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the quotation.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return <main className="page-shell min-h-screen px-4 py-12 text-center text-slate-600">Opening secure quotation studio…</main>;
  }

  if (!vendor) {
    return (
      <main className="page-shell min-h-screen px-4 py-12">
        <section className="section-shell mx-auto max-w-3xl rounded-[2rem] p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Vendor profile required</h1>
          <p className="mt-3 text-slate-600">Complete vendor registration before creating quotations.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[90rem] space-y-7">
        <section className="section-shell overflow-hidden rounded-[2rem]">
          <div className="grid gap-6 bg-gradient-to-br from-[#07172D] via-[#12304F] to-[#0F6456] p-8 text-white lg:grid-cols-[1fr_auto] lg:items-end sm:p-10">
            <div>
              <div className="flex items-center gap-2 text-[#E5C98F]"><Sparkles className="h-5 w-5" /><p className="type-label">EventOS Quotation Studio</p></div>
              <h1 className="mt-4 text-3xl font-semibold text-white sm:text-5xl">Build a clear, accurate offer in minutes</h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-200 sm:text-base">All amounts are calculated deterministically in integer paise. The customer view, printable PDF view and audit version use the same structured snapshot.</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C98F]">Prepared by</p>
              <p className="mt-2 font-semibold">{vendor.businessName || "BookMyHalwai partner"}</p>
            </div>
          </div>
        </section>

        {(message || error) && <div className={error ? "alert alert-danger" : "alert alert-success"}>{error || message}</div>}

        <div className="grid gap-7 xl:grid-cols-[1fr_24rem]">
          <div className="space-y-7">
            <section className="section-shell rounded-[2rem] p-6 sm:p-8">
              <div className="flex items-center gap-3"><FileText className="h-6 w-6 text-[#0F6456]" /><h2 className="text-2xl font-semibold text-slate-900">Customer and event</h2></div>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-sm font-semibold text-slate-700">Customer name<input value={event.customerName} onChange={(e) => setEvent((current) => ({ ...current, customerName: e.target.value }))} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Event type<input value={event.eventType} onChange={(e) => setEvent((current) => ({ ...current, eventType: e.target.value }))} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Event date<input type="date" value={event.eventDate} onChange={(e) => setEvent((current) => ({ ...current, eventDate: e.target.value }))} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700 lg:col-span-2">Venue / city<input value={event.location} onChange={(e) => setEvent((current) => ({ ...current, location: e.target.value }))} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Guest / quantity context<input value={event.guestCount} inputMode="numeric" onChange={(e) => setEvent((current) => ({ ...current, guestCount: e.target.value }))} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2 lg:col-span-3">Customer brief<textarea value={event.customerBrief} onChange={(e) => setEvent((current) => ({ ...current, customerBrief: e.target.value }))} rows={3} className="form-control mt-2" /></label>
              </div>
            </section>

            {catalogue.length > 0 && (
              <section className="rounded-[2rem] border border-[#CDE5DE] bg-[#F1FAF7] p-6">
                <p className="type-label text-[#0F6456]">Published catalogue</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {catalogue.map((item) => <button key={item.id} type="button" onClick={() => addCatalogueItem(item)} className="btn btn-outline btn-sm"><Plus className="h-4 w-4" /> {item.title} · {formatInr(item.unitPricePaise)}</button>)}
                </div>
              </section>
            )}

            <section className="section-shell rounded-[2rem] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3"><Calculator className="h-6 w-6 text-[#0F6456]" /><div><h2 className="text-2xl font-semibold text-slate-900">Itemised commercial offer</h2><p className="mt-1 text-sm text-slate-600">Optional add-ons are displayed but excluded from the payable total.</p></div></div>
                <button type="button" onClick={() => setLines((current) => [...current, newLine()])} className="btn btn-outline btn-sm"><Plus className="h-4 w-4" /> Add line</button>
              </div>

              <div className="mt-7 space-y-5">
                {lines.map((line, index) => {
                  const calculated = calculatedLineById.get(line.id);
                  return (
                    <article key={line.id} className="rounded-[1.5rem] border border-[#DDD1BD] bg-white p-5">
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#49607A]">Line {index + 1}</p>
                        {lines.length > 1 && <button type="button" onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))} className="rounded-full p-2 text-rose-700 hover:bg-rose-50" aria-label={`Remove line ${index + 1}`}><Trash2 className="h-4 w-4" /></button>}
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600 sm:col-span-2">Title<input value={line.title} onChange={(e) => updateLine(line.id, "title", e.target.value)} className="form-control mt-2 normal-case tracking-normal" /></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Quantity<input value={milliToQuantity(line.quantityMilli)} onChange={(e) => updateLine(line.id, "quantityMilli", quantityToMilli(e.target.value))} inputMode="decimal" className="form-control mt-2 normal-case tracking-normal" /></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Unit<select value={line.unit} onChange={(e) => updateLine(line.id, "unit", e.target.value as PriceUnit)} className="form-control mt-2 normal-case tracking-normal">{PRICE_UNITS.map((unit) => <option key={unit} value={unit}>{unitLabels[unit]}</option>)}</select></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600 sm:col-span-2 lg:col-span-4">Description<input value={line.description} onChange={(e) => updateLine(line.id, "description", e.target.value)} className="form-control mt-2 normal-case tracking-normal" /></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Unit price (₹)<input value={paiseToRupeeInput(line.unitPricePaise)} onChange={(e) => updateLine(line.id, "unitPricePaise", parseRupeesToPaise(e.target.value))} inputMode="decimal" className="form-control mt-2 normal-case tracking-normal" /></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Discount (₹)<input value={paiseToRupeeInput(line.discountPaise)} onChange={(e) => updateLine(line.id, "discountPaise", parseRupeesToPaise(e.target.value))} inputMode="decimal" className="form-control mt-2 normal-case tracking-normal" /></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Tax mode<select value={line.taxMode} onChange={(e) => updateLine(line.id, "taxMode", e.target.value as TaxMode)} className="form-control mt-2 normal-case tracking-normal"><option value="EXCLUSIVE">Tax extra</option><option value="INCLUSIVE">Tax included</option><option value="NOT_APPLICABLE">Not applicable</option></select></label>
                        <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Tax rate (%)<input value={line.taxRateBps / 100} disabled={line.taxMode === "NOT_APPLICABLE"} onChange={(e) => updateLine(line.id, "taxRateBps", Math.round(Number(e.target.value || 0) * 100))} inputMode="decimal" className="form-control mt-2 normal-case tracking-normal" /></label>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
                        <label className="flex items-center gap-2 font-semibold text-slate-700"><input type="checkbox" checked={line.optional} onChange={(e) => updateLine(line.id, "optional", e.target.checked)} /> Optional add-on</label>
                        <p className="font-bold text-[#0B1830]">{calculated ? formatInr(calculated.totalPaise) : "Fix line inputs"}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
              {calculation.error && <p className="mt-4 text-sm font-semibold text-rose-700">{calculation.error}</p>}
            </section>

            <section className="section-shell rounded-[2rem] p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700">Inclusions (one per line)<textarea value={inclusions} onChange={(e) => setInclusions(e.target.value)} rows={6} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Exclusions (one per line)<textarea value={exclusions} onChange={(e) => setExclusions(e.target.value)} rows={6} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Valid until<input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700">Advance on acceptance (%)<input value={advancePercent} onChange={(e) => setAdvancePercent(e.target.value)} inputMode="decimal" className="form-control mt-2" /></label>
                <label className="text-sm font-semibold text-slate-700 lg:col-span-2">Commercial terms<textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={4} className="form-control mt-2" /></label>
              </div>
              {hasHighDiscount && (
                <label className="mt-5 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                  <input type="checkbox" checked={commercialApproval} onChange={(e) => setCommercialApproval(e.target.checked)} className="mt-1" />
                  I am the vendor owner and approve the discount above 10%. This approval will be recorded in the immutable quotation version.
                </label>
              )}
            </section>
          </div>

          <aside className="space-y-5 xl:sticky xl:top-28 xl:self-start">
            <section className="overflow-hidden rounded-[2rem] border border-[#D5C19B] bg-[#FFFDF8] shadow-[0_22px_50px_rgba(11,24,48,0.14)]">
              <div className="bg-[#0B1830] p-5 text-white"><p className="type-label text-[#E5C98F]">Live calculation</p><h2 className="mt-2 text-2xl font-semibold text-white">{formatInr(calculation.result.totals.grandTotalPaise)}</h2></div>
              <div className="space-y-3 p-5 text-sm text-slate-700">
                <div className="flex justify-between"><span>Line subtotal</span><strong>{formatInr(calculation.result.totals.subtotalPaise)}</strong></div>
                <div className="flex justify-between"><span>Discount</span><strong>- {formatInr(calculation.result.totals.discountPaise)}</strong></div>
                <div className="flex justify-between"><span>Tax</span><strong>{formatInr(calculation.result.totals.taxPaise)}</strong></div>
                <div className="border-t border-[#DDD1BD] pt-3">
                  {paymentSchedule.map((item) => <div key={item.label} className="mt-2 flex justify-between text-xs"><span>{item.label} ({item.percentageBps / 100}%)</span><strong>{formatInr(Math.round(calculation.result.totals.grandTotalPaise * item.percentageBps / 10_000))}</strong></div>)}
                </div>
              </div>
            </section>
            <section className="rounded-[1.75rem] border border-[#CDE5DE] bg-[#F1FAF7] p-5">
              <div className="flex items-center gap-2 text-[#0F6456]"><ShieldCheck className="h-5 w-5" /><p className="font-bold">Commercial safeguards</p></div>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-[#315D54]"><li>• Integer-paise calculations</li><li>• Explicit inclusive/exclusive tax</li><li>• Immutable version and SHA-256 content hash</li><li>• High-entropy, expiring customer link</li><li>• Optional add-ons excluded from payable total</li></ul>
            </section>
            <button type="button" disabled={saving} onClick={() => void persist(false)} className="btn btn-outline btn-lg w-full"><CheckCircle2 className="h-5 w-5" /> Save draft</button>
            <button type="button" disabled={saving} onClick={() => void persist(true)} className="btn btn-primary btn-lg w-full"><Send className="h-5 w-5" /> {saving ? "Saving…" : "Approve & create customer link"}</button>
            <p className="text-center text-xs leading-5 text-slate-500">This release creates a quotation and secure share link. It does not collect payment or confirm a booking.</p>
          </aside>
        </div>
      </div>
    </main>
  );
}
