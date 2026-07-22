import type { Metadata } from "next";
import CatererMarketplace from "@/components/customer/CatererMarketplace";

export const metadata: Metadata = {
  title: "Find Verified Caterers | BookMyHalwai",
  description: "Browse approved catering vendors in the BookMyHalwai wedding and event marketplace.",
};

export default function CaterersPage() {
  return <CatererMarketplace />;
}
