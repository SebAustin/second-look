/**
 * Shows an agent using Second Look over MCP: audit a bill's line items, then draft a letter.
 *
 *   pnpm mcp:example                       # against http://localhost:3000/mcp
 *   pnpm mcp:example https://<host>/mcp    # against a deployment
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const endpoint = process.argv[2] ?? "http://localhost:3000/mcp";

// A synthetic emergency-visit bill: one line repeated, and one charge far above the Medicare rate.
const lineItems = [
  { code: "99284", serviceDate: "2026-11-03", units: 1, amountCents: 184_500 },
  { code: "71046", serviceDate: "2026-11-03", units: 1, amountCents: 41_200 },
  { code: "85025", serviceDate: "2026-11-03", units: 1, amountCents: 9_800 },
  { code: "85025", serviceDate: "2026-11-03", units: 1, amountCents: 9_800 },
];

const client = new Client({ name: "second-look-example", version: "0.1.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));
try {
  const { tools } = await client.listTools();
  console.log("Tools:", tools.map((tool) => tool.name).join(", "));

  const audit = await client.callTool({ name: "audit_line_items", arguments: { lineItems } });
  const { findings, totalErrors, totalNegotiable } = audit.structuredContent as {
    findings: { index: number; kind: string; check: string; amountInQuestion: string; evidence: string }[];
    totalErrors: string;
    totalNegotiable: string;
  };
  for (const finding of findings) {
    console.log(`  [${finding.index}] ${finding.kind} / ${finding.check}: ${finding.evidence} (${finding.amountInQuestion})`);
  }
  console.log(`Errors: ${totalErrors}. Negotiable: ${totalNegotiable}.`);

  const letter = await client.callTool({
    name: "draft_dispute_letter",
    arguments: { lineItems, contest: findings.map((finding) => finding.index), provider: "Lakeshore General Hospital (sample)" },
  });
  const drafted = letter.structuredContent as { letter: string; wording: string };
  console.log(`\nLetter (${drafted.wording} wording):\n${drafted.letter}`);

  const refused = await client.callTool({ name: "draft_dispute_letter", arguments: { lineItems, contest: [99] } });
  console.log(`\nAsking for a finding that does not exist -> isError: ${refused.isError}`);
} finally {
  await client.close();
}
