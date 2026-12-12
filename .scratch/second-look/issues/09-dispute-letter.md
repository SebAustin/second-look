# 09: Choose Findings and get a Dispute Letter

**What to build:** The patient ticks the Findings to contest and receives a Dispute Letter that asks for correction of Errors and a reduction for Negotiable Findings. They can edit it, copy it and download it. Nothing is sent.

**Blocked by:** 05

**Status:** done

- [x] Each Finding has a checkbox; none is preselected for the patient without their action
- [x] The model receives the selected Findings and Evidence, not the Bill
- [x] Errors are worded as correct this or document why it is justified; no allegation of fraud appears
- [x] Negotiable Findings are worded as a request for a reduction, citing the Medicare rate
- [x] The letter states that the Checks apply Medicare rules
- [x] The letter is editable, copyable and downloadable
- [x] The app has no feature that sends the letter anywhere

## Comments

- Built. A pure, tested template builds the letter from the ticked Findings; the model only rewords it. A draft is discarded for the template if it alleges wrongdoing, drops a contested amount, or names a dollar figure that is in no Finding.
- Verified in a browser on the "everything" sample with one Error and one Negotiable Finding ticked: nothing is preselected, the model's wording passed the checks, and the two sections were kept apart.
- Not verified: the Copy and Download buttons were not clicked; the letter panel was not exercised on an uploaded Bill (same component as the samples). The route and the UI have no automated tests; the template and checks do.
- The letter also asks for a corrected itemized bill and for the account to be put on hold during review. Those two requests come from the template, not from a Finding.
