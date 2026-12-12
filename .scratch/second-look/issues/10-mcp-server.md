# 10: MCP server with two tools, listed in the Wellknown index

**What to build:** An agent connects to the app's MCP endpoint and calls `audit_line_items` to get Findings with Evidence, then `draft_dispute_letter` to get a letter. The server is discoverable in the Wellknown index.

**Blocked by:** 02, 09

**Status:** ready-for-agent

- [ ] Streamable HTTP MCP route in the same app
- [ ] Tool inputs are schema-validated with clear errors
- [ ] audit_line_items returns the same Findings as the web interface for the same Line Items
- [ ] draft_dispute_letter accepts only Findings, never free text claims
- [ ] The README shows an agent calling both tools
- [ ] The server is submitted to the Wellknown index and the listing is linked in the README
