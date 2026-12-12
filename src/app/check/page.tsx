import type { Metadata } from "next";
import Link from "next/link";
import { Colophon } from "@/components/colophon/Colophon";
import { UploadPanel } from "@/components/upload/UploadPanel";
import { getReferenceData } from "@/reference-data/reference-data";
import styles from "./check.module.css";

export const metadata: Metadata = { title: "Open your Bill — Second Look" };

/** The page is one interactive panel; there is no partial shell worth validating for instant navigation. */
export const instant = false;

export default function CheckPage() {
  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <p className={styles.wordmark}>
          <Link href="/">Second Look</Link>
        </p>
        <h1 className={styles.title}>Check your own Bill</h1>
        <ol className={styles.steps}>
          <li>Your file is opened in a sandbox</li>
          <li>You confirm what was read</li>
          <li>Four Checks run, with evidence</li>
          <li>You choose what to contest</li>
        </ol>
      </header>
      <main>
        <UploadPanel />
      </main>
      <footer>
        <Colophon provenance={getReferenceData().provenance} />
      </footer>
    </div>
  );
}
