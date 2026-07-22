import type { Metadata } from "next";
import VendorMarketplace from "@/components/marketplace/VendorMarketplace";

export const metadata: Metadata = {
  title: "Find Wedding & Event Vendors | BookMyHalwai",
  description: "Discover approved wedding and event-service vendors across categories, cities, and states.",
};

interface VendorsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function VendorsPage({ searchParams }: VendorsPageProps) {
  const params = await searchParams;
  const category = typeof params.category === "string" ? params.category : "";

  return <VendorMarketplace initialCategory={category} />;
}
