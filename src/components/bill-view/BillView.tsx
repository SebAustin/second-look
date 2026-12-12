import Link from "next/link";
import { auditLineItems, medicareMultiple } from "@/audit/audit";
import { DisputeDesk } from "@/components/dispute/DisputeDesk";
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
        <p className={styles.wordmark}>Second Look</p>
        <h1 className={styles.title}>
          Every medical bill deserves a <em>second look.</em>
        </h1>
        <p className={styles.lead}>
          Each line goes through four fixed Checks. Anything marked comes with the evidence that proves it, and you decide
          what to contest.
        </p>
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
        <p className={styles.own}>
          <Link href="/check">Check your own Bill →</Link>
        </p>

        <DisputeDesk key={bill.id} bill={bill} findings={findings} multiples={multiples} />
      </main>

      <footer className={styles.footer}>
        <p>
          Sample bills are invented. Reference Data behind the Checks: Medicare rates from {provenance.rates}; units limits
          from {provenance.unitLimits}; coding pairs from {provenance.codingPairs}.
        </p>
        <p>
          Second Look applies Medicare practitioner coding rules and physician fee schedule rates. Private insurers are not
          bound by them, and a hospital&apos;s own facility charges follow different schedules. It is not legal or medical
          advice.
        </p>
      </footer>
    </div>
  );
}
