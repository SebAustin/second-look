import styles from "./hero.module.css";

/**
 * A small annotated bill beside the headline. Purely illustrative: it shows what the product
 * does before the reader gets to a real ledger, so it is hidden from assistive technology.
 */
export function HeroBill() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.sheet}>
        <p className={styles.eyebrow}>Itemized bill</p>
        <ul className={styles.rows}>
          <li>
            <span>Emergency visit</span>
            <span className={styles.amount}>$520.00</span>
          </li>
          <li className={styles.priced}>
            <span>Chest imaging</span>
            <span className={`${styles.amount} ${styles.boxed}`}>$412.00</span>
            <span className={`${styles.jot} ${styles.jotBlue}`}>12× Medicare</span>
          </li>
          <li>
            <span>Blood cell test</span>
            <span className={styles.amount}>$98.00</span>
          </li>
          <li className={styles.repeat}>
            <span className={styles.struck}>Blood cell test</span>
            <span className={`${styles.amount} ${styles.struck}`}>$98.00</span>
            <span className={`${styles.jot} ${styles.jotRed}`}>billed twice</span>
          </li>
          <li>
            <span>Blood chemistry</span>
            <span className={styles.amount}>$214.00</span>
          </li>
        </ul>
        <p className={styles.stamp}>Checked</p>
      </div>
    </div>
  );
}
