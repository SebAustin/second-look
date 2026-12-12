# 03: Reference Data snapshot and the Quantity Anomaly Check

**What to build:** The person running the app executes one script, after accepting the CMS/AMA licence themselves, and gets a dated Reference Data snapshot trimmed to the demo codes. A Bill with units above Medicare's limit for a code shows a Quantity Anomaly Error with the limit as Evidence.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A script fetches the units-limit and fee-schedule files and trims them to a configured code list
- [ ] The snapshot is git-ignored and carries its source date
- [ ] The app fails with a clear message when the snapshot is missing
- [ ] Quantity Anomaly Check is built test-first against a synthetic fixture with invented codes
- [ ] A code with no published limit raises no Finding
- [ ] Evidence names the limit, the snapshot date and the Reference Data row
- [ ] The README states that the operator must accept the licence; ADR 0002 is respected
