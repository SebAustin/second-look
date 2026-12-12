# 10: MCP server with two tools, listed in the Wellknown index

**What to build:** An agent connects to the app's MCP endpoint and calls `audit_line_items` to get Findings with Evidence, then `draft_dispute_letter` to get a letter. The server is discoverable in the Wellknown index.

**Blocked by:** 02, 09

**Status:** done

- [x] Streamable HTTP MCP route in the same app
- [x] Tool inputs are schema-validated with clear errors
- [x] audit_line_items returns the same Findings as the web interface for the same Line Items
- [x] draft_dispute_letter accepts only Findings, never free text claims
- [x] The README shows an agent calling both tools
- [x] The server is submitted to the Wellknown index and the listing is linked in the README

## Comments

- Built at `/mcp`: stateless Streamable HTTP, a fresh server per request, rate limited. Verified with a real MCP client (`pnpm mcp:example`) against both the local app and the live deployment: tools listed, two Findings returned, letter drafted, and a request for a non-existent Finding refused with `isError`.
- `draft_dispute_letter` takes line items plus finding indexes and re-runs the audit, instead of accepting Findings as input. That is stricter than the ticket asked: a caller cannot invent a Finding.
- `audit_line_items` matches the web app because both call the same audit function with the same reference values. That equivalence is by construction; no test asserts it.
- Listed in the Wellknown index as `second-look-medical-bill-audit` (id `ag_2crmhhh8ujgs`). The index probed the endpoint and recorded it as live. The record is self-submitted and unverified; proving ownership needs a claim, which was not done.
- If the box is recreated the tunnel URL changes and the Wellknown record will point at a dead endpoint.
- Not built: the MCP tools do not run the Wellknown Cross-Check; only the web app does.
