import Link from "next/link";
import Image from "next/image";
import { getVendorCategoryName } from "@/lib/vendorCategories";
import type { MarketplaceVendor } from "@/lib/vendorRecords";

interface VendorCardProps {
  vendor: MarketplaceVendor;
}

export default function VendorCard({ vendor }: VendorCardProps) {
  const imageSrc = vendor.portfolioImages[0] || "/images/home/hero-luxury.jpg";
  const displayCategory = getVendorCategoryName(vendor.primaryCategory);

  return (
    <article className="premium-card group overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-1">
      <div className="relative h-56 overflow-hidden border-b border-slate-200">
        <Image
          src={imageSrc}
          alt={`${vendor.businessName} in ${vendor.city}`}
          fill
          className="object-cover transition duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#081427]/88 via-[#081427]/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-5 pb-4">
          <div className="rounded-2xl border border-[rgba(255,255,255,0.18)] bg-[rgba(8,20,39,0.78)] px-3 py-2 text-white backdrop-blur-sm">
            <p className="text-xs uppercase tracking-[0.16em] text-[rgba(255,255,255,0.86)]">Category</p>
            <p className="mt-1 text-sm font-semibold">{displayCategory}</p>
          </div>
          <div className="rounded-full bg-[#F5E7C8] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B1830] shadow-sm">
            {vendor.city || "City"}
          </div>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">{vendor.businessName}</h2>
              <p className="text-sm text-slate-500">{vendor.state || "State not listed"}</p>
            </div>
            <div className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
              Verified
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="rounded-full bg-slate-100 px-3 py-1">{vendor.serviceTypes.length} services</span>
            <span className="rounded-full bg-slate-100 px-3 py-1">₹{vendor.startingPrice || 0} onwards</span>
            <span className="rounded-full bg-[#F5F3FF] px-3 py-1 text-[#0F172A]">{vendor.publicationStatus}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {vendor.serviceTypes.slice(0, 4).map((service) => (
            <span key={service} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">
              {service}
            </span>
          ))}
        </div>

        <div className="pt-4">
          <Link
            href={`/vendors/${vendor.id}`}
            className="inline-flex w-full items-center justify-center rounded-2xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white transition duration-300 hover:bg-[#1E293B]"
          >
            View Profile
          </Link>
        </div>
      </div>
    </article>
  );
}
