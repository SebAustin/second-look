"use client";

import { useState } from "react";
import type { OpenedBill } from "@/sandbox/open-bill";
import styles from "./upload.module.css";

type State =
  | { status: "idle" }
  | { status: "opening" }
  | { status: "opened"; bill: OpenedBill }
  | { status: "failed"; message: string };

const ISOLATION_LABEL = {
  "provider-no-network": "The whole sandbox had no outbound network access.",
  "process-no-network": "The program that read your file ran with no network interface.",
} as const;

const TIME = new Intl.DateTimeFormat("en-US", { timeStyle: "medium" });
const formatTime = (iso: string) => TIME.format(new Date(iso));

async function openBill(file: File): Promise<State> {
  const body = new FormData();
  body.set("bill", file);
  try {
    const response = await fetch("/api/bills/open", { method: "POST", body });
    const envelope = await response.json();
    return envelope.success
      ? { status: "opened", bill: envelope.data }
      : { status: "failed", message: String(envelope.error) };
  } catch {
    return { status: "failed", message: "The upload did not reach the server. Nothing was audited." };
  }
}

export function UploadPanel() {
  const [state, setState] = useState<State>({ status: "idle" });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("bill");
    if (!(file instanceof File) || file.size === 0) {
      setState({ status: "failed", message: "Choose a PDF of your Bill to upload." });
      return;
    }
    setState({ status: "opening" });
    setState(await openBill(file));
  }

  return (
    <section className={styles.sheet} aria-labelledby="upload-heading">
      <h2 id="upload-heading" className={styles.heading}>
        Open your Bill
      </h2>
      <p className={styles.note}>
        Your file is opened on a throwaway machine, not on our server, and that machine is destroyed as soon as the text
        is out. We keep nothing.
      </p>

      <form onSubmit={handleSubmit} className={styles.form}>
        <label className={styles.label} htmlFor="bill">
          Itemized Bill (PDF, up to 10 MB)
        </label>
        <input id="bill" name="bill" type="file" accept="application/pdf,.pdf" required className={styles.file} />
        <button type="submit" className={styles.button} disabled={state.status === "opening"}>
          {state.status === "opening" ? "Opening…" : "Open in a sandbox"}
        </button>
      </form>

      <div aria-live="polite" className={styles.status}>
        {state.status === "opening" && (
          <p className={styles.waiting}>Starting an isolated machine and reading your Bill. This takes up to a minute.</p>
        )}
        {state.status === "failed" && (
          <p role="alert" className={styles.failure}>
            {state.message}
          </p>
        )}
        {state.status === "opened" && (
          <>
            <dl className={styles.receipt} aria-label="Sandbox Receipt">
              <div>
                <dt>Sandbox Receipt</dt>
                <dd>{ISOLATION_LABEL[state.bill.receipt.networkIsolation]}</dd>
              </div>
              <div>
                <dt>Run by</dt>
                <dd className={styles.data}>Sandcovery · {state.bill.receipt.provider}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd className={styles.data}>{formatTime(state.bill.receipt.createdAt)}</dd>
              </div>
              <div>
                <dt>Destroyed</dt>
                <dd className={styles.data}>{formatTime(state.bill.receipt.destroyedAt)}</dd>
              </div>
            </dl>
            <h3 className={styles.subheading}>
              Text read from your Bill ({state.bill.pageCount} {state.bill.pageCount === 1 ? "page" : "pages"})
            </h3>
            {state.bill.text.trim() === "" ? (
              <p className={styles.failure}>
                No text could be read. This PDF may be a scan; reading scans is not built yet.
              </p>
            ) : (
              <pre className={styles.text} tabIndex={0}>
                {state.bill.text}
              </pre>
            )}
            <p className={styles.note}>Turning this text into Line Items and running the Checks is the next step being built.</p>
          </>
        )}
      </div>
    </section>
  );
}
