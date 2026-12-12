"use client";

import { useState } from "react";
import { formatMultiple } from "@/audit/checks/price-outlier";
import type { Finding, FindingKind, LineItem } from "@/audit/types";
import type { CrossCheck } from "@/cross-check/cross-check";
import { formatCents, formatDate } from "@/lib/format";
import styles from "./ledger.module.css";

/** What the ledger needs to know about a Bill, whether a sample or an upload. */
export type LedgerBill = Readonly<{
  provider: string;
  patient?: string;
  accountNumber?: string;
  /** ISO date, or empty when the Bill does not print one. */
  billDate: string;
  lineItems: readonly LineItem[];
}>;

type LedgerProps = Readonly<{
  bill: LedgerBill;
  findings: readonly Finding[];
  /** Multiple of the Medicare rate per Line Item id, where a rate exists. */
  multiples: Readonly<Record<string, number>>;
  /** Cross-Check outcome per Finding position, once known. "pending" while it is being fetched. */
  crossChecks?: Readonly<Record<number, CrossCheck | "pending">>;
  /** Positions of the Findings the patient chose to contest. Omit both to show Findings without choices. */
  selected?: ReadonlySet<number>;
  onToggle?: (index: number) => void;
}>;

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

const inQuestionFor = (findings: readonly Finding[], kind: FindingKind) =>
  sumCents(findings.filter((finding) => finding.kind === kind).map((finding) => finding.amountInQuestionCents));

const TOTAL_LABEL = { error: "Errors to correct", negotiable: "Open to negotiation" } as const;
const KINDS: readonly FindingKind[] = ["error", "negotiable"];

/** An Error outranks a Negotiable Finding when a row carries both. */
const rowKind = (marks: readonly number[], findings: readonly Finding[]): FindingKind | undefined => {
  const kinds = marks.map((index) => findings[index].kind);
  return kinds.includes("error") ? "error" : kinds[0];
};

function CrossCheckLine({ check }: Readonly<{ check: CrossCheck | "pending" }>) {
  if (check === "pending") return <p className={styles.crossCheck}>Cross-checking the rate with a live source…</p>;

  const source = check.source && (
    <a href={check.source.indexUrl} target="_blank" rel="noreferrer noopener">
      {check.source.name}
    </a>
  );
  if (check.status === "unavailable") {
    return (
      <p className={styles.crossCheck} data-status="unavailable">
        <span className={styles.evidenceLabel}>Cross-check</span> Not confirmed. {check.reason}
        {source && <> Source tried: {source}, found live through Wellknown.</>}
      </p>
    );
  }
  return (
    <p className={styles.crossCheck} data-status={check.status}>
      <span className={styles.evidenceLabel}>Cross-check</span>{" "}
      {check.status === "confirmed" ? "Confirmed" : "Not confirmed: the live source disagrees"}. {source}, found live through
      Wellknown, gives {formatCents(check.liveRateCents)}
      {check.release && <> (release {check.release})</>}.
    </p>
  );
}

export function Ledger({ bill, findings, multiples, crossChecks, selected, onToggle }: LedgerProps) {
  // Which Finding the patient is pointing at, by hover or keyboard focus, so its rows and note light up together.
  const [active, setActive] = useState<number | undefined>();
  const point = (index: number | undefined) => ({
    onMouseEnter: () => setActive(index),
    onMouseLeave: () => setActive(undefined),
    onFocus: () => setActive(index),
    onBlur: () => setActive(undefined),
  });
  const linkState = (indexes: readonly number[]) =>
    active === undefined ? undefined : indexes.includes(active) ? "active" : "dimmed";

  const billTotal = sumCents(bill.lineItems.map((lineItem) => lineItem.amountCents));

  return (
    <section className={styles.sheet} aria-labelledby="bill-heading">
      <header className={styles.letterhead}>
        <div>
          <p className={styles.eyebrow}>Itemized bill</p>
          <h2 id="bill-heading" className={styles.provider}>
            {bill.provider || "Provider not stated"}
          </h2>
        </div>
        <dl className={styles.meta}>
          {bill.patient && (
            <div>
              <dt>Patient</dt>
              <dd>{bill.patient}</dd>
            </div>
          )}
          {bill.accountNumber && (
            <div>
              <dt>Account</dt>
              <dd className={styles.data}>{bill.accountNumber}</dd>
            </div>
          )}
          {bill.billDate && (
            <div>
              <dt>Bill date</dt>
              <dd>{formatDate(bill.billDate)}</dd>
            </div>
          )}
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
                <th scope="col" className={styles.numeric}>
                  <abbr title="Charge per unit as a multiple of the Medicare rate">× Medicare</abbr>
                </th>
                <th scope="col">
                  <span className={styles.srOnly}>Findings</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {bill.lineItems.map((lineItem) => {
                const marks = findingIndexesFor(lineItem, findings);
                const kind = rowKind(marks, findings);
                const multiple = multiples[lineItem.id];
                return (
                  <tr key={lineItem.id} data-kind={kind} data-link={linkState(marks)} {...point(marks[0])}>
                    <td className={styles.data}>{formatDate(lineItem.serviceDate)}</td>
                    <td className={styles.data}>
                      {lineItem.code}
                      {lineItem.modifiers.length > 0 && <span className={styles.modifiers}> {lineItem.modifiers.join(" ")}</span>}
                    </td>
                    <td>{lineItem.label}</td>
                    <td className={`${styles.data} ${styles.numeric}`}>{lineItem.units}</td>
                    <td className={`${styles.data} ${styles.numeric}`}>{formatCents(lineItem.amountCents)}</td>
                    <td className={`${styles.data} ${styles.numeric} ${styles.multiple}`}>
                      {multiple === undefined ? (
                        <>
                          <span aria-hidden="true">–</span>
                          <span className={styles.srOnly}>No Medicare rate</span>
                        </>
                      ) : (
                        formatMultiple(multiple)
                      )}
                    </td>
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
                <td colSpan={2} />
              </tr>
              {KINDS.filter((kind) => inQuestionFor(findings, kind) > 0).map((kind) => (
                <tr key={kind} className={styles.inQuestion} data-kind={kind}>
                  <th scope="row" colSpan={4}>
                    {TOTAL_LABEL[kind]}
                  </th>
                  <td className={`${styles.data} ${styles.numeric}`}>{formatCents(inQuestionFor(findings, kind))}</td>
                  <td colSpan={2} />
                </tr>
              ))}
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
                <li
                  key={noteId(index)}
                  id={noteId(index)}
                  className={styles.note}
                  data-kind={finding.kind}
                  data-link={linkState([index])}
                  {...point(index)}
                >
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
                  {crossChecks?.[index] && <CrossCheckLine check={crossChecks[index]} />}
                  <p className={styles.noteAmount}>
                    <span className={styles.data}>{formatCents(finding.amountInQuestionCents)}</span> in question
                  </p>
                  {onToggle && (
                    <label className={styles.contest}>
                      <input type="checkbox" checked={selected?.has(index) ?? false} onChange={() => onToggle(index)} />
                      Contest this
                    </label>
                  )}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </section>
  );
}
