# 05: Price Outlier Check and Medicare multiples

**What to build:** Every Line Item with a Medicare rate shows its multiple of that rate. Charges at or above the threshold are raised as Negotiable Findings, visibly distinct from Errors, with a total of the amounts in question.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] National rate per code is computed from the fee schedule and stored in the snapshot
- [x] The threshold is one named constant, initially 5
- [x] Built test-first, including the exact boundary and a code with no rate
- [x] Each Line Item with a rate displays its multiple
- [x] Negotiable Findings use a different colour and wording from Errors
- [x] The ledger shows totals in question for Errors and for Negotiable Findings separately

## Comments

- Price Outlier Check, the per-line Medicare multiple, the Negotiable kind and split totals are built and tested.
- Not done: computing real national rates from the fee schedule (depends on the fetch script in 03).
