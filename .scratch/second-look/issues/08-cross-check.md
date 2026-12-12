# 08: Cross-Check Negotiable Findings through Wellknown

**What to build:** For each Negotiable Finding, the app finds a live Medicare-rate source in the Wellknown index at audit time, asks it for the rate, and adds one of three outcomes to the Evidence: confirmed, disagreed, or unavailable.

**Blocked by:** 05

**Status:** done

- [x] The source is resolved at runtime with a live-status requirement, not hardcoded
- [x] A Cross-Check never creates, removes or changes the kind of a Finding (ADR 0003)
- [x] The Evidence names the source and its observed status
- [x] Disagreement and unavailability are shown plainly to the patient
- [x] Third-party responses are schema-validated and treated as untrusted text
- [x] A timeout bounds the Cross-Check so an audit never hangs on it
- [x] The quality of the candidate servers is assessed first and the choice recorded in the README

## Comments

- Built. At audit time the app searches the Wellknown index for live MCP servers, keeps the first one that is observed live, needs no auth, has a public https endpoint and exposes the `medicare_get_physician_fee` tool, then calls it over MCP with only a code and a date per Negotiable Finding. The outcome (confirmed, disagreed, unavailable) is shown under the Finding with a link to the source's Wellknown page. A Finding is never changed by it.
- Assessed first: of the candidates the index returned, "Medicare Fee Schedule Rates" (s2reason.com) is the one whose tool takes codes and dates and returns the national Physician Fee Schedule amount with the CMS release it came from. The index shows it as live with 62 of 62 probes answered in 30 days. Its publisher is unclaimed in the index, so it is treated as untrusted: the response is schema-validated and only a number and a release id are used.
- Verified live: code 71046 on 2026-11-03 returned $33.07 (release pfs-2026-10), which confirms the sample's illustrative $34.00 within the 10% tolerance. A lab code returned "no national rate", shown as not confirmed.
- Only one tool contract is supported. If that server goes away, every Cross-Check becomes "unavailable" until another adapter is written.
- The source notes that the Physician Fee Schedule's facility figure is the doctor's fee, not the hospital's own Medicare payment. The Price Outlier Check has the same limit and the write-up should say so.
- Not tested: the "disagreed" path against the live source (only in unit tests of the comparison), and the timeout path.
