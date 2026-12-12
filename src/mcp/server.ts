import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { InvalidLineItemsError, auditLineItems } from "@/audit/audit";
import type { Finding, LineItem } from "@/audit/types";
import { draftLetter } from "@/letter/draft-letter";
import { formatUsd, totalInQuestion } from "@/letter/letter";
import { getReferenceData } from "@/reference-data/reference-data";

/**
 * Second Look as an MCP server: the same audit and letter the web app uses, for other agents.
 * Both tools take Line Items, so a letter can only ever be built from Findings this server produced.
 */

const referenceNote = (): string => {
  const { provenance } = getReferenceData();
  return (
    "Checks apply Medicare practitioner coding rules and rates, which private insurers are not bound by. " +
    `Rates: ${provenance.rates}. Units limits: ${provenance.unitLimits}. Coding pairs: ${provenance.codingPairs}. ` +
    "Not legal or medical advice."
  );
};

const LineItemInput = z.object({
  code: z.string().trim().min(1).max(12).describe("Procedure code exactly as printed on the bill (CPT or HCPCS), e.g. 99284 or J1885"),
  modifiers: z.array(z.string().trim().min(1).max(4)).max(6).default([]).describe("Two-character modifiers printed with the code, e.g. [\"LT\"]"),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Date of service as YYYY-MM-DD"),
  units: z.number().positive().finite().default(1).describe("Units billed on this line"),
  amountCents: z.number().int().describe("Charge for the whole line in whole cents; negative for a credit"),
});

const LineItems = z.array(LineItemInput).min(1).max(200).describe("Every charged line on one itemized bill, in printed order. Do not merge or deduplicate repeated lines.");

const FindingOutput = z.object({
  index: z.number().int().describe("Position of this finding; pass it to draft_dispute_letter to contest it"),
  check: z.enum(["duplicate", "unbundling", "price-outlier", "quantity-anomaly"]),
  kind: z.enum(["error", "negotiable"]).describe("error: the bill contradicts itself or a coding rule. negotiable: a lawful charge far above the Medicare rate"),
  lines: z.array(z.number().int()).describe("1-based positions of the line items involved"),
  amountInQuestion: z.string().describe("Dollar amount in question, never more than was billed for the lines"),
  amountInQuestionCents: z.number().int(),
  evidence: z.string().describe("The reference-data row or bill lines that prove the finding"),
});

const toLineItems = (input: z.infer<typeof LineItems>): LineItem[] =>
  input.map((line, index) => ({ ...line, id: `line-${index + 1}`, label: "" }));

const describeFindings = (findings: readonly Finding[]) =>
  findings.map((finding, index) => ({
    index,
    check: finding.check,
    kind: finding.kind,
    lines: finding.lineItemIds.map((id) => Number(id.replace("line-", ""))),
    amountInQuestion: formatUsd(finding.amountInQuestionCents),
    amountInQuestionCents: finding.amountInQuestionCents,
    evidence: finding.evidence.summary,
  }));

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });
const failure = (message: string) => ({ ...text(message), isError: true });

export function createSecondLookServer(): McpServer {
  const server = new McpServer({ name: "second-look", version: "0.1.0" });

  server.registerTool(
    "audit_line_items",
    {
      title: "Audit an itemized medical bill",
      description:
        "Use this to check the line items of a US itemized medical bill for provable billing problems. " +
        "It runs four fixed, deterministic checks (duplicate line, unbundled pair, units above Medicare's limit, charge far above the Medicare rate) " +
        "and returns each finding with the evidence that proves it and the dollar amount in question. " +
        "It does not read documents, so pass line items you have already extracted. It does not judge medical necessity.",
      inputSchema: { lineItems: LineItems },
      outputSchema: {
        findings: z.array(FindingOutput),
        totalErrors: z.string(),
        totalNegotiable: z.string(),
        note: z.string(),
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ lineItems }) => {
      try {
        const findings = auditLineItems(toLineItems(lineItems), getReferenceData().forLineItems(lineItems));
        const structuredContent = {
          findings: describeFindings(findings),
          totalErrors: formatUsd(totalInQuestion(findings.filter((finding) => finding.kind === "error"))),
          totalNegotiable: formatUsd(totalInQuestion(findings.filter((finding) => finding.kind === "negotiable"))),
          note: referenceNote(),
        };
        return { ...text(JSON.stringify(structuredContent, null, 2)), structuredContent };
      } catch (error) {
        if (error instanceof InvalidLineItemsError) return failure(error.message);
        throw error;
      }
    },
  );

  server.registerTool(
    "draft_dispute_letter",
    {
      title: "Draft a dispute letter from audit findings",
      description:
        "Use this after audit_line_items, once the patient has chosen which findings to contest. " +
        "Pass the same line items again and the index of each chosen finding; the server re-runs the audit, so a letter can only contain findings it produced. " +
        "It returns a plain-text letter for the patient to review, edit and send themselves, and it sends nothing itself.",
      inputSchema: {
        lineItems: LineItems,
        contest: z.array(z.number().int().nonnegative()).min(1).max(50).describe("Indexes of the findings to contest, from audit_line_items"),
        provider: z.string().max(200).default("").describe("Name of the provider that issued the bill"),
        accountNumber: z.string().max(60).default("").describe("Account number printed on the bill, if any"),
        billDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default("").describe("Bill date as YYYY-MM-DD, if printed"),
      },
      outputSchema: {
        letter: z.string(),
        wording: z.enum(["model", "template"]).describe("model: reworded by a language model and checked against the findings. template: fixed wording"),
        note: z.string(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ lineItems, contest, provider, accountNumber, billDate }) => {
      try {
        const findings = auditLineItems(toLineItems(lineItems), getReferenceData().forLineItems(lineItems));
        const unknown = contest.filter((index) => index >= findings.length);
        if (unknown.length > 0) {
          return failure(`No finding at index ${unknown.join(", ")}. The audit of these line items produced ${findings.length} finding(s).`);
        }
        const chosen = [...new Set(contest)].sort((a, b) => a - b).map((index) => findings[index]);
        const drafted = await draftLetter({ provider, accountNumber, billDate, findings: chosen });
        const structuredContent = { ...drafted, note: `${referenceNote()} The patient decides whether to send this letter.` };
        return { ...text(drafted.letter), structuredContent };
      } catch (error) {
        if (error instanceof InvalidLineItemsError) return failure(error.message);
        throw error;
      }
    },
  );

  return server;
}
