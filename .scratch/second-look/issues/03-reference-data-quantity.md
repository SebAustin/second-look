# 03: Reference Data snapshot and the Quantity Anomaly Check

**What to build:** The person running the app executes one script, after accepting the CMS/AMA licence themselves, and gets a dated Reference Data snapshot trimmed to the demo codes. A Bill with units above Medicare's limit for a code shows a Quantity Anomaly Error with the limit as Evidence.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A script fetches the units-limit and fee-schedule files and trims them to a configured code list
- [ ] The snapshot is git-ignored and carries its source date
- [ ] The app fails with a clear message when the snapshot is missing
- [x] Quantity Anomaly Check is built test-first against a synthetic fixture with invented codes
- [x] A code with no published limit raises no Finding
- [x] Evidence names the limit, the snapshot date and the Reference Data row
- [ ] The README states that the operator must accept the licence; ADR 0002 is respected

## Comments

- Quantity Anomaly Check is built and tested against a synthetic fixture, with per-line and per-date limits.
- Not done: the fetch-and-trim script, the snapshot loader and its missing-snapshot message. The app currently runs on illustrative sample values, labelled as such on the page. The operator must accept the CMS/AMA licence before the script can be run.
