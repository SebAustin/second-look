# 03: Reference Data snapshot and the Quantity Anomaly Check

**What to build:** The person running the app executes one script, after accepting the CMS/AMA licence themselves, and gets a dated Reference Data snapshot trimmed to the demo codes. A Bill with units above Medicare's limit for a code shows a Quantity Anomaly Error with the limit as Evidence.

**Blocked by:** 01

**Status:** done

- [x] A script fetches the units-limit and fee-schedule files and trims them to a configured code list
- [x] The snapshot is git-ignored and carries its source date
- [ ] The app fails with a clear message when the snapshot is missing (changed on purpose; see comment)
- [x] Quantity Anomaly Check is built test-first against a synthetic fixture with invented codes
- [x] A code with no published limit raises no Finding
- [x] Evidence names the limit, the snapshot date and the Reference Data row
- [x] The README states that the operator must accept the licence; ADR 0002 is respected

## Comments

- Quantity Anomaly Check is built and tested against a synthetic fixture, with per-line and per-date limits.
- Not done: the fetch-and-trim script, the snapshot loader and its missing-snapshot message. The app currently runs on illustrative sample values, labelled as such on the page. The operator must accept the CMS/AMA licence before the script can be run.

- `pnpm reference-data` now builds `data/reference-data.json` from CMS zips in `data/raw/`: 7,653 Medicare rates from the RVU26D Physician Fee Schedule file and 12,637 units limits from the Q1 2027 practitioner MUE table. Spot-checked: code 71046 comes out at $33.07 and 99284 at $118.24, the same figures the live Wellknown source returns.
- **Deliberate change:** with no snapshot the app does not fail; it runs on the illustrative tables and says so in the page footer and the MCP note. A public repo without licensed data must still run. A snapshot that exists but is malformed does fail loudly.
- The snapshot holds every code, not a trimmed list, because uploads can carry any code. It is git-ignored and travels with the deployment.
- **Coding pairs are still illustrative.** The practitioner PTP zips are behind the AMA click-through and were not in `data/raw/`. The PTP reader in the script is therefore untested against a real file: its column order is assumed.
- The units-limit table is the Q1 2027 edition (the only one CMS posts), applied to 2026 dates.
- Rates are the national unadjusted non-facility amount for the global service (facility where CMS marks non-facility as not applicable). Modifier-specific rows (26, TC) are ignored, and lab and drug codes have no rate on this schedule.
