# Second Look

**Every medical bill deserves a second look: provable billing problems found, a dispute letter drafted, and you decide what to send.**

Second Look is a specialized agent for one job: auditing a US itemized medical bill. It reads the bill, checks every line with four fixed rules against Medicare's published tables, shows each problem with the evidence that proves it, and drafts a dispute letter from the problems the patient chooses to contest. It never sends anything.

Built in the 48 hours of the Agent Stack 48 hackathon (Track 01, Specialized AI Agents).

- **Live demo:** https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai
- **MCP endpoint:** `https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai/mcp`
- **Wellknown listing:** https://wellknown.network/agents/second-look-medical-bill-audit

![The annotated ledger: a bill with four findings in the margin](docs/submission/screenshot-ledger.png)

## The problem

A patient holding an itemized bill has no practical way to tell whether it is correct. The codes are opaque, the prices have no visible reference point, and the rules that say two charges should have been one live in files no patient opens. "This seems high" gets nowhere with a billing office. A specific, sourced objection does.

## What it does

1. **Open.** The patient uploads a PDF. It is opened on a throwaway sandbox, never on the app's server, and the sandbox is destroyed once the text is out. A Sandbox Receipt shows where and when.
2. **Read.** A language model turns the text into Line Items. The patient sees them in an editable table and corrects anything misread.
3. **Check.** Four deterministic Checks run on exactly what the patient confirmed.
4. **Decide.** Each Finding appears as a margin note with its Evidence. The patient ticks the ones to contest.
5. **Write.** A Dispute Letter is drafted from those Findings. The patient edits, copies, downloads or prints it.

### The four Checks

| Check | Finds | Evidence | Kind |
|---|---|---|---|
| Duplicate | The same code, date and modifiers billed more than once | The bill's own lines | Error |
| Unbundling | A component billed beside the service that includes it | Medicare's correct-coding pair, with its effective date | Error |
| Quantity Anomaly | More units than Medicare's limit for the code | The published limit, per line or per date | Error |
| Price Outlier | A charge at five times the Medicare rate or more | The national Physician Fee Schedule rate | Negotiable |

An **Error** asks the provider to correct the charge or document why it is justified. A **Negotiable** Finding is a lawful price far above Medicare's; the letter asks for a reduction and says it is not being called an error.

Amounts are reconciled across Checks, so the total in question never exceeds what was billed for a line.

## What each technology does

| Part | Technology | Role |
|---|---|---|
| Opening an upload | **Sandcovery** | The untrusted PDF is parsed in an ephemeral sandbox created per upload and destroyed before the response. The app asks for a sandbox with no outbound network; where no provider on the account can enforce that, the parser runs in an empty network namespace instead. The receipt says which applied. |
| Cross-check | **Wellknown** | For each Negotiable Finding the app searches the Wellknown index at audit time for a live MCP server that exposes a Medicare fee tool, calls it with a code and a date, and records whether the rate was confirmed. The app's own MCP server is listed in the index. |
| Hosting | **BoxLite Cloud** | The site and its MCP endpoint run in one long-lived box behind a public tunnel. `pnpm deploy:boxlite` updates it in place. |
| Reading and wording | **Claude** | Reads bill text into structured Line Items, and rewords the letter. Both outputs are validated. |
| For other agents | **MCP** | `audit_line_items` and `draft_dispute_letter` at `/mcp`. |

## How it is built

```mermaid
flowchart LR
  P([Patient]) -->|PDF| O[/api/bills/open/]
  O -->|file| S[(Sandcovery sandbox<br/>no network)]
  S -->|text + receipt| O
  O --> R[/api/bills/read/]
  R -->|text| C1[Claude: read]
  C1 -->|Line Items| P
  P -->|confirmed Line Items| A[/api/bills/audit/]
  A --> K{{Audit module<br/>four Checks, pure code}}
  D[(Reference Data<br/>CMS tables)] --> K
  K -->|Findings + Evidence| P
  P -->|Negotiable Findings| X[/api/bills/cross-check/]
  X -->|search| W[(Wellknown index)]
  X -->|MCP call| L[Live Medicare-rate server]
  P -->|chosen Findings| T[/api/letters/draft/]
  T --> C2[Claude: reword]
  T -->|checked letter| P
  G([Other agents]) -->|MCP| M[/mcp/]
  M --> K
  M --> T
```

One Next.js and TypeScript app. The core is the audit module (`src/audit`): a pure function from Line Items and Reference Data to Findings, with no network, no model and no clock.

### Three decisions worth knowing

- **Findings come from rule code, never from the model** ([ADR 0001](docs/adr/0001-findings-come-from-deterministic-checks.md)). A billing office has to answer a Finding that cites a table row. The model reads and words; it cannot create, remove or re-score a Finding. The letter it rewords is checked: a draft that alleges wrongdoing, drops a contested amount, or names a dollar figure found in no Finding is discarded for a fixed template.
- **No licensed data in the repository** ([ADR 0002](docs/adr/0002-no-licensed-code-data-in-the-repository.md)). CMS's tables contain CPT codes, which the AMA licenses. The repo carries a build script; the data stays out of git.
- **The snapshot is the authority; live sources only cross-check** ([ADR 0003](docs/adr/0003-reference-data-snapshot-is-the-authority.md)). A third-party server found through an index can confirm a rate. It can never change a Finding.

The project's vocabulary is in [GLOSSARY.md](GLOSSARY.md). The spec and the tickets it was built from are in [.scratch/second-look/](.scratch/second-look/).

## Run it

Requires Node 24 or later and pnpm.

```bash
pnpm install
cp .env.example .env.local   # then fill in the keys
pnpm dev
```

Open http://localhost:3000. The sample bills work with no keys at all. Uploading needs `SANDCOVERY_API_KEY` and `ANTHROPIC_API_KEY`.

```bash
pnpm test          # 87 tests: the four Checks, the letter rules, the cross-check judgment, the snapshot loader
pnpm typecheck
pnpm lint
```

## Reference Data

Without any data the app runs on small illustrative tables and says so on the page. To use real Medicare tables:

1. Put the CMS files in `data/raw/`: a PFS Relative Value File (for example RVU26D), the practitioner MUE table, and the four practitioner PTP edit files. CMS asks you to accept an AMA licence for the PTP files; download them yourself.
2. Run `pnpm reference-data`. It writes a snapshot under `data/` and reports which tables it found.

The live demo runs on 7,653 rates, 12,637 units limits and 1,768,392 coding pairs built this way. The page states the source of each table.

## Use it from an agent (MCP)

The app is also an MCP server (Streamable HTTP, stateless) at `/mcp`:

- `audit_line_items` takes a bill's line items and returns Findings with Evidence and the amount in question.
- `draft_dispute_letter` takes the same line items and the indexes of the Findings to contest, re-runs the audit, and returns a letter. A caller therefore cannot obtain a letter about a Finding the server did not produce. Nothing is sent.

```bash
pnpm mcp:example https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai/mcp
```

[scripts/mcp-example.mts](scripts/mcp-example.mts) is a complete client: it lists the tools, audits a small bill and drafts a letter.

## Deploy

```bash
pnpm deploy:boxlite
```

Builds a standalone server, copies it and the Reference Data snapshot into the `second-look` box on BoxLite Cloud, restarts it and prints the public URL. Re-running updates the same box in place. Keys are read from `.env.local` and set on the box when it is first created.

## Limits, stated plainly

- **Medicare rules are a reference, not a verdict.** The Checks apply Medicare's practitioner coding rules and Physician Fee Schedule. Private insurers are not bound by them, and a hospital's own facility charges follow different schedules. The fee schedule gives the doctor's fee, not what Medicare pays a hospital.
- **Only PDFs with a text layer.** Photos and scanned bills are not read yet.
- **Sandbox isolation on the demo is process-level.** The free Sandcovery pool could not block network access for a whole sandbox, so the demo isolates the parser process. The code prefers a fully network-blocked sandbox and uses one when a provider offers it.
- **About 45 seconds per upload**, nearly all of it the sandbox starting.
- **One cross-check source format.** The cross-check works with servers exposing one specific tool. If none is live, it reports "unavailable" and the Finding stands on the snapshot.
- **The list of modifiers that override a coding pair was written from memory** and has not been checked against the NCCI manual.
- **Rates are national and unadjusted.** No locality adjustment; lab and drug codes have no rate on this schedule.
- **Testing is uneven.** The audit module, letter rules, cross-check judgment and snapshot loader are covered by unit tests. The routes, the upload flow and the interface were checked by hand in one browser; there is no end-to-end test.
- **It does not judge medical necessity**, read insurer statements, or give legal or medical advice.
- **CPT** is a registered trademark of the American Medical Association. Codes are shown as printed on the bill, with our own category labels. A production version would need an AMA licence.

## Layout

```text
src/audit/            the four Checks and their reconciliation (pure, tested)
src/letter/           letter template, letter checks, model wording
src/cross-check/      Wellknown discovery and the live rate call
src/reference-data/   snapshot loader
src/sandbox/          opening a PDF in a Sandcovery sandbox
src/bill-reader/      model reading of bill text
src/mcp/              the MCP server
src/app/              pages and API routes
src/components/       ledger, upload flow, dispute desk, hero, colophon
scripts/              deploy, reference-data build, sample PDF, MCP example
docs/adr/             the three decisions
docs/submission/      cover, slides, video script, form text
```

## Licence

MIT. See [LICENSE](LICENSE). Vendored wheels under `sandbox-assets/` keep their own licences.
