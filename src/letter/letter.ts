import type { Finding, FindingKind } from "@/audit/types";

/**
 * The Dispute Letter's facts and guardrails. Pure and tested.
 * The model may reword a letter; it may not change what the letter claims (ADR 0001).
 */

export type LetterRequest = Readonly<{
  provider: string;
  accountNumber: string;
  /** ISO date, or empty when the Bill does not print one. */
  billDate: string;
  findings: readonly Finding[];
}>;

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const LONG_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export const formatUsd = (cents: number): string => USD.format(cents / 100);

const ofKind = (findings: readonly Finding[], kind: FindingKind): readonly Finding[] =>
  findings.filter((finding) => finding.kind === kind);

export const totalInQuestion = (findings: readonly Finding[]): number =>
  findings.reduce((total, finding) => total + finding.amountInQuestionCents, 0);

const numbered = (findings: readonly Finding[]): string =>
  findings
    .map((finding, index) => `${index + 1}. ${finding.evidence.summary} Amount in question: ${formatUsd(finding.amountInQuestionCents)}.`)
    .join("\n");

const reference = ({ accountNumber, billDate }: LetterRequest): string => {
  const account = accountNumber ? `Account ${accountNumber}` : "";
  const dated = billDate ? `itemized bill dated ${LONG_DATE.format(new Date(`${billDate}T00:00:00Z`))}` : "itemized bill";
  return ["Re:", account, account ? `(${dated})` : dated].filter(Boolean).join(" ");
};

/** A complete letter built only from the Findings. Used as-is when the model is unavailable or its draft fails a check. */
export function templateLetter(request: LetterRequest): string {
  const errors = ofKind(request.findings, "error");
  const negotiable = ofKind(request.findings, "negotiable");

  const errorSection =
    errors.length === 0
      ? []
      : [
          "Billing errors",
          "The following items appear to be billing errors under Medicare's published coding rules. " +
            "For each one, please correct the charge, or send me documentation showing why it is justified.",
          numbered(errors),
          `Total for these items: ${formatUsd(totalInQuestion(errors))}.`,
        ];

  const negotiableSection =
    negotiable.length === 0
      ? []
      : [
          "Request for a price reduction",
          "The following charges are far above the national Medicare rate for the same service. " +
            "I am asking you to reduce them, and I am not claiming they were billed incorrectly.",
          numbered(negotiable),
          `Total above the Medicare rate for these items: ${formatUsd(totalInQuestion(negotiable))}.`,
        ];

  return [
    "[Your name]\n[Your address]\n[Date]",
    `${request.provider || "[Provider name]"}\nBilling Department`,
    reference(request),
    "To the Billing Department:",
    "I am writing about the itemized bill referenced above. I have reviewed it line by line and ask that you address the items below.",
    ...errorSection,
    ...negotiableSection,
    "These requests rest on Medicare's coding rules and rates. I understand that a private insurer may apply different ones, " +
      "and I would welcome your explanation where that is the case.",
    "Please send me a corrected itemized bill, and place this account on hold while it is under review.",
    "Thank you for your attention to this.",
    "Sincerely,\n[Your name]\n[Phone or email]",
  ].join("\n\n");
}

const FORBIDDEN = /\b(fraud\w*|illegal\w*|unlawful\w*|criminal\w*|scam\w*|theft|steal\w*|stole\w*|sue|suing|lawsuit\w*|attorney\w*|lawyer\w*)\b/i;
const DOLLAR_AMOUNT = /\$\d[\d,]*(?:\.\d{2})?/g;

const amountsIn = (text: string): string[] => text.match(DOLLAR_AMOUNT) ?? [];

/** Every dollar figure a letter may contain: the Findings' amounts, their totals, and figures quoted in the Evidence. */
const allowedAmounts = (findings: readonly Finding[]): ReadonlySet<string> =>
  new Set([
    ...findings.map((finding) => formatUsd(finding.amountInQuestionCents)),
    ...(["error", "negotiable"] as const).map((kind) => formatUsd(totalInQuestion(ofKind(findings, kind)))),
    formatUsd(totalInQuestion(findings)),
    ...findings.flatMap((finding) => amountsIn(finding.evidence.summary)),
  ]);

/** Why a draft letter may not be shown. An empty list means the letter is acceptable. */
export function letterProblems(letter: string, request: LetterRequest): string[] {
  if (letter.trim() === "") return ["The letter is empty."];

  const allowed = allowedAmounts(request.findings);
  const stated = new Set(amountsIn(letter));
  return [
    ...(FORBIDDEN.test(letter) ? ["The letter alleges wrongdoing or threatens legal action."] : []),
    ...request.findings
      .map((finding) => formatUsd(finding.amountInQuestionCents))
      .filter((amount) => !stated.has(amount))
      .map((amount) => `The letter leaves out a contested amount (${amount}).`),
    ...[...stated].filter((amount) => !allowed.has(amount)).map((amount) => `The letter names an amount (${amount}) that is in no Finding.`),
  ];
}
