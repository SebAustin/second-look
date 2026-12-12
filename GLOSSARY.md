# Medical bill auditing

The terms used when checking a US itemized medical bill for provable billing errors and contesting them.

## Language

**Bill**:
One itemized document from one provider for one patient visit or stay, listing coded charges. An insurer's Explanation of Benefits is not a Bill.
_Avoid_: Invoice, statement, EOB, claim

**Line Item**:
One charged service on a Bill, carrying a procedure code, service date, units and amount.
_Avoid_: Charge, row, entry

**Check**:
One fixed rule that a Line Item, or a pair of Line Items, either passes or fails. There are four: Duplicate, Unbundling, Price Outlier and Quantity Anomaly.
_Avoid_: Rule, test, validation, audit

**Finding**:
A Line Item, or pair of Line Items, that failed a Check, together with its Evidence.
_Avoid_: Error, issue, flag, violation

**Error**:
A Finding from the Duplicate, Unbundling or Quantity Anomaly Check. The Bill contradicts itself or a coding rule, and the provider is asked to correct it or document why it is justified.
_Avoid_: Mistake, fraud, overcharge

**Negotiable**:
A Finding from the Price Outlier Check. The charge is lawful but far above the Medicare rate, and the provider is asked for a reduction.
_Avoid_: Error, overcharge, overbilling

**Evidence**:
The reference-data row or the Bill's own Line Items that prove a Finding.
_Avoid_: Proof, citation, source, reason

**Reference Data**:
The Medicare rule and rate tables the Checks read, held as a dated snapshot. They are the correct-coding pairs, the units-per-day limits and the fee schedule rates.
_Avoid_: Dataset, database, CMS data

**Cross-Check**:
A second opinion on a Negotiable Finding's Medicare rate, obtained from a live third-party source discovered at audit time. It can confirm a Finding or fail to confirm it, and it cannot create or remove one.
_Avoid_: Verification, validation, lookup

**Sandbox Receipt**:
The record shown to the patient that their Bill file was opened in an isolated, network-less environment and that the environment was destroyed.
_Avoid_: Log, audit trail, proof

**Dispute Letter**:
The draft addressed to the provider that lists the Findings the patient chose to contest. Only the patient approves and sends it.
_Avoid_: Appeal, complaint, email
