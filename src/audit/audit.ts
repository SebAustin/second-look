import { checkDuplicates } from "./checks/duplicate";
import { checkPriceOutliers } from "./checks/price-outlier";
import { checkQuantityAnomalies } from "./checks/quantity-anomaly";
import { checkUnbundling } from "./checks/unbundling";
import type { Finding, LineItem, ReferenceData } from "./types";

export { PRICE_OUTLIER_THRESHOLD, medicareMultiple } from "./checks/price-outlier";

/**
 * Runs every Check over the confirmed Line Items.
 * Pure: no network, no model, no clock (ADR 0001). Errors are listed before Negotiable Findings.
 */
export function auditLineItems(lineItems: readonly LineItem[], referenceData: ReferenceData): Finding[] {
  return [
    ...checkDuplicates(lineItems),
    ...checkUnbundling(lineItems, referenceData),
    ...checkQuantityAnomalies(lineItems, referenceData),
    ...checkPriceOutliers(lineItems, referenceData),
  ];
}
