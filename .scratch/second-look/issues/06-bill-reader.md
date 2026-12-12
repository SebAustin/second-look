# 06: Upload a Bill, review the Line Items, run the Checks

**What to build:** A patient uploads a PDF or photo. A Claude model with vision reads it into Line Items, which appear in an editable table. The patient corrects anything misread, confirms, and the Checks run on the confirmed Line Items. Documents that are not itemized Bills are refused with a specific message.

**Blocked by:** 01

**Status:** ready-for-human

- [ ] PDF and common image formats are accepted, with a size limit and type validation
- [x] Model output is validated against a schema; invalid output produces a user-facing error, not a crash
- [x] Summary bills, Explanations of Benefits and other documents are each refused with their own plain message
- [x] Every extracted field (code, modifiers, date, units, amount) is editable before the Checks run
- [x] Checks run only after the patient confirms
- [x] The upload is held in memory only and never written to storage
- [x] The model is chosen by environment variable

## Comments

- Built: `/check` now goes upload -> sandbox text extraction -> model reading -> editable Line Items -> Checks -> ledger. Driven end to end in a browser with a 7-line test PDF: all lines read correctly and the four expected Findings appeared.
- The reader uses `claude-opus-5-5` at low effort (about 4 s), overridable with `BILL_READER_MODEL`. It classified an insurer statement as an Explanation of Benefits and ignored an instruction planted in the document text.
- Not done: photos and scanned PDFs (criterion "PDF and common image formats"). Only PDFs with a text layer work. Needs a decision on whether to send page images to the vision model.
- Not done: automated tests for the reader, the routes or the upload UI. The summary-bill and "other" refusals were not exercised, only the Explanation of Benefits one.
- Uploaded Bills are audited against the illustrative reference values (ticket 03's fetch script is still to do); the page says so.
- Server-side refusal fallbacks for the model call are not enabled; a refusal surfaces as "This document could not be read."
