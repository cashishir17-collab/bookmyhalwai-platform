import type { Metadata } from "next";
import PublicQuotation from "@/components/quotation/PublicQuotation";

export const metadata: Metadata = {
  title: "Secure Quotation | BookMyHalwai",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function PublicQuotationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PublicQuotation token={token} />;
}
