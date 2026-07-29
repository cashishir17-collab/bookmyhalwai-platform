"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { Archive, CheckCircle2, PackagePlus, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/firebase";
import {
  PILOT_CATEGORY_OPTIONS,
  catalogueReadinessErrors,
  type CatalogueItem,
  type CatalogueStatus,
} from "@/lib/eventos/catalogue";
import {
  PRICE_UNITS,
  formatInr,
  milliToQuantity,
  paiseToRupeeInput,
  parseRupeesToPaise,
  quantityToMilli,
  type PriceUnit,
  type TaxMode,
} from "@/lib/eventos/quotation";

interface VendorIdentity {
  id: string;
  primaryCategory?: string;
  businessName?: string;
}

interface CatalogueDraft {
  id?: string;
  categoryId: string;
  title: string;
  description: string;
  priceUnit: PriceUnit;
  unitPrice: string;
  taxMode: TaxMode;
  taxRate: string;
  minimumQuantity: string;
  inclusions: string;
  exclusions: string;
  status: CatalogueStatus;
  version: number;
}

const emptyDraft: CatalogueDraft = {
  categoryId: "halwai_caterer",
  title: "",
  description: "",
  priceUnit: "PER_GUEST",
  unitPrice: "",
  taxMode: "EXCLUSIVE",
  taxRate: "5",
  minimumQuantity: "100",
  inclusions: "",
  exclusions: "",
  status: "DRAFT",
  version: 1,
};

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

function splitLines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toDraft(item: CatalogueItem): CatalogueDraft {
  return {
    id: item.id,
    categoryId: item.categoryId,
    title: item.title,
    description: item.description,
    priceUnit: item.priceUnit,
    unitPrice: paiseToRupeeInput(item.unitPricePaise),
    taxMode: item.taxMode,
    taxRate: String(item.taxRateBps / 100),
    minimumQuantity: milliToQuantity(item.minimumQuantityMilli),
    inclusions: item.inclusions.join("\n"),
    exclusions: item.exclusions.join("\n"),
    status: item.status,
    version: item.version,
  };
}

export default function CatalogueWorkspace() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.uid;
  const userRole = user?.role;
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorIdentity | null>(null);
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [draft, setDraft] = useState<CatalogueDraft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!db || !userId) return;
    setLoading(true);
    setError("");
    try {
      const [vendorSnapshot, catalogueSnapshot] = await Promise.all([
        getDocs(query(collection(db, "vendors"), where("userId", "==", userId))),
        getDocs(query(collection(db, "catalogueItems"), where("ownerId", "==", userId))),
      ]);
      const vendorDoc = vendorSnapshot.docs[0];
      const identity = vendorDoc
        ? { id: vendorDoc.id, ...(vendorDoc.data() as Omit<VendorIdentity, "id">) }
        : null;
      setVendor(identity);
      const catalogue = catalogueSnapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<CatalogueItem, "id">),
      }));
      setItems(catalogue.sort((left, right) => right.version - left.version));
      if (identity?.primaryCategory) {
        setDraft((current) => current.id ? current : ({
          ...current,
          categoryId: current.categoryId === emptyDraft.categoryId
            ? identity.primaryCategory || current.categoryId
            : current.categoryId,
        }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load your service catalogue.");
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

  const normalized = useMemo(
    () => ({
      categoryId: draft.categoryId,
      title: draft.title.trim(),
      description: draft.description.trim(),
      priceUnit: draft.priceUnit,
      unitPricePaise: parseRupeesToPaise(draft.unitPrice),
      taxMode: draft.taxMode,
      taxRateBps: draft.taxMode === "NOT_APPLICABLE" ? 0 : Math.round(Number(draft.taxRate || 0) * 100),
      minimumQuantityMilli: quantityToMilli(draft.minimumQuantity),
      inclusions: splitLines(draft.inclusions),
      exclusions: splitLines(draft.exclusions),
      status: draft.status,
      version: draft.version,
      schemaVersion: 1 as const,
    }),
    [draft],
  );

  const readinessErrors = useMemo(() => catalogueReadinessErrors(normalized), [normalized]);

  const save = async (publish: boolean) => {
    if (!db || !user || !vendor) return;
    setMessage("");
    setError("");
    if (publish && readinessErrors.length) {
      setError(readinessErrors.join(" "));
      return;
    }
    if (!normalized.title || !normalized.categoryId) {
      setError("Add a title and category before saving.");
      return;
    }

    setSaving(true);
    try {
      const status: CatalogueStatus = publish ? "PUBLISHED" : "DRAFT";
      const payload = {
        ...normalized,
        ownerId: user.uid,
        vendorId: vendor.id,
        vendorName: vendor.businessName || "Event partner",
        status,
        version: draft.id ? draft.version + 1 : 1,
        priceConfirmedAt: publish ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      };
      if (draft.id) {
        await updateDoc(doc(db, "catalogueItems", draft.id), payload);
      } else {
        await addDoc(collection(db, "catalogueItems"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setDraft({ ...emptyDraft, categoryId: vendor.primaryCategory || emptyDraft.categoryId });
      setMessage(publish ? "Service published and ready for quotations." : "Draft saved.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save this catalogue item.");
    } finally {
      setSaving(false);
    }
  };

  const archive = async (item: CatalogueItem) => {
    if (!db) return;
    await updateDoc(doc(db, "catalogueItems", item.id), {
      status: "ARCHIVED",
      version: item.version + 1,
      updatedAt: serverTimestamp(),
    });
    setMessage("Service archived. Existing quotation snapshots remain unchanged.");
    await load();
  };

  const removeDraft = async (item: CatalogueItem) => {
    if (!db || item.status !== "DRAFT") return;
    await deleteDoc(doc(db, "catalogueItems", item.id));
    setMessage("Draft deleted.");
    await load();
  };

  const updateDraft = <Key extends keyof CatalogueDraft>(key: Key, value: CatalogueDraft[Key]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  if (authLoading || loading) {
    return <main className="page-shell min-h-screen px-4 py-12 text-center text-slate-600">Loading your catalogue…</main>;
  }

  if (!vendor) {
    return (
      <main className="page-shell min-h-screen px-4 py-12">
        <section className="section-shell mx-auto max-w-3xl rounded-[2rem] p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Complete vendor registration first</h1>
          <p className="mt-3 text-slate-600">A service catalogue must belong to a verified vendor organisation.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="section-shell overflow-hidden rounded-[2rem]">
          <div className="bg-gradient-to-r from-[#0B1830] to-[#173E5F] p-8 text-white sm:p-10">
            <p className="type-label text-[#E5C98F]">EventOS Catalogue</p>
            <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">One source of truth for every quotation</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-200 sm:text-base">
              Publish approved packages and rate cards with explicit tax, minimum quantity, inclusions and exclusions. Sent quotations keep an immutable copy even when prices change later.
            </p>
          </div>
        </section>

        {(message || error) && (
          <div className={error ? "alert alert-danger" : "alert alert-success"}>{error || message}</div>
        )}

        <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
          <section className="section-shell rounded-[2rem] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <PackagePlus className="h-6 w-6 text-[#0F6456]" />
              <div>
                <p className="type-label text-[#0F6456]">{draft.id ? "Edit service" : "New service"}</p>
                <h2 className="mt-1 text-2xl font-semibold text-slate-900">Service and rate card</h2>
              </div>
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">
                Category
                <select value={draft.categoryId} onChange={(event) => updateDraft("categoryId", event.target.value)} className="form-control mt-2">
                  {PILOT_CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  {!PILOT_CATEGORY_OPTIONS.some((option) => option.value === draft.categoryId) && <option value={draft.categoryId}>My registered category</option>}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Price unit
                <select value={draft.priceUnit} onChange={(event) => updateDraft("priceUnit", event.target.value as PriceUnit)} className="form-control mt-2">
                  {PRICE_UNITS.map((unit) => <option key={unit} value={unit}>{unitLabels[unit]}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Service or package title
                <input value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} placeholder="Example: Royal wedding dinner package" className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Description
                <textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} rows={3} placeholder="Describe the scope, style and ideal event use." className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Unit price (₹)
                <input value={draft.unitPrice} onChange={(event) => updateDraft("unitPrice", event.target.value)} inputMode="decimal" placeholder="800.00" className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Minimum quantity
                <input value={draft.minimumQuantity} onChange={(event) => updateDraft("minimumQuantity", event.target.value)} inputMode="decimal" placeholder="100" className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Tax presentation
                <select value={draft.taxMode} onChange={(event) => updateDraft("taxMode", event.target.value as TaxMode)} className="form-control mt-2">
                  <option value="EXCLUSIVE">Tax extra</option>
                  <option value="INCLUSIVE">Tax included</option>
                  <option value="NOT_APPLICABLE">Not applicable</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Tax rate (%)
                <input value={draft.taxRate} disabled={draft.taxMode === "NOT_APPLICABLE"} onChange={(event) => updateDraft("taxRate", event.target.value)} inputMode="decimal" className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Inclusions (one per line)
                <textarea value={draft.inclusions} onChange={(event) => updateDraft("inclusions", event.target.value)} rows={5} placeholder={"Service staff\nSetup\nTransport within city"} className="form-control mt-2" />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Exclusions (one per line)
                <textarea value={draft.exclusions} onChange={(event) => updateDraft("exclusions", event.target.value)} rows={5} placeholder={"Venue charges\nPower backup\nOutstation travel"} className="form-control mt-2" />
              </label>
            </div>

            <div className="mt-6 rounded-2xl border border-[#E4D3AF] bg-[#FFF9EC] p-4">
              <p className="text-sm font-semibold text-[#77571D]">Publication readiness</p>
              {readinessErrors.length ? (
                <ul className="mt-2 space-y-1 text-sm text-[#87682D]">
                  {readinessErrors.map((item) => <li key={item}>• {item}</li>)}
                </ul>
              ) : (
                <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Ready to publish</p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" disabled={saving} onClick={() => void save(false)} className="btn btn-outline btn-md">Save draft</button>
              <button type="button" disabled={saving || readinessErrors.length > 0} onClick={() => void save(true)} className="btn btn-primary btn-md">
                {saving ? "Saving…" : "Publish service"}
              </button>
              {draft.id && <button type="button" onClick={() => setDraft({ ...emptyDraft, categoryId: vendor.primaryCategory || emptyDraft.categoryId })} className="btn btn-ghost btn-md">Cancel edit</button>}
            </div>
          </section>

          <section className="space-y-4">
            <div className="section-shell rounded-[2rem] p-6">
              <p className="type-label text-[#0F6456]">Published catalogue</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">{items.length} services and packages</h2>
              <p className="mt-2 text-sm text-slate-600">Only published entries can be inserted into a structured quotation.</p>
            </div>
            {items.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-[#D7C8AC] bg-white/70 p-8 text-center text-sm text-slate-600">Create your first rate card to become quotation-ready.</div>
            ) : items.map((item) => (
              <article key={item.id} className="premium-card rounded-[1.75rem] p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className={`badge ${item.status === "PUBLISHED" ? "badge-success" : item.status === "ARCHIVED" ? "badge-inactive" : "badge-warning"}`}>{item.status}</span>
                    <h3 className="mt-3 text-xl font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                  </div>
                  <p className="text-lg font-bold text-[#0B1830]">{formatInr(item.unitPricePaise)} <span className="text-xs font-semibold text-slate-500">/ {unitLabels[item.priceUnit]}</span></p>
                </div>
                <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                  <p><span className="font-semibold text-slate-800">Minimum:</span> {milliToQuantity(item.minimumQuantityMilli)}</p>
                  <p><span className="font-semibold text-slate-800">Tax:</span> {item.taxMode.replaceAll("_", " ").toLowerCase()} {item.taxRateBps ? `· ${item.taxRateBps / 100}%` : ""}</p>
                  <p><span className="font-semibold text-slate-800">Includes:</span> {item.inclusions.join(", ")}</p>
                  <p><span className="font-semibold text-slate-800">Excludes:</span> {item.exclusions.join(", ")}</p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setDraft(toDraft(item)); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="btn btn-outline btn-sm"><Pencil className="h-4 w-4" /> Edit</button>
                  {item.status !== "ARCHIVED" && <button type="button" onClick={() => void archive(item)} className="btn btn-ghost btn-sm"><Archive className="h-4 w-4" /> Archive</button>}
                  {item.status === "DRAFT" && <button type="button" onClick={() => void removeDraft(item)} className="btn btn-ghost btn-sm text-rose-700"><Trash2 className="h-4 w-4" /> Delete draft</button>}
                </div>
              </article>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
