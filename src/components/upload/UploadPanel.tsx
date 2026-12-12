"use client";

import { useEffect, useState } from "react";
import type { AuditResult } from "@/app/api/bills/audit/route";
import type { OpenEvent } from "@/app/api/bills/open/route";
import type { BillReading } from "@/bill-reader/schema";
import { DisputeDesk } from "@/components/dispute/DisputeDesk";
import type { Envelope } from "@/lib/api-envelope";
import type { OpenedBill, SandboxReceipt, SandboxStage } from "@/sandbox/open-bill";
import { LineItemsEditor } from "./LineItemsEditor";
import { draftsFromReading, lineItemsFromDrafts, type LineItemDraft } from "./line-item-drafts";
import styles from "./upload.module.css";

type Reviewing = { receipt: SandboxReceipt; reading: BillReading; drafts: readonly LineItemDraft[] };

type State =
  | { step: "idle" }
  | { step: "working"; stage: Stage; startedAt: number }
  | { step: "failed"; message: string }
  | ({ step: "reviewing"; problem?: string; isAuditing: boolean } & Reviewing)
  | ({ step: "audited"; result: AuditResult } & Reviewing);

/** The sandbox's own stages, then the model reading the text. */
type Stage = SandboxStage | "lineItems";

const STAGES: readonly { id: Stage; label: string }[] = [
  { id: "starting", label: "Starting a throwaway machine. This is the slow part, about 40 seconds." },
  { id: "copying", label: "Copying your file onto it" },
  { id: "reading", label: "Reading the text, with networking off" },
  { id: "destroying", label: "Destroying the machine" },
  { id: "lineItems", label: "Turning the text into Line Items" },
];

/** Opens the Bill, reporting each sandbox stage as the server announces it. */
async function openBill(file: File, onStage: (stage: SandboxStage) => void): Promise<OpenedBill> {
  const body = new FormData();
  body.set("bill", file);
  let response: Response;
  try {
    response = await fetch("/api/bills/open", { method: "POST", body });
  } catch {
    throw new Error("The upload did not reach the server. Nothing was audited.");
  }

  // Refusals before the sandbox starts (wrong type, too large, rate limit) come back as plain JSON.
  if (!response.headers.get("content-type")?.includes("ndjson") || !response.body) {
    const envelope: Envelope<OpenedBill> = await response.json();
    if (!envelope.success) throw new Error(envelope.error);
    return envelope.data;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffered += value ?? "";
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines.filter(Boolean)) {
      const event: OpenEvent = JSON.parse(line);
      if ("stage" in event) onStage(event.stage);
      else if (event.result.success) return event.result.data;
      else throw new Error(event.result.error);
    }
    if (done) throw new Error("The connection closed before the Bill was opened. Nothing was audited.");
  }
}

function Progress({ stage, startedAt }: Readonly<{ stage: Stage; startedAt: number }>) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const current = STAGES.findIndex((candidate) => candidate.id === stage);
  return (
    <div className={styles.progress}>
      <ol className={styles.stages}>
        {STAGES.map((candidate, index) => (
          <li key={candidate.id} data-state={index < current ? "done" : index === current ? "current" : "pending"}>
            <span className={styles.srOnly}>{index < current ? "Done: " : index === current ? "In progress: " : "Waiting: "}</span>
            {candidate.label}
          </li>
        ))}
      </ol>
      <p className={styles.elapsed} aria-hidden="true">
        {seconds}s
      </p>
    </div>
  );
}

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
      const startedAt = Date.now();
      setState({ step: "working", stage: "starting", startedAt });
      const opened = await openBill(file, (stage) => setState({ step: "working", stage, startedAt }));
      if (opened.text.trim() === "") {
        setState({ step: "failed", message: "No text could be read from this PDF. It may be a scan; reading scans is not built yet." });
        return;
      }

      setState({ step: "working", stage: "lineItems", startedAt });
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
          Your file is opened on a throwaway machine instead of our server, and that machine is destroyed as soon as
          the text is out. We do not store anything from it.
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
        <p className={styles.sample}>
          No Bill to hand?{" "}
          <a href="/sample-bill.pdf" download>
            Download a sample Bill (PDF)
          </a>{" "}
          and upload it. It is invented, and has one of each kind of Finding.
        </p>
        <div aria-live="polite" className={styles.status}>
          {state.step === "working" && <Progress stage={state.stage} startedAt={state.startedAt} />}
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
            These are the Line Items read from your Bill. Compare them with the paper and correct anything misread, because
            the Checks run on exactly what you confirm here.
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
