# No licensed code data in the repository

Medicare's correct-coding files contain CPT codes, which the American Medical Association licenses for internal use and forbids transferring to parties not bound by its agreement. So the repository carries a fetch-and-trim script instead of Reference Data. Whoever runs the app accepts the licence themselves, and the trimmed snapshot stays out of version control. The app never displays CPT descriptions; it shows the code number as printed on the patient's own Bill beside a category label we wrote independently. Tests use a synthetic fixture with invented codes.

## Considered options

- Commit a trimmed subset. This is the simplest to run, but it republishes licensed content.
- Support only letter-prefixed (HCPCS Level II) codes, which are public-use. This is clearly permitted, but most Line Items on a real Bill would go unchecked.

## Consequences

A deployed public demo still uses licensed data outside a CMS programme. That risk was accepted knowingly for the hackathon; a production version needs an AMA licence. The demo and write-up say so, and say that the Checks apply Medicare rules that private insurers are not bound by.
