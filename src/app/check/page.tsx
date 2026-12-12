import type { Metadata } from "next";
import Link from "next/link";
import { UploadPanel } from "@/components/upload/UploadPanel";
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
      </header>
      <main>
        <UploadPanel />
      </main>
      <footer className={styles.footer}>
        <p>
          Second Look applies Medicare coding rules, which private insurers are not bound by. It is not legal or medical
          advice.
        </p>
      </footer>
    </div>
  );
}
