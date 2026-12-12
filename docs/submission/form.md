# Text for the lablab submission form

Copy from here into the form. Team: `los-elegantes`. Deadline: Dec 13, 2026, 10:00 AM CST.
The form itself has not been opened or submitted yet.

## Title

Second Look

## Short description (one line)

An agent that audits a medical bill, proves each problem with Medicare's own tables, and drafts the dispute letter you choose to send.

## Long description

Medical bills in the US arrive as lists of codes, and most patients pay them unread. Second Look
gives every bill a second pair of eyes.

Upload an itemized bill as a PDF. The file is opened inside an ephemeral Sandcovery sandbox with
networking cut off, so our server never parses it, and the sandbox is destroyed before the answer
comes back. Claude reads the text into line items, and the patient confirms or corrects them. Then four
fixed checks run as plain rule code against Medicare's published tables:

- Duplicate: the same service billed twice on one date.
- Unbundling: a component billed beside the service that already includes it.
- Quantity anomaly: more units than Medicare's limit for the code.
- Price outlier: a charge at five times the Medicare rate or more.

The first three are errors. The fourth is a lawful price, so it is labelled negotiable and the
letter asks for a reduction instead of a correction. Every finding carries its evidence, which is
the table row or the bill lines that prove it. The rule code alone decides what is a finding.

For prices, the app searches the Wellknown index at audit time, finds a live Medicare fee
schedule server, and asks it for the same rate. In our demo both sources give $33.07.

The patient ticks the findings worth contesting and Claude words a dispute letter. Code then
checks the draft. Every amount must come from a finding and the letter may not allege wrongdoing,
and a draft that fails is replaced by a fixed template. The patient copies, downloads or prints
the letter and sends it themselves, because the app has no send feature.

The same audit is exposed as an MCP server with two tools, `audit_line_items` and
`draft_dispute_letter`, and is listed on Wellknown so other agents can find it. The site and the
MCP endpoint run in one long-lived BoxLite box behind a public URL.

It runs on real data: 7,653 Medicare rates, 12,637 unit limits and 1.77 million correct-coding
pairs, built from CMS files that stay out of the repository.

Second Look reads text PDFs only, so photos and scans do not work yet. Medicare's rules are a
reference and do not bind private insurers. On the free sandbox pool the isolation is at the
parser process, and an upload takes about 45 seconds.

## Track

Track 01: Specialized AI Agents

## Technology tags

Sandcovery, Wellknown, BoxLite, Claude (Anthropic), Model Context Protocol (MCP), Next.js,
TypeScript

## Architecture explanation

It is one Next.js application.

1. `POST /api/bills/open` sends the PDF to a Sandcovery sandbox, extracts the text there with
   networking removed, destroys the sandbox, and streams each stage to the page.
2. `POST /api/bills/read` has Claude turn the text into structured line items (schema-validated).
3. `POST /api/bills/audit` runs a pure function, `auditLineItems(lineItems, referenceData)`,
   which returns findings. Amounts are reconciled so no dollar is counted twice.
4. `POST /api/bills/cross-check` resolves a Medicare rate source through Wellknown and calls it
   over MCP. Our snapshot stays the authority; the outside answer only confirms or disagrees.
5. `POST /api/letters/draft` has Claude word the letter, then validates it against the findings.
6. `/mcp` exposes steps 3 and 5 to other agents (stateless streamable HTTP).

Hosting: one BoxLite box runs the standalone build and serves both the site and `/mcp`.
Tests: 87 unit tests on the checks, letter rules, cross-check judgement and data loader.

## Links

- Demo: https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai
- MCP endpoint: https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai/mcp
- Code: https://github.com/SebAustin/second-look
- Wellknown listing: https://wellknown.network/agents/second-look-medical-bill-audit
- Cover image: `docs/submission/cover.png`
- Slides: `docs/submission/slides.pdf`
- Video: `docs/submission/demo-video.mp4` (narration in `docs/submission/video-script.md`)

## Prize notes (if the form asks how each sponsor is used)

- Sandcovery: every upload is opened in its own sandbox and the page shows the receipt.
- Wellknown: used to discover a live source for the price cross-check, and our own MCP server is
  listed there.
- BoxLite: hosts the whole product, site and MCP, in one box.
- Human + Tech Week: the patient decides three times (what was read, what to contest, what to
  send) and the agent never acts for them.
