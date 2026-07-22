"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import BookingSidebar from "@/components/BookingSidebar";
import { db } from "@/lib/firebase";
import { getVendorCategoryName } from "@/lib/vendorCategories";
import { isPublicVendor, mapVendorDocumentToMarketplaceVendor, type MarketplaceVendor } from "@/lib/vendorRecords";

export default function VendorDetailsPage() {
  const params = useParams<{ id: string }>();
  const [vendor, setVendor] = useState<MarketplaceVendor | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadVendor = async () => {
      if (!db || !params?.id) {
        setIsLoading(false);
        return;
      }

      const vendorSnapshot = await getDoc(doc(db, "vendors", params.id));
      if (!vendorSnapshot.exists()) {
        setVendor(null);
        setIsLoading(false);
        return;
      }

      const mappedVendor = mapVendorDocumentToMarketplaceVendor(vendorSnapshot.id, vendorSnapshot.data());
      setVendor(isPublicVendor(mappedVendor) ? mappedVendor : null);
      setIsLoading(false);
    };

    void loadVendor();
  }, [params?.id]);

  if (isLoading) {
    return (
      <main className="page-shell min-h-screen px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="section-shell rounded-[2rem] p-8 text-center">
            <p className="text-lg font-semibold text-slate-900">Loading vendor profile...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!vendor) {
    return (
      <main className="page-shell min-h-screen px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="section-shell rounded-[2rem] p-8 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Vendor profile not available</h1>
            <p className="mt-2 text-sm text-slate-600">This vendor is either not found or not yet publicly published.</p>
            <Link href="/vendors" className="mt-4 inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
              Back to marketplace
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="section-shell rounded-[2rem] p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3">
              <p className="text-sm uppercase tracking-[0.24em] text-[#0F172A]">Verified vendor profile</p>
              <h1 className="text-3xl font-semibold text-slate-900 sm:text-4xl">{vendor.businessName}</h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{vendor.verificationStatus}</span>
                <span>{getVendorCategoryName(vendor.primaryCategory)}</span>
                <span>{vendor.city}</span>
                <span>{vendor.state}</span>
                <span>₹{vendor.startingPrice || 0} onwards</span>
              </div>
            </div>
            <Link
              href="/vendors"
              className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0F172A]"
            >
              Back to Marketplace
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr]">
          <div className="space-y-8">
            <section className="section-shell rounded-[2rem] p-6">
              <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
                <h2 className="text-xl font-semibold text-slate-900">About</h2>
                <p className="mt-4 text-sm leading-7 text-slate-600">
                  {vendor.description || `${vendor.businessName} offers reliable wedding and event services with verified documentation and marketplace approval.`}
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                    <p className="font-semibold text-slate-900">Years of experience</p>
                    <p className="mt-2">{vendor.yearsOfExperience || 0} years</p>
                  </div>
                  <div className="rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                    <p className="font-semibold text-slate-900">Service areas</p>
                    <p className="mt-2">{vendor.serviceLocations.join(", ") || vendor.city}</p>
                  </div>
                  <div className="rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                    <p className="font-semibold text-slate-900">Primary category</p>
                    <p className="mt-2">{getVendorCategoryName(vendor.primaryCategory)}</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="section-shell rounded-[2rem] p-6">
              <h2 className="text-xl font-semibold text-slate-900">Services</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {vendor.serviceTypes.length > 0 ? (
                  vendor.serviceTypes.map((service) => (
                    <span key={service} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">
                      {service}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">No specific service tags added.</span>
                )}
              </div>
            </section>
          </div>

          <div className="lg:sticky lg:top-8">
            <BookingSidebar catererId={vendor.id} />
          </div>
        </div>
      </div>
    </main>
  );
}
