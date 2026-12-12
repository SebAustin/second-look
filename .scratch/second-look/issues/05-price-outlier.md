# 05: Price Outlier Check and Medicare multiples

**What to build:** Every Line Item with a Medicare rate shows its multiple of that rate. Charges at or above the threshold are raised as Negotiable Findings, visibly distinct from Errors, with a total of the amounts in question.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] National rate per code is computed from the fee schedule and stored in the snapshot
- [ ] The threshold is one named constant, initially 5
- [ ] Built test-first, including the exact boundary and a code with no rate
- [ ] Each Line Item with a rate displays its multiple
- [ ] Negotiable Findings use a different colour and wording from Errors
- [ ] The ledger shows totals in question for Errors and for Negotiable Findings separately
