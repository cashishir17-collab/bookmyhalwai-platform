"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { Search } from "lucide-react";
import { db } from "@/lib/firebase";
import { vendorCategories } from "@/lib/vendorCategories";
import { isPublicVendor, mapVendorDocumentToMarketplaceVendor, type MarketplaceVendor } from "@/lib/vendorRecords";
import VendorCard from "@/components/marketplace/VendorCard";

interface VendorMarketplaceProps {
  initialCategory?: string;
}

const verificationOptions = ["All", "Approved", "Verified"] as const;
const ratingOptions = ["Any", "4.5+", "4.0+", "3.5+"] as const;

function toCategoryLabel(slug: string) {
  return vendorCategories.find((item) => item.slug === slug)?.displayName || slug;
}

export default function VendorMarketplace({ initialCategory = "" }: VendorMarketplaceProps) {
  const [vendors, setVendors] = useState<MarketplaceVendor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedState, setSelectedState] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedVerification, setSelectedVerification] = useState<(typeof verificationOptions)[number]>("All");
  const [selectedRating, setSelectedRating] = useState<(typeof ratingOptions)[number]>("Any");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  useEffect(() => {
    const loadVendors = async () => {
      if (!db) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const snapshot = await getDocs(collection(db, "vendors"));
      const rows = snapshot.docs.map((docSnapshot) => mapVendorDocumentToMarketplaceVendor(docSnapshot.id, docSnapshot.data()));
      const publicRows = rows.filter(isPublicVendor);
      setVendors(publicRows);
      setIsLoading(false);
    };

    void loadVendors();
  }, []);

  const stateOptions = useMemo(() => Array.from(new Set(vendors.map((vendor) => vendor.state).filter(Boolean))).sort((left, right) => left.localeCompare(right)), [vendors]);

  const cityOptions = useMemo(() => {
    const rows = selectedState ? vendors.filter((vendor) => vendor.state === selectedState) : vendors;
    return Array.from(new Set(rows.map((vendor) => vendor.city).filter(Boolean))).sort((left, right) => left.localeCompare(right));
  }, [vendors, selectedState]);

  const locationOptions = useMemo(() => {
    const rows = selectedCity ? vendors.filter((vendor) => vendor.city === selectedCity) : vendors;
    return Array.from(new Set(rows.flatMap((vendor) => vendor.serviceLocations).filter(Boolean))).sort((left, right) => left.localeCompare(right));
  }, [vendors, selectedCity]);

  const filteredVendors = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return vendors.filter((vendor) => {
      const searchableFields = [
        vendor.businessName,
        vendor.city,
        vendor.state,
        vendor.description,
        toCategoryLabel(vendor.primaryCategory),
        vendor.serviceTypes.join(" "),
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !query || searchableFields.includes(query);
      const matchesCategory = !selectedCategory || vendor.categories.includes(selectedCategory) || vendor.primaryCategory === selectedCategory;
      const matchesState = !selectedState || vendor.state === selectedState;
      const matchesCity = !selectedCity || vendor.city === selectedCity;
      const matchesLocation = !selectedLocation || vendor.serviceLocations.includes(selectedLocation);
      const matchesVerification = selectedVerification === "All" || vendor.verificationStatus === selectedVerification;
      const matchesRating =
        selectedRating === "Any" ||
        (selectedRating === "4.5+" && (vendor.rating || 0) >= 4.5) ||
        (selectedRating === "4.0+" && (vendor.rating || 0) >= 4.0) ||
        (selectedRating === "3.5+" && (vendor.rating || 0) >= 3.5);
      const matchesMinPrice = !minPrice || vendor.startingPrice >= Number(minPrice);
      const matchesMaxPrice = !maxPrice || vendor.startingPrice <= Number(maxPrice);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesState &&
        matchesCity &&
        matchesLocation &&
        matchesVerification &&
        matchesRating &&
        matchesMinPrice &&
        matchesMaxPrice
      );
    });
  }, [vendors, searchTerm, selectedCategory, selectedState, selectedCity, selectedLocation, selectedVerification, selectedRating, minPrice, maxPrice]);

  if (isLoading) {
    return (
      <main className="page-shell min-h-screen px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="section-shell rounded-[2rem] p-8 text-center">
            <p className="text-lg font-semibold text-slate-900">Loading marketplace vendors...</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="section-shell rounded-[2rem] p-7 sm:p-10">
          <p className="type-label text-[#0F6456]">Wedding & Event Marketplace</p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#0B1830] sm:text-5xl">
            Discover verified event-service vendors
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[#3A4D64] sm:text-base">
            Explore approved vendors across categories, cities, and states. Filter by service, location, and pricing to shortlist the right partner.
          </p>

          <div className="mt-7 grid gap-3 rounded-3xl border border-[#DCCDB2] bg-[#FFF8EA] p-4 md:grid-cols-3 xl:grid-cols-4">
            <label className="relative block text-sm font-semibold text-[#1C3350] md:col-span-3 xl:col-span-2">
              Search
              <Search className="pointer-events-none absolute left-3 top-[2.35rem] h-4 w-4 text-[#4B5F76]" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                type="text"
                placeholder="Vendor name, category, city, service"
                className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white pl-9 pr-3 text-sm text-slate-800 shadow-sm"
              />
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Category
              <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                <option value="">All categories</option>
                {vendorCategories.map((category) => (
                  <option key={category.slug} value={category.slug}>{category.displayName}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              State
              <select value={selectedState} onChange={(event) => {
                setSelectedState(event.target.value);
                setSelectedCity("");
                setSelectedLocation("");
              }} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                <option value="">All states</option>
                {stateOptions.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              City
              <select value={selectedCity} onChange={(event) => {
                setSelectedCity(event.target.value);
                setSelectedLocation("");
              }} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                <option value="">All cities</option>
                {cityOptions.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Service location
              <select value={selectedLocation} onChange={(event) => setSelectedLocation(event.target.value)} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                <option value="">All locations</option>
                {locationOptions.map((location) => (
                  <option key={location} value={location}>{location}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Verification
              <select value={selectedVerification} onChange={(event) => setSelectedVerification(event.target.value as (typeof verificationOptions)[number])} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                {verificationOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Rating
              <select value={selectedRating} onChange={(event) => setSelectedRating(event.target.value as (typeof ratingOptions)[number])} className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm">
                {ratingOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Min price
              <input value={minPrice} onChange={(event) => setMinPrice(event.target.value)} type="number" placeholder="0" className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm" />
            </label>

            <label className="block text-sm font-semibold text-[#1C3350]">
              Max price
              <input value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} type="number" placeholder="500000" className="mt-2 h-11 w-full rounded-2xl border border-[#DCCDB2] bg-white px-3 text-sm text-slate-800 shadow-sm" />
            </label>
          </div>

          <div className="mt-5 rounded-2xl border border-[#DCCDB2] bg-white px-4 py-3 text-sm text-[#314960]">
            <p className="font-semibold">{filteredVendors.length} verified vendor{filteredVendors.length === 1 ? "" : "s"} found</p>
          </div>
        </section>

        {filteredVendors.length > 0 ? (
          <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredVendors.map((vendor) => (
              <VendorCard key={vendor.id} vendor={vendor} />
            ))}
          </section>
        ) : (
          <section className="section-shell rounded-[2rem] p-10 text-center">
            <h2 className="text-2xl font-semibold text-[#0B1830]">No vendors match these filters</h2>
            <p className="mt-3 text-sm text-[#3A4D64]">Try broadening your category, location, or price criteria.</p>
          </section>
        )}
      </div>
    </main>
  );
}
