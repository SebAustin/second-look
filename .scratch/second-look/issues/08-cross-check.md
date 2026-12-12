# 08: Cross-Check Negotiable Findings through Wellknown

**What to build:** For each Negotiable Finding, the app finds a live Medicare-rate source in the Wellknown index at audit time, asks it for the rate, and adds one of three outcomes to the Evidence: confirmed, disagreed, or unavailable.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] The source is resolved at runtime with a live-status requirement, not hardcoded
- [ ] A Cross-Check never creates, removes or changes the kind of a Finding (ADR 0003)
- [ ] The Evidence names the source and its observed status
- [ ] Disagreement and unavailability are shown plainly to the patient
- [ ] Third-party responses are schema-validated and treated as untrusted text
- [ ] A timeout bounds the Cross-Check so an audit never hangs on it
- [ ] The quality of the candidate servers is assessed first and the choice recorded in the README
