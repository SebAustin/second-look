# Demo video script

Target length: about 2 minutes 15 seconds. Record the browser at 1440 wide on the live site:
https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai

The upload takes about 45 seconds, nearly all of it the sandbox starting. Either talk over it
(the script below does) or cut it in editing, and say on screen that it was cut.

Before recording: open the site once so the page is warm, and have `public/sample-bill.pdf`
downloaded (the "sample PDF" link on the Check page gives it to you).

| Time | On screen | Say |
|------|-----------|-----|
| 0:00 | Home page, top of the first screen | "Medical bills are full of codes, and most people pay them without checking. This is Second Look. It finds billing problems it can prove, shows the evidence, and drafts the dispute letter. You decide what gets sent." |
| 0:15 | Click **Check your own bill**. Choose the sample PDF. Press the upload button. | "I'll upload an itemized bill. The file is never opened on our server. Sandcovery starts a throwaway sandbox, the PDF is parsed there with networking cut off, and the sandbox is destroyed." |
| 0:30 | The progress steps advancing | "These steps are the real stages, streamed live. While it works: the whole site, and its MCP endpoint, are running inside one BoxLite box behind this public URL." |
| 0:50 | The review table of Line Items appears; point at the sandbox receipt | "Here is the receipt for that sandbox: when it was created, when it was destroyed, and how it was isolated. Claude read the text into lines. Before anything is checked, I confirm them, and I can fix anything it misread." |
| 1:05 | Press the button to run the checks. Ledger with four Findings appears. | "Now the checks run. This part is plain rule code, no model. Four findings." |
| 1:12 | Hover each Finding so its rows light up | "A blood test billed twice. A sugar test billed beside the panel that already includes it, with the Medicare coding pair that says so. Twelve units where Medicare's limit is eight. Those are errors. And a chest X-ray at twelve times the Medicare rate, which is legal, so it is marked negotiable, not an error." |
| 1:35 | Point at the cross-check line under the price Finding | "For the price, the app looked in the Wellknown index, found a live Medicare fee server, and asked it. It returned the same thirty-three dollars and seven cents as our own table." |
| 1:47 | Tick two or three Findings. Press the draft button. The letter appears on the paper sheet. | "I pick what to contest. Nothing is pre-selected. Claude words the letter, and then code checks it: every amount must come from a finding, and it may not accuse anyone of wrongdoing. If it fails, a fixed template is used instead." |
| 2:02 | Scroll the letter; point at Copy / Download / Print | "I can copy, download or print it. There is no send button. The app never contacts the provider." |
| 2:08 | Terminal: `pnpm mcp:example https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai/mcp` | "The same audit is an MCP server, listed on Wellknown, so other agents can use it." |
| 2:15 | Back to the home page footer ("What this cannot tell you") | "It reads US itemized bills as text PDFs today. Medicare's rules are a reference, not a verdict. Second Look. Thank you." |

## Things to be careful about on camera

- Do not show `.env.local`, the BoxLite dashboard, or the Sandcovery dashboard: they contain keys.
- The sample patient and provider are made up; say "sample bill" at least once.
- If the cross-check line shows "could not be reached" on the take, re-run; the outside server
  has an 8-second limit and the app carries on without it by design.
