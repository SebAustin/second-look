# 01: Walking skeleton: sample Bill to Duplicate Finding

**What to build:** A visitor opens the app, picks a built-in sample Bill, and sees its Line Items in a ledger with one Duplicate Finding marked as an Error beside the two lines it concerns, including its Evidence. This establishes the app, the audit module's public interface, the test setup and the design tokens.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Next.js and TypeScript app runs locally with one command
- [x] Audit module is a pure function from Line Items and Reference Data to Findings
- [x] Duplicate Check is built test-first: same code, date and modifiers on two lines raises one Error Finding
- [x] Lines with the same code and date but different modifiers raise no Finding
- [x] A structured sample Bill renders as a ledger with the Finding and its Evidence visible
- [x] An example environment file lists the required variable names with no values
- [x] Git ignores environment files and the Reference Data snapshot

## Comments

- Done. Sample Bills live at `/samples/<id>` so each page is prerendered; `/` shows the default sample.
- The sample Bill is structured data, not a PDF; PDF samples arrive with ticket 11.
