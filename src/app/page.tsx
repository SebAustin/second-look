import { BillView } from "@/components/bill-view/BillView";
import { DEFAULT_SAMPLE_BILL } from "@/samples/sample-bills";

export default function Page() {
  return <BillView bill={DEFAULT_SAMPLE_BILL} />;
}
