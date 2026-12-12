# 11: Three synthetic sample Bills as real documents

**What to build:** The sample picker offers three synthetic Bills as PDFs that go through the full upload path: one clean, one containing each kind of Finding, and one with legitimate repeats that must produce no Finding.

**Blocked by:** 04, 05, 06

**Status:** ready-for-agent

- [ ] All patient and provider details are invented and marked as samples
- [ ] The clean Bill produces no Findings
- [ ] The second Bill produces exactly one Finding per Check
- [ ] The third Bill, with left/right modifiers and an overridden pair, produces no Findings
- [ ] Samples use only codes present in the trimmed snapshot
