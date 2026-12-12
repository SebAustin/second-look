import Link from "next/link";
import { auditLineItems, medicareMultiple } from "@/audit/audit";
import { Colophon } from "@/components/colophon/Colophon";
import { DisputeDesk } from "@/components/dispute/DisputeDesk";
import { HeroBill } from "@/components/hero/HeroBill";
import { getReferenceData } from "@/reference-data/reference-data";
import { SAMPLE_BILLS, type SampleBill } from "@/samples/sample-bills";
import styles from "./bill-view.module.css";

/** The whole page for one Bill: masthead, sample picker, audited ledger. */
export function BillView({ bill }: Readonly<{ bill: SampleBill }>) {
  const { forLineItems, provenance } = getReferenceData();
  const referenceData = forLineItems(bill.lineItems);
  const findings = auditLineItems(bill.lineItems, referenceData);
  const multiples = Object.fromEntries(
    bill.lineItems.flatMap((lineItem) => {
      const multiple = medicareMultiple(lineItem, referenceData);
      return multiple === undefined ? [] : [[lineItem.id, multiple]];
    }),
  );

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <div className={styles.pitch}>
        <p className={styles.wordmark}>Second Look</p>
        <h1 className={styles.title}>
          Every medical bill deserves a <em>second look.</em>
        </h1>
        <p className={styles.lead}>
          Each line goes through four fixed Checks. Anything marked comes with the evidence that proves it, and you decide
          what to contest.
        </p>
        <p className={styles.actions}>
          <Link href="/check" className={styles.primary}>
            Check your own Bill
          </Link>
          <span className={styles.or}>or look at a sample below</span>
        </p>
        </div>
        <HeroBill />
      </header>

      <main className={styles.main}>
        <nav className={styles.samples} aria-label="Sample bills">
          <p className={styles.samplesLabel}>Sample bills</p>
          <ul>
            {SAMPLE_BILLS.map((sample) => (
              <li key={sample.id}>
                <Link href={`/samples/${sample.id}`} aria-current={sample.id === bill.id ? "page" : undefined} scroll={false}>
                  {sample.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <DisputeDesk key={bill.id} bill={bill} findings={findings} multiples={multiples} />
      </main>

      <footer>
        <p className={styles.footer}>Sample bills are invented: the provider, the patient and the charges are not real.</p>
        <Colophon provenance={provenance} />
      </footer>
    </div>
  );
}
