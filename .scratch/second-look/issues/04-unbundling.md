# 04: Unbundling Check

**What to build:** A Bill carrying two codes on the same date that Medicare's correct-coding table says should be billed as one shows an Unbundling Error naming both Line Items and the table row.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The fetch script also trims the correct-coding pairs to the configured codes
- [ ] Built test-first: an active pair on the service date raises one Error Finding
- [ ] A pair deleted before the service date raises no Finding
- [ ] A pair whose modifier indicator allows override raises no Finding when the Bill carries a modifier, and raises one when it does not
- [ ] A pair that never allows override raises a Finding regardless of modifiers
- [ ] Evidence names both codes, the pair's effective dates and the snapshot date
