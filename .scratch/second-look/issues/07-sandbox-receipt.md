# 07: Open the Bill in a Sandcovery sandbox and show the Sandbox Receipt

**What to build:** The uploaded file is opened only inside an ephemeral Sandcovery sandbox with network egress denied. Text and page images come out, the sandbox is destroyed, and the patient sees a Sandbox Receipt saying where the file was opened and when the environment was torn down.

**Blocked by:** 06

**Status:** ready-for-agent

- [x] The file is never parsed in the app's own process
- [ ] The sandbox is created with egress denied and a short time limit
- [x] The sandbox is destroyed in all outcomes, including errors
- [x] The Sandbox Receipt shows provider, creation time and teardown time
- [x] A sandbox failure produces a clear message and no audit, not a silent fallback to local parsing

## Comments

- Built ahead of ticket 06: `/check` uploads a PDF, a Sandcovery sandbox extracts its text, and the Sandbox Receipt is shown. Verified against the live Sandcovery API with a test PDF (about 46 s, of which about 39 s is machine start-up).
- **Deviation from the criterion "created with egress denied".** On the free pool the only provider is Sandcovery-paid EC2, which refuses both `deny_all` and `allowlist` egress. The code asks for `deny_all` first and, when no provider can enforce it, falls back to running the parser under `unshare -n` (an empty network namespace) on an allow-all machine. The receipt says which of the two applied. Sandcovery's docs list BoxLite Cloud as a provider that supports `deny_all`; connecting the BoxLite key as a Sandcovery credential should make the first path succeed. Not yet tested.
- PDFs only. Photos and scanned PDFs (no text layer) are not handled yet; they need the vision model (ticket 06).
- Not verified: the upload form itself was not clicked through in a browser (the route was exercised with curl). No automated test covers the sandbox module.
- The Sandcovery SDK reports unexpected exceptions to its vendor via PostHog unless `SANDCOVERY_TELEMETRY_DISABLED=1`; that is set in `.env.example`.
- The open route now streams one JSON line per real sandbox stage (starting, copying, reading, destroying) before the result, and the page shows them with a timer. Measured locally: about 39 s to start the machine, then about 6 s for the rest.
