import { notFound } from "next/navigation";
import { BillView } from "@/components/bill-view/BillView";
import { SAMPLE_BILLS } from "@/samples/sample-bills";

type PageProps = Readonly<{ params: Promise<{ billId: string }> }>;

/** Every sample Bill is known at build time, so each page is prerendered. */
export const generateStaticParams = () => SAMPLE_BILLS.map((bill) => ({ billId: bill.id }));

/** The whole page is the Bill, so there is no shared shell to show first; each page is static anyway. */
export const instant = false;

export default async function SampleBillPage({ params }: PageProps) {
  const { billId } = await params;
  const bill = SAMPLE_BILLS.find((sample) => sample.id === billId);
  if (!bill) notFound();

  return <BillView bill={bill} />;
}
