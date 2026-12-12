# 04: Unbundling Check

**What to build:** A Bill carrying two codes on the same date that Medicare's correct-coding table says should be billed as one shows an Unbundling Error naming both Line Items and the table row.

**Blocked by:** 03

**Status:** done

- [x] The fetch script also trims the correct-coding pairs to the configured codes
- [x] Built test-first: an active pair on the service date raises one Error Finding
- [x] A pair deleted before the service date raises no Finding
- [x] A pair whose modifier indicator allows override raises no Finding when the Bill carries a modifier, and raises one when it does not
- [x] A pair that never allows override raises a Finding regardless of modifiers
- [x] Evidence names both codes, the pair's effective dates and the snapshot date

## Comments

- Unbundling Check is built and tested: active dates, deletion, and all three modifier indicators.
- Not done: trimming the real correct-coding pairs (depends on the fetch script in 03).
- The list of overriding modifiers was written from memory and needs checking against the current NCCI manual.

- Real pairs are in. `pnpm reference-data` now reads the four practitioner PTP files (2026 Q4, v323r0), zipped or unzipped, and writes `data/coding-pairs.txt`: 1,768,392 pairs, after dropping those deleted before 2023. The file layout matched the assumed column order.
- Pairs are stored one line per column-one code and parsed only for the codes on a Bill, so the server holds about 36 MB of text instead of millions of objects. An audit of two lines against the full table took about 50 ms locally.
- The sample's "invented" pair (80053 with 82947) is a real Medicare pair, in force since 2000-07-01.
- The real data also showed that 99284 with 96374 is a real, modifier-overridable pair. The samples now carry modifier 25 on the visit, which is how such a bill is normally coded, so they double as a demonstration of a legitimate override. Without the modifier, the same two lines raise an Unbundling Finding.
- Still from memory and unverified: the list of modifiers that count as an override.
- Not covered by an automated test: sample behaviour on the real tables (the licensed data cannot be in CI). The sample tests run on the illustrative tables.
