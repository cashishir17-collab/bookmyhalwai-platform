import QuotationStudio from "@/components/vendor/QuotationStudio";

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ enquiryId?: string }>;
}) {
  const { enquiryId } = await searchParams;
  return <QuotationStudio enquiryId={enquiryId || ""} />;
}
