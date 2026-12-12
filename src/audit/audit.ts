import { checkDuplicates } from "./checks/duplicate";
import type { Finding, LineItem, ReferenceData } from "./types";

/**
 * Runs every Check over the confirmed Line Items.
 * Pure: no network, no model, no clock (ADR 0001).
 */
export function auditLineItems(lineItems: readonly LineItem[], _referenceData: ReferenceData): Finding[] {
  return [...checkDuplicates(lineItems)];
}
