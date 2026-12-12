# 01: Walking skeleton: sample Bill to Duplicate Finding

**What to build:** A visitor opens the app, picks a built-in sample Bill, and sees its Line Items in a ledger with one Duplicate Finding marked as an Error beside the two lines it concerns, including its Evidence. This establishes the app, the audit module's public interface, the test setup and the design tokens.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Next.js and TypeScript app runs locally with one command
- [ ] Audit module is a pure function from Line Items and Reference Data to Findings
- [ ] Duplicate Check is built test-first: same code, date and modifiers on two lines raises one Error Finding
- [ ] Lines with the same code and date but different modifiers raise no Finding
- [ ] A structured sample Bill renders as a ledger with the Finding and its Evidence visible
- [ ] An example environment file lists the required variable names with no values
- [ ] Git ignores environment files and the Reference Data snapshot
