# Second Look

Every medical bill deserves a second look: provable errors found, dispute letter drafted, you decide what to send.

Built for the Agent Stack 48 hackathon. Work in progress.

**Live demo:** https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai (one BoxLite Cloud box)

- Spec: [.scratch/second-look/spec.md](.scratch/second-look/spec.md)
- Tickets: [.scratch/second-look/issues/](.scratch/second-look/issues/)
- Language: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)

## Run it

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000. `pnpm test` runs the audit and letter tests.

## Use it from an agent (MCP)

The app is also an MCP server (Streamable HTTP, stateless) at `/mcp`:

- `audit_line_items`: takes a bill's line items and returns Findings with Evidence and the amount in question.
- `draft_dispute_letter`: takes the same line items and the indexes of the Findings to contest, re-runs the audit, and returns a letter. A letter can therefore only contain Findings the server produced. Nothing is sent.

```bash
pnpm mcp:example https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai/mcp
```

[scripts/mcp-example.mts](scripts/mcp-example.mts) is a complete client: it lists the tools, audits a small bill and drafts a letter.

The server is listed in the Wellknown index: https://wellknown.network/agents/second-look-medical-bill-audit (self-submitted, unverified).

## Deploy

```bash
pnpm deploy:boxlite
```

Builds a standalone server, copies it into the `second-look` box on BoxLite Cloud, restarts it and prints the public URL. Re-running updates the same box in place. It reads the keys from `.env.local`; see `.env.example` for the names. The app's keys are set as environment variables on the box when it is first created.

Second Look applies Medicare coding rules and rates. Private insurers are not bound by them. It is not legal or medical advice.
