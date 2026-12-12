# Only deterministic Checks produce Findings

A billing office has to answer a Finding that cites a reference-data row, and it can ignore a model's opinion that a charge "looks high". So every Finding is produced by rule code and carries its Evidence. The language model has two jobs, reading a Bill into structured Line Items and wording the Dispute Letter from Findings that already exist. It cannot create, remove or re-score a Finding.

## Considered options

- The model judges the Bill end to end. This is faster to build and catches more kinds of problem, but its output can't be verified and can be wrong in ways the patient can't see.
- The model proposes and rules confirm. Rejected for v1 because it doubles the surface to test inside a 48-hour build for little gain over four fixed Checks.

## Consequences

A model extraction error still becomes a wrong Finding, so extracted Line Items are shown to the patient for correction before any Check runs.
