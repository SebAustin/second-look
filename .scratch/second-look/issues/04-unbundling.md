# 04: Unbundling Check

**What to build:** A Bill carrying two codes on the same date that Medicare's correct-coding table says should be billed as one shows an Unbundling Error naming both Line Items and the table row.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The fetch script also trims the correct-coding pairs to the configured codes
- [x] Built test-first: an active pair on the service date raises one Error Finding
- [x] A pair deleted before the service date raises no Finding
- [x] A pair whose modifier indicator allows override raises no Finding when the Bill carries a modifier, and raises one when it does not
- [x] A pair that never allows override raises a Finding regardless of modifiers
- [x] Evidence names both codes, the pair's effective dates and the snapshot date

## Comments

- Unbundling Check is built and tested: active dates, deletion, and all three modifier indicators.
- Not done: trimming the real correct-coding pairs (depends on the fetch script in 03).
- The list of overriding modifiers was written from memory and needs checking against the current NCCI manual.
