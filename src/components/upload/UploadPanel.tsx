"use client";

import { useState } from "react";
import type { AuditResult } from "@/app/api/bills/audit/route";
import type { BillReading } from "@/bill-reader/schema";
import { DisputeDesk } from "@/components/dispute/DisputeDesk";
import type { Envelope } from "@/lib/api-envelope";
import type { OpenedBill, SandboxReceipt } from "@/sandbox/open-bill";
import { LineItemsEditor } from "./LineItemsEditor";
import { draftsFromReading, lineItemsFromDrafts, type LineItemDraft } from "./line-item-drafts";
import styles from "./upload.module.css";

type Reviewing = { receipt: SandboxReceipt; reading: BillReading; drafts: readonly LineItemDraft[] };

type State =
  | { step: "idle" }
  | { step: "working"; message: string }
  | { step: "failed"; message: string }
  | ({ step: "reviewing"; problem?: string; isAuditing: boolean } & Reviewing)
  | ({ step: "audited"; result: AuditResult } & Reviewing);

const ISOLATION_LABEL = {
  "provider-no-network": "The whole sandbox had no outbound network access.",
  "process-no-network": "The program that read your file ran with no network interface.",
} as const;

const NOT_A_BILL = {
  "summary-bill":
    "This looks like a summary bill with no procedure codes, so there is nothing the Checks can test. Ask the provider for an itemized bill; you are entitled to one.",
  "explanation-of-benefits":
    "This looks like an Explanation of Benefits from an insurer, not a Bill from a provider. Second Look audits the provider's itemized Bill.",
  other: "This does not look like a medical Bill, so it was not audited.",
} as const;

const TIME = new Intl.DateTimeFormat("en-US", { timeStyle: "medium" });

async function post<T>(url: string, init: RequestInit): Promise<T> {
  let envelope: Envelope<T>;
  try {
    envelope = await (await fetch(url, { method: "POST", ...init })).json();
  } catch {
    throw new Error("The request did not reach the server. Nothing was audited.");
  }
  if (!envelope.success) throw new Error(envelope.error);
  return envelope.data;
}

const postJson = <T,>(url: string, body: unknown) =>
  post<T>(url, { headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

function ReceiptView({ receipt }: Readonly<{ receipt: SandboxReceipt }>) {
  return (
    <dl className={styles.receipt} aria-label="Sandbox Receipt">
      <div>
        <dt>Sandbox Receipt</dt>
        <dd>{ISOLATION_LABEL[receipt.networkIsolation]}</dd>
      </div>
      <div>
        <dt>Run by</dt>
        <dd className={styles.data}>Sandcovery · {receipt.provider}</dd>
      </div>
      <div>
        <dt>Created</dt>
        <dd className={styles.data}>{TIME.format(new Date(receipt.createdAt))}</dd>
      </div>
      <div>
        <dt>Destroyed</dt>
        <dd className={styles.data}>{TIME.format(new Date(receipt.destroyedAt))}</dd>
      </div>
    </dl>
  );
}

export function UploadPanel() {
  const [state, setState] = useState<State>({ step: "idle" });

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("bill");
    if (!(file instanceof File) || file.size === 0) {
      setState({ step: "failed", message: "Choose a PDF of your Bill to upload." });
      return;
    }
    try {
      setState({ step: "working", message: "Starting an isolated machine and opening your Bill. This takes up to a minute." });
      const body = new FormData();
      body.set("bill", file);
      const opened = await post<OpenedBill>("/api/bills/open", { body });
      if (opened.text.trim() === "") {
        setState({ step: "failed", message: "No text could be read from this PDF. It may be a scan; reading scans is not built yet." });
        return;
      }

      setState({ step: "working", message: "Reading the Line Items." });
      const reading = await postJson<BillReading>("/api/bills/read", { text: opened.text });
      if (reading.documentKind !== "itemized-bill") {
        setState({ step: "failed", message: NOT_A_BILL[reading.documentKind] });
        return;
      }
      setState({ step: "reviewing", receipt: opened.receipt, reading, drafts: draftsFromReading(reading), isAuditing: false });
    } catch (error) {
      setState({ step: "failed", message: error instanceof Error ? error.message : "Something went wrong." });
    }
  }

  async function handleConfirm(reviewing: Reviewing) {
    setState({ step: "reviewing", ...reviewing, isAuditing: true });
    try {
      const result = await postJson<AuditResult>("/api/bills/audit", lineItemsFromDrafts(reviewing.drafts));
      setState({ step: "audited", ...reviewing, result });
    } catch (error) {
      const problem = error instanceof Error ? error.message : "Something went wrong.";
      setState({ step: "reviewing", ...reviewing, isAuditing: false, problem });
    }
  }

  const isBusy = state.step === "working";

  return (
    <div className={styles.stack}>
      <section className={styles.sheet} aria-labelledby="upload-heading">
        <h2 id="upload-heading" className={styles.heading}>
          1. Open your Bill
        </h2>
        <p className={styles.note}>
          Your file is opened on a throwaway machine, not on our server, and that machine is destroyed as soon as the
          text is out. We keep nothing.
        </p>
        <form onSubmit={handleUpload} className={styles.form}>
          <label className={styles.label} htmlFor="bill">
            Itemized Bill (PDF, up to 10 MB)
          </label>
          <input id="bill" name="bill" type="file" accept="application/pdf,.pdf" required className={styles.file} />
          <button type="submit" className={styles.button} disabled={isBusy}>
            {isBusy ? "Working…" : "Open in a sandbox"}
          </button>
        </form>
        <div aria-live="polite" className={styles.status}>
          {state.step === "working" && <p className={styles.waiting}>{state.message}</p>}
          {state.step === "failed" && (
            <p role="alert" className={styles.failure}>
              {state.message}
            </p>
          )}
          {(state.step === "reviewing" || state.step === "audited") && <ReceiptView receipt={state.receipt} />}
        </div>
      </section>

      {state.step === "reviewing" && (
        <section className={styles.sheet} aria-labelledby="review-heading">
          <h2 id="review-heading" className={styles.heading}>
            2. Check what was read
          </h2>
          <p className={styles.note}>
            These are the Line Items read from your Bill. Compare them with the paper and correct anything misread: the
            Checks run on exactly what you confirm here.
          </p>
          <LineItemsEditor drafts={state.drafts} onChange={(drafts) => setState({ ...state, drafts, problem: undefined })} />
          {state.problem && (
            <p role="alert" className={styles.failure}>
              {state.problem}
            </p>
          )}
          <button
            type="button"
            className={styles.button}
            disabled={state.isAuditing || state.drafts.length === 0}
            onClick={() => handleConfirm({ receipt: state.receipt, reading: state.reading, drafts: state.drafts })}
          >
            {state.isAuditing ? "Running the Checks…" : "These are right. Run the Checks"}
          </button>
        </section>
      )}

      {state.step === "audited" && (
        <section aria-labelledby="result-heading" className={styles.stack}>
          <h2 id="result-heading" className={styles.resultHeading}>
            3. Your Bill, checked
          </h2>
          <DisputeDesk
            bill={{
              provider: state.reading.provider,
              accountNumber: state.reading.accountNumber,
              billDate: /^\d{4}-\d{2}-\d{2}$/.test(state.reading.billDate) ? state.reading.billDate : "",
              lineItems: lineItemsFromDrafts(state.drafts),
            }}
            findings={state.result.findings}
            multiples={state.result.multiples}
          />
          <p className={styles.note}>
            Checked against Medicare practitioner rules and physician fee schedule rates, which private insurers are not
            bound by. The sources of the Reference Data are listed on the home page.
          </p>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setState({ step: "reviewing", receipt: state.receipt, reading: state.reading, drafts: state.drafts, isAuditing: false })}
          >
            ← Correct the Line Items
          </button>
        </section>
      )}
    </div>
  );
}
