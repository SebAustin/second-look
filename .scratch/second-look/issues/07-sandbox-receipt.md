# 07: Open the Bill in a Sandcovery sandbox and show the Sandbox Receipt

**What to build:** The uploaded file is opened only inside an ephemeral Sandcovery sandbox with network egress denied. Text and page images come out, the sandbox is destroyed, and the patient sees a Sandbox Receipt saying where the file was opened and when the environment was torn down.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] The file is never parsed in the app's own process
- [ ] The sandbox is created with egress denied and a short time limit
- [ ] The sandbox is destroyed in all outcomes, including errors
- [ ] The Sandbox Receipt shows provider, creation time and teardown time
- [ ] A sandbox failure produces a clear message and no audit, not a silent fallback to local parsing
