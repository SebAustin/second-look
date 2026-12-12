import type { Finding } from "../types";

/** How much of one Line Item a Check puts in question. */
export type Claim = Readonly<{ lineItemId: string; cents: number }>;

/**
 * What a Check returns: a Finding without its final amount, plus the claims it makes.
 * The audit reconciles claims across Checks so no Line Item is counted beyond what was billed.
 */
export type Proposal = Omit<Finding, "amountInQuestionCents"> & Readonly<{ claims: readonly Claim[] }>;
