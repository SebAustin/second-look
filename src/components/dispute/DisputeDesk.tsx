"use client";

import { useEffect, useState } from "react";
import type { Finding } from "@/audit/types";
import { Ledger, type LedgerBill } from "@/components/ledger/Ledger";
import type { CrossCheck } from "@/cross-check/cross-check";
import type { DraftedLetter } from "@/letter/draft-letter";
import type { Envelope } from "@/lib/api-envelope";
import styles from "./dispute.module.css";

type Props = Readonly<{
  bill: LedgerBill;
  findings: readonly Finding[];
  multiples: Readonly<Record<string, number>>;
}>;

type LetterState =
  | { status: "none" }
  | { status: "drafting" }
  | { status: "failed"; message: string }
  | { status: "drafted"; text: string; wording: DraftedLetter["wording"]; hasCopied: boolean };

async function requestLetter(bill: LedgerBill, findings: readonly Finding[]): Promise<DraftedLetter> {
  let envelope: Envelope<DraftedLetter>;
  try {
    const response = await fetch("/api/letters/draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: bill.provider,
        accountNumber: bill.accountNumber ?? "",
        billDate: bill.billDate,
        findings,
      }),
    });
    envelope = await response.json();
  } catch {
    throw new Error("The request did not reach the server. No letter was drafted.");
  }
  if (!envelope.success) throw new Error(envelope.error);
  return envelope.data;
}

type CrossChecks = Readonly<Record<number, CrossCheck | "pending">>;

/** One query per Negotiable Finding: just its code and date. */
const crossCheckQueries = (bill: LedgerBill, findings: readonly Finding[]) =>
  findings.flatMap((finding, index) => {
    const lineItem = bill.lineItems.find((candidate) => candidate.id === finding.lineItemIds[0]);
    return finding.kind === "negotiable" && lineItem ? [{ id: String(index), code: lineItem.code, serviceDate: lineItem.serviceDate }] : [];
  });

async function fetchCrossChecks(queries: ReturnType<typeof crossCheckQueries>): Promise<CrossChecks> {
  const failed = (reason: string): CrossChecks => Object.fromEntries(queries.map((query) => [Number(query.id), { status: "unavailable", reason }]));
  try {
    const response = await fetch("/api/bills/cross-check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(queries),
    });
    const envelope: Envelope<Record<string, CrossCheck>> = await response.json();
    if (!envelope.success) return failed(envelope.error);
    return { ...failed("The live source was not asked about this code."), ...Object.fromEntries(Object.entries(envelope.data).map(([id, check]) => [Number(id), check])) };
  } catch {
    return failed("The cross-check request did not reach the server.");
  }
}

function download(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "dispute-letter.txt" });
  link.click();
  URL.revokeObjectURL(url);
}

/** The audited ledger plus the patient's choice of Findings to contest and the letter drafted from them. */
export function DisputeDesk({ bill, findings, multiples }: Props) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [letter, setLetter] = useState<LetterState>({ status: "none" });
  const [crossCheckResults, setCrossCheckResults] = useState<CrossChecks | undefined>();

  // A stable key, so the Cross-Check runs once per set of Negotiable Findings rather than once per render.
  const queryKey = JSON.stringify(crossCheckQueries(bill, findings));

  // The Cross-Check talks to a live third-party source, so it runs after the Findings are already on screen.
  useEffect(() => {
    const queries: ReturnType<typeof crossCheckQueries> = JSON.parse(queryKey);
    if (queries.length === 0) return;
    let isCurrent = true;
    fetchCrossChecks(queries).then((result) => {
      if (isCurrent) setCrossCheckResults(result);
    });
    return () => {
      isCurrent = false;
    };
  }, [queryKey]);

  const crossChecks: CrossChecks =
    crossCheckResults ??
    Object.fromEntries(crossCheckQueries(bill, findings).map((query) => [Number(query.id), "pending" as const]));

  const toggle = (index: number) => {
    const next = new Set(selected);
    if (!next.delete(index)) next.add(index);
    setSelected(next);
  };

  async function handleDraft() {
    setLetter({ status: "drafting" });
    try {
      const chosen = findings.filter((_, index) => selected.has(index));
      const drafted = await requestLetter(bill, chosen);
      setLetter({ status: "drafted", text: drafted.letter, wording: drafted.wording, hasCopied: false });
    } catch (error) {
      setLetter({ status: "failed", message: error instanceof Error ? error.message : "Something went wrong." });
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setLetter((current) => (current.status === "drafted" ? { ...current, hasCopied: true } : current));
    } catch {
      setLetter({ status: "failed", message: "Copying was blocked by the browser. Select the text and copy it by hand." });
    }
  }

  return (
    <div className={styles.desk}>
      <Ledger bill={bill} findings={findings} multiples={multiples} crossChecks={crossChecks} selected={selected} onToggle={toggle} />

      {findings.length > 0 && (
        <section className={styles.sheet} aria-labelledby="letter-heading">
          <h2 id="letter-heading" className={styles.heading}>
            Dispute Letter
          </h2>
          <p className={styles.note}>
            Tick the Findings you want to contest, then draft a letter from them. You can edit it, copy it or download
            it. Sending it is left to you, because Second Look cannot send anything.
          </p>
          <button type="button" className={styles.button} disabled={selected.size === 0 || letter.status === "drafting"} onClick={handleDraft}>
            {letter.status === "drafting"
              ? "Drafting…"
              : selected.size === 0
                ? "Tick a Finding to contest"
                : `Draft a letter for ${selected.size} ${selected.size === 1 ? "Finding" : "Findings"}`}
          </button>

          <div aria-live="polite">
            {letter.status === "failed" && (
              <p role="alert" className={styles.failure}>
                {letter.message}
              </p>
            )}
            {letter.status === "drafted" && (
              <div className={styles.letter}>
                <label htmlFor="letter-text" className={styles.letterLabel}>
                  Your draft. Fill in the bracketed parts and change anything you like.
                </label>
                <div className={styles.page}>
                  <textarea
                    id="letter-text"
                    className={styles.text}
                    rows={Math.max(24, letter.text.split("\n").length + 4)}
                    value={letter.text}
                    spellCheck
                    onChange={(event) => setLetter({ ...letter, text: event.target.value, hasCopied: false })}
                  />
                </div>
                {/* A textarea prints only what is scrolled into view, so printing uses this copy instead. */}
                <div className={styles.printOnly} data-print-letter>
                  {letter.text}
                </div>
                <div className={styles.actions}>
                  <button type="button" className={styles.button} onClick={() => handleCopy(letter.text)}>
                    {letter.hasCopied ? "Copied" : "Copy"}
                  </button>
                  <button type="button" className={styles.linkButton} onClick={() => download(letter.text)}>
                    Download as text
                  </button>
                  <button type="button" className={styles.linkButton} onClick={() => window.print()}>
                    Print
                  </button>
                </div>
                <p className={styles.note}>
                  {letter.wording === "model"
                    ? "Worded by a language model from the Findings you ticked, then checked to contain only their facts and amounts."
                    : "This is the standard wording, built directly from the Findings you ticked."}{" "}
                  Not legal advice.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
