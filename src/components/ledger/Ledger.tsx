import type { Finding, LineItem } from "@/audit/types";
import { formatCents, formatDate } from "@/lib/format";
import type { SampleBill } from "@/samples/sample-bills";
import styles from "./ledger.module.css";

type LedgerProps = Readonly<{ bill: SampleBill; findings: readonly Finding[] }>;

const KIND_LABEL = { error: "Error", negotiable: "Negotiable" } as const;

const CHECK_TITLE = {
  duplicate: "Billed more than once",
  unbundling: "Should be one charge",
  "price-outlier": "Far above the Medicare rate",
  "quantity-anomaly": "More units than allowed",
} as const;

const noteId = (index: number) => `finding-${index + 1}`;

/** Which Findings (by position) touch a given Line Item. */
const findingIndexesFor = (lineItem: LineItem, findings: readonly Finding[]): number[] =>
  findings.flatMap((finding, index) => (finding.lineItemIds.includes(lineItem.id) ? [index] : []));

const sumCents = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);

export function Ledger({ bill, findings }: LedgerProps) {
  const billTotal = sumCents(bill.lineItems.map((lineItem) => lineItem.amountCents));
  const inQuestion = sumCents(findings.map((finding) => finding.amountInQuestionCents));

  return (
    <section className={styles.sheet} aria-labelledby="bill-heading">
      <header className={styles.letterhead}>
        <div>
          <p className={styles.eyebrow}>Itemized bill</p>
          <h2 id="bill-heading" className={styles.provider}>
            {bill.provider}
          </h2>
        </div>
        <dl className={styles.meta}>
          <div>
            <dt>Patient</dt>
            <dd>{bill.patient}</dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd className={styles.data}>{bill.accountNumber}</dd>
          </div>
          <div>
            <dt>Statement</dt>
            <dd>{formatDate(bill.statementDate)}</dd>
          </div>
        </dl>
      </header>

      <div className={styles.body}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <caption className={styles.srOnly}>Line Items on this Bill, with any Findings marked</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Code</th>
                <th scope="col">Service</th>
                <th scope="col" className={styles.numeric}>
                  Units
                </th>
                <th scope="col" className={styles.numeric}>
                  Amount
                </th>
                <th scope="col">
                  <span className={styles.srOnly}>Findings</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {bill.lineItems.map((lineItem) => {
                const marks = findingIndexesFor(lineItem, findings);
                const kind = marks.length > 0 ? findings[marks[0]].kind : undefined;
                return (
                  <tr key={lineItem.id} data-kind={kind}>
                    <td className={styles.data}>{formatDate(lineItem.serviceDate)}</td>
                    <td className={styles.data}>
                      {lineItem.code}
                      {lineItem.modifiers.length > 0 && <span className={styles.modifiers}> {lineItem.modifiers.join(" ")}</span>}
                    </td>
                    <td>{lineItem.label}</td>
                    <td className={`${styles.data} ${styles.numeric}`}>{lineItem.units}</td>
                    <td className={`${styles.data} ${styles.numeric}`}>{formatCents(lineItem.amountCents)}</td>
                    <td className={styles.marks}>
                      {marks.map((index) => (
                        <a key={index} href={`#${noteId(index)}`} className={styles.mark} data-kind={findings[index].kind}>
                          <span className={styles.srOnly}>
                            {KIND_LABEL[findings[index].kind]}, see note
                          </span>{" "}
                          {index + 1}
                        </a>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={4}>
                  Total billed
                </th>
                <td className={`${styles.data} ${styles.numeric}`}>{formatCents(billTotal)}</td>
                <td />
              </tr>
              {findings.length > 0 && (
                <tr className={styles.inQuestion}>
                  <th scope="row" colSpan={4}>
                    In question
                  </th>
                  <td className={`${styles.data} ${styles.numeric}`}>{formatCents(inQuestion)}</td>
                  <td />
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        <aside className={styles.margin} aria-label="Findings">
          {findings.length === 0 ? (
            <p className={styles.clear}>
              <span aria-hidden="true">✓</span> Checked. Nothing on this Bill failed a Check.
            </p>
          ) : (
            <ol className={styles.notes}>
              {findings.map((finding, index) => (
                <li key={noteId(index)} id={noteId(index)} className={styles.note} data-kind={finding.kind}>
                  <p className={styles.noteHead}>
                    <span className={styles.mark} data-kind={finding.kind} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.kind}>{KIND_LABEL[finding.kind]}</span>
                  </p>
                  <h3 className={styles.noteTitle}>{CHECK_TITLE[finding.check]}</h3>
                  <p className={styles.evidence}>
                    <span className={styles.evidenceLabel}>Evidence</span> {finding.evidence.summary}
                  </p>
                  <p className={styles.noteAmount}>
                    <span className={styles.data}>{formatCents(finding.amountInQuestionCents)}</span> in question
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </section>
  );
}
