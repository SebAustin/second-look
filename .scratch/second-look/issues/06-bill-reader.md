# 06: Upload a Bill, review the Line Items, run the Checks

**What to build:** A patient uploads a PDF or photo. A Claude model with vision reads it into Line Items, which appear in an editable table. The patient corrects anything misread, confirms, and the Checks run on the confirmed Line Items. Documents that are not itemized Bills are refused with a specific message.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] PDF and common image formats are accepted, with a size limit and type validation
- [ ] Model output is validated against a schema; invalid output produces a user-facing error, not a crash
- [ ] Summary bills, Explanations of Benefits and other documents are each refused with their own plain message
- [ ] Every extracted field (code, modifiers, date, units, amount) is editable before the Checks run
- [ ] Checks run only after the patient confirms
- [ ] The upload is held in memory only and never written to storage
- [ ] The model is chosen by environment variable
