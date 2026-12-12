# Findings come from deterministic Checks, not from the language model

A billing office has to answer a Finding that cites a reference-data row; it does not have to answer a model's opinion that a charge "looks high". So every Finding is produced by rule code and carries its Evidence. The language model is limited to two jobs: reading a Bill into structured Line Items, and wording the Dispute Letter from Findings that already exist. It never creates, removes or re-scores a Finding.

## Considered Options

- **Model judges the Bill end to end.** Faster to build and catches more kinds of problem, but its output can't be verified and can be wrong in ways the patient can't see.
- **Model proposes, rules confirm.** Rejected for v1: it doubles the surface to test inside a 48-hour build for little gain over four fixed Checks.

## Consequences

A model extraction error still becomes a wrong Finding, so extracted Line Items are shown to the patient for correction before any Check runs.
