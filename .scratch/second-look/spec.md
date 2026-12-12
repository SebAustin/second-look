# Spec: Second Look

Status: ready-for-agent

Every medical bill deserves a second look. Second Look finds provable errors and drafts a dispute letter, and the patient decides what to send.

Entry for Agent Stack 48 (lablab.build), team `los-elegantes`. Track 01, Specialized AI Agents. Submission closes **Dec 13, 2026, 10:00 AM CST**.

## Problem statement

A patient who receives an itemized medical bill has no practical way to tell whether it is correct. The codes are opaque, the prices have no visible reference point, and the rules that say two charges should have been one are published in files no patient will ever open. Billing mistakes that a coder would spot in minutes go unchallenged because the patient cannot name them, and a patient who says "this seems high" gets nowhere with a billing office.

## Solution

The patient uploads a Bill. Second Look reads it into Line Items and shows them for correction. It then runs four fixed Checks against Medicare Reference Data and marks each Finding on the Bill like a note in a ledger margin, with the Evidence that proves it. Findings are either an Error (the Bill contradicts itself or a coding rule) or Negotiable (a lawful charge far above the Medicare rate). The patient picks the Findings worth contesting and gets a Dispute Letter to copy or download. Only the patient sends it.

The same audit is available to other agents through an MCP server.

## User stories

1. As a patient, I want to upload a PDF or photo of my Bill, so that I don't have to type it in.
2. As a patient, I want to try the tool on a sample Bill, so that I can see what it does before sharing my own.
3. As a patient, I want to see the Line Items the tool read from my Bill, so that I can confirm it read them correctly.
4. As a patient, I want to correct a misread code, date, units or amount, so that a reading mistake does not become a false Finding.
5. As a patient, I want to be told plainly when my document is not an itemized Bill, so that I know to request one from the provider.
6. As a patient, I want to be told when my document is an insurer's Explanation of Benefits, so that I understand why it can't be audited.
7. As a patient, I want the same service billed twice on one date flagged, so that I don't pay for it twice.
8. As a patient, I want two charges that should have been billed as one flagged, so that I can ask for the bundled charge.
9. As a patient, I want units above Medicare's daily limit flagged, so that I can question an impossible quantity.
10. As a patient, I want every Line Item to show its multiple of the Medicare rate, so that I have a reference point for the price.
11. As a patient, I want charges at five times the Medicare rate or more raised as Negotiable, so that I know where asking for a reduction is reasonable.
12. As a patient, I want each Finding to show its Evidence, so that I can see why it was raised and repeat the argument myself.
13. As a patient, I want Errors and Negotiable Findings clearly distinguished, so that I don't accuse a provider of a mistake over a price.
14. As a patient, I want legitimate repeats (left and right, with different modifiers) left alone, so that I don't contest something correct.
15. As a patient, I want to know when a Negotiable Finding's rate was confirmed by an independent live source, so that I can trust the number more.
16. As a patient, I want to know when that Cross-Check failed or disagreed, so that I am not given false confidence.
17. As a patient, I want to choose which Findings go into the letter, so that I stay in control of what I contest.
18. As a patient, I want a Dispute Letter that asks for correction of Errors and a reduction for Negotiable Findings, so that each request is worded appropriately.
19. As a patient, I want the letter to ask the provider to "correct this or document why it is justified", so that I never allege fraud.
20. As a patient, I want to copy or download the letter, so that I can send it through whatever channel the provider accepts.
21. As a patient, I want proof that my file was opened in isolation and destroyed, so that I can trust that nothing was kept.
22. As a patient, I want to be told that the Checks apply Medicare rules that private insurers are not bound by, so that I understand the limits of the argument.
23. As a patient, I want to be told this is not legal or medical advice, so that I know when to seek professional help.
24. As a patient, I want a total of the amounts in question, so that I can judge whether a dispute is worth my time.
25. As a patient using a keyboard or screen reader, I want the ledger and its Findings to be navigable, so that I can use the tool unaided.
26. As a patient on a phone, I want the ledger to remain readable, so that I can photograph and audit a Bill in one sitting.
27. As an agent developer, I want an MCP tool that takes Line Items and returns Findings with Evidence, so that my agent can audit a Bill without a browser.
28. As an agent developer, I want an MCP tool that drafts a Dispute Letter from chosen Findings, so that my agent can finish the job.
29. As an agent developer, I want to find the server in the Wellknown index, so that my agent can discover it at runtime.
30. As a hackathon judge, I want a public URL that works without an account, so that I can verify the demo in a minute.
31. As a hackathon judge, I want to see which sponsor technology did what during an audit, so that I can assess the integration.
32. As someone running the project, I want one script that fetches and trims the Reference Data after I accept its licence, so that no licensed data lives in the repository.
33. As someone running the project, I want the price threshold in one named constant, so that I can change it without hunting.

## Implementation decisions

- The whole product is one Next.js and TypeScript application. The web interface, the audit endpoint and the MCP server live in one app and one repository.
- The audit module is the core. It is a pure function from Line Items and Reference Data to Findings, and it uses no network, model or clock. It owns the four Checks (Duplicate, Unbundling, Price Outlier, Quantity Anomaly). See ADR 0001.
  - Duplicate: same code, same service date, same modifiers, on two or more Line Items.
  - Unbundling: a pair of codes on the same date that the correct-coding table lists, where the pair is active on the service date. If the table allows a modifier to override the pair and the Bill carries one, no Finding.
  - Quantity Anomaly: units above the published limit for the code. Codes with no published limit are skipped.
  - Price Outlier: charge per unit at or above a threshold multiple of the national Medicare rate. Threshold is one named constant, initially 5. The multiple is reported for every Line Item that has a rate.
  - Each Finding carries its kind (Error or Negotiable), the Line Items involved, the amount in question, and Evidence naming the Reference Data row and snapshot date.
- The bill reader is a Claude model with vision that turns the extracted document into structured Line Items, validated against a schema. It also classifies the document as an itemized Bill, a summary bill, an Explanation of Benefits, or something else, and only the first proceeds. The model is configurable by environment variable.
- In the review step, extracted Line Items are shown in an editable table. Checks run only on what the patient confirmed.
- In the sandbox step (Sandcovery), the uploaded file is opened only inside an ephemeral sandbox with network egress denied and a short time limit. Text and page images come out, and the sandbox is destroyed. The Sandbox Receipt records provider, creation and teardown. Uploads are held in memory only and never written to storage.
- The Cross-Check (Wellknown) runs for each Negotiable Finding. The app asks the Wellknown index for a live Medicare-rate source, calls it, and records one of three outcomes: confirmed, disagreed or unavailable. Third-party responses are treated as untrusted data. See ADR 0003.
- The Dispute Letter writer is the model, which words a letter from the Findings the patient selected. It receives Findings, not the Bill, and may not introduce claims that are not in them. Output is text the patient can edit, copy and download.
- The MCP server is a Streamable HTTP route with two tools, `audit_line_items` and `draft_dispute_letter`. It is listed in the Wellknown index once it has a public URL.
- Reference Data comes from a fetch-and-trim script that builds a dated snapshot limited to the codes used in demos. The snapshot is git-ignored. CPT descriptions are never shown, and category labels are our own. Letter-prefixed code descriptions may come from the NLM HCPCS API. See ADR 0002.
- Hosting is on BoxLite Cloud. The app runs in one long-lived box with a public HTTPS URL. BoxLite's docs disagree on whether that URL works directly in a browser, so this is tested first. If it does not, the web app moves to Vercel and the MCP endpoint stays on BoxLite.
- The interface is a light, editorial "annotated ledger". The Bill is a paper-like table with Findings as margin notes in two colours, a serif for headings and a monospace for codes and amounts. Design tokens are CSS custom properties. A panel shows what each sponsor technology did during the audit.
- Secrets (the Anthropic, Sandcovery, BoxLite and optional Wellknown keys) come from environment variables. An example file lists the names, and no values are committed.
- There are three synthetic sample Bills: one clean, one with each kind of Finding, one with legitimate repeats that must produce no Finding.

## Testing decisions

- A good test here states a Bill and asserts the Findings. It never asserts how a Check is implemented.
- The one seam is the audit module. It is built test-first with full coverage of the four Checks, including legitimate repeats with different modifiers, an overridable pair with and without the modifier, a pair that was deleted before the service date, a code with no published limit, a code with no rate, and the threshold boundary.
- Tests use a synthetic Reference Data fixture with invented codes, so they run without licensed data.
- There is one end-to-end test, from sample Bill to downloaded Dispute Letter, with the model and sponsor services stubbed.
- No coverage target applies to the interface or integration glue. This is a deliberate departure from the usual 80% rule, agreed for the 27-hour build.
- No prior art exists, because the repository is new.

## Out of scope

- Sending anything to a provider or insurer.
- Explanations of Benefits and "what I owe after insurance".
- Bills without procedure codes, non-US bills, dental and pharmacy receipts.
- Private-insurer contract rates and hospital price-transparency files.
- Accounts, saved history, or any storage of Bills.
- Diagnosis-code checks and medical-necessity review.
- Model-generated Findings of any kind.

## Further notes

- Prizes targeted (there is no overall first place): BoxLite 1st to 3rd, Human+Tech Week ("Healthspan" and "Human+AI Collaboration & Trust"), Sandcovery, Wellknown. Judging criteria: technical execution, innovation, practical utility, demonstrated functionality.
- The field: at least seven visible entries vet or sandbox MCP servers. Second Look stays out of that cluster.
- Submission needs: public repository, demo URL, recorded video, cover image, slides, architecture write-up. The team leader records the video and submits.
- Time-boxed actions for the team leader: claim Sandcovery credits before 6:00 PM CST on Dec 12; claim the BoxLite coupon; fill in the environment file.
- If time runs short, cut in this order: the end-to-end test; PDF versions of the sample Bills (keep structured samples); the Wellknown listing of our own server; interface polish. Do not cut the sandbox step, the Cross-Check or the BoxLite deployment, because each is the hook for a prize.
- Unverified: the quality of the live Medicare-rate servers in the Wellknown index; exact column names in the CMS files; whether "Second Look" collides with an existing product or trademark.
