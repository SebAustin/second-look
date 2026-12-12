# 12: Annotated-ledger interface, accessibility and disclaimers

**What to build:** The whole flow looks like a document someone has checked by hand: a paper-like ledger, margin notes in two colours, serif headings, monospace codes and amounts. It works on a phone and with a keyboard, and it tells the patient what the tool cannot claim. A panel shows what each sponsor technology did in this audit.

**Blocked by:** 09

**Status:** done

- [x] Design tokens are CSS custom properties; no hardcoded palette values in components
- [x] Error and Negotiable are distinguishable without colour alone
- [x] No horizontal overflow at 320, 768, 1024 and 1440 pixels
- [x] The full flow is operable by keyboard with visible focus
- [x] Motion respects reduced-motion preferences
- [x] Disclaimers are present: Medicare rules are not binding on private insurers; not legal or medical advice; production use needs an AMA licence
- [x] A panel shows the Sandbox Receipt, the Cross-Check source and the hosting

## Comments

- Added: a primary "Check your own Bill" action in the header; a "What did the work" panel naming the Checks, the Reference Data sources, Sandcovery, Wellknown, Claude and BoxLite; a "What this cannot tell you" list including the AMA licence statement; four numbered steps on the upload page; and a phone layout where each Line Item is a two-line card instead of a wide table.
- Checked in the built-in browser: no horizontal overflow on the home page at 320, 375, 768, 1024 and 1440 pixels, nor on the upload page at 320 and 1024. Keyboard focus starts on the primary action and reaches every link, mark and checkbox with a visible outline. Reduced motion is handled globally.
- Not checked: other browsers (Firefox, Safari), a screen reader, colour contrast with a tool, the upload page's later steps on a phone, and Lighthouse.
- The panel describes the technologies generally; the per-upload Sandbox Receipt and per-Finding Cross-Check result are still shown where they occur rather than gathered into the panel.
- Second pass, at the team leader's request: an annotated-bill illustration beside the headline (pen marks drawn in with clip-path, transform and opacity only); pointing at a Finding, by hover or keyboard focus, highlights its Line Items and its note and dims the rest; the Dispute Letter sits on a paper sheet with a Print action that prints only the letter.
- The hero illustration is decorative and hidden from assistive technology. Its animation could not be watched in the built-in browser pane, which does not advance animations; the finished state was checked by forcing the animations to their end. It has not been watched playing in a normal browser.
- Not tested: the Print action's output on paper or as PDF.
