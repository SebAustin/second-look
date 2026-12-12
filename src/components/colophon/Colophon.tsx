import type { Provenance } from "@/reference-data/snapshot";
import styles from "./colophon.module.css";

/** What did the work on this page: each part of the audit, and the technology or data behind it. */
export function Colophon({ provenance }: Readonly<{ provenance: Provenance }>) {
  return (
    <section className={styles.colophon} aria-labelledby="colophon-heading">
      <h2 id="colophon-heading" className={styles.heading}>
        What did the work
      </h2>
      <ol className={styles.grid}>
        <li className={styles.cell}>
          <p className={styles.role}>The Checks</p>
          <p className={styles.who}>Four fixed rules</p>
          <p>
            Duplicate, Unbundling, Quantity Anomaly and Price Outlier are plain code, and that code alone decides whether
            a charge is a Finding.
          </p>
        </li>
        <li className={styles.cell}>
          <p className={styles.role}>Reference Data</p>
          <p className={styles.who}>Medicare tables</p>
          <dl className={styles.sources}>
            <div>
              <dt>Rates</dt>
              <dd>{provenance.rates}</dd>
            </div>
            <div>
              <dt>Units limits</dt>
              <dd>{provenance.unitLimits}</dd>
            </div>
            <div>
              <dt>Coding pairs</dt>
              <dd>{provenance.codingPairs}</dd>
            </div>
          </dl>
        </li>
        <li className={styles.cell}>
          <p className={styles.role}>Opening an upload</p>
          <p className={styles.who}>Sandcovery</p>
          <p>
            An uploaded Bill is opened on a throwaway sandbox so this server never parses it, and the sandbox is destroyed
            once the text is out. Every upload shows its Sandbox Receipt.
          </p>
        </li>
        <li className={styles.cell}>
          <p className={styles.role}>Cross-check</p>
          <p className={styles.who}>Wellknown</p>
          <p>
            For each Negotiable Finding, a live Medicare-rate source is found in the Wellknown index at audit time and
            asked for its own figure. It can confirm a rate but cannot change a Finding.
          </p>
        </li>
        <li className={styles.cell}>
          <p className={styles.role}>Reading and wording</p>
          <p className={styles.who}>Claude</p>
          <p>
            A language model reads the Bill into Line Items, which you correct before anything is checked, and words the
            Dispute Letter, which is then checked against the Findings.
          </p>
        </li>
        <li className={styles.cell}>
          <p className={styles.role}>Hosting</p>
          <p className={styles.who}>BoxLite Cloud</p>
          <p>
            This site runs in one BoxLite box. Other agents can use the same audit over MCP at <code>/mcp</code>.
          </p>
        </li>
      </ol>
      <div className={styles.limits}>
        <h3 className={styles.limitsHeading}>What this cannot tell you</h3>
        <ul>
          <li>
            The Checks apply Medicare&apos;s practitioner coding rules and physician fee schedule. Private insurers are
            not bound by them, and a hospital&apos;s own facility charges follow different schedules.
          </li>
          <li>It does not judge whether a service was medically necessary, and it does not read insurer statements.</li>
          <li>It is not legal or medical advice. You decide what to contest, and you send the letter.</li>
          <li>
            Procedure codes are shown as printed on the Bill. CPT is a registered trademark of the American Medical
            Association; a production version of this demo would need an AMA licence.
          </li>
        </ul>
      </div>
    </section>
  );
}
