# Demo video script

The video is `docs/submission/demo-video.mp4` (2 min 4 s, 1920x1080, kept out of git). It was recorded
on the live site with the sample bill, and the narration below is what the voice-over says.
`docs/submission/demo-flow.mjs` is the capture flow, so the video can be re-recorded after a change
to the site. Each take starts one sandbox and makes two Claude calls.

**Intro card** (slide): Hi, this is Second Look. If you've ever opened a medical bill, seen a wall of codes, and just paid it, this one's for you. I'll upload a bill, show you what it catches, and finish with a letter you can actually send.

**Home page** (still): Here's the home page, with a sample bill already checked. The red rows are errors. The blue one is a price worth arguing about.

**Upload** (clip): Let's check a real file. I'll pick a PDF and upload it. It never opens on my server. Sandcovery starts a throwaway sandbox, reads the PDF in there with the network cut off, and then destroys the whole machine.

**Sandbox Receipt** (still): And here's the receipt for that sandbox. When it was created, when it was destroyed, and how it was isolated.

**Review the Line Items** (clip): Claude turned the text into lines, and I get to compare them with the paper before anything else happens. They look right, so I'll run the checks. That part is plain rule code, and the model has no say in what counts as a problem.

**The Findings** (clip): Four findings. A blood test billed twice. A sugar test charged next to the panel that already includes it. And twelve units of an injection where Medicare allows eight.

**The price Finding** (still): This one is my favorite. The chest X-ray costs twelve times the Medicare rate. That is legal, so it is marked "Negotiable". And the app went to the Wellknown index, found a live Medicare fee server, and got the same thirty-three dollars and seven cents.

**Choose and draft** (clip): Now I choose what to fight. Nothing is ticked for me. I'll take these three and ask for the letter.

**The letter** (still): Claude words it, then code checks the draft. Every dollar has to come from a finding, and it can't accuse anyone of anything. I can copy it or print it. There's no send button, and that's deliberate.

**Where it runs** (still): The whole site runs in one BoxLite box. The same audit is also an MCP server, so other agents can call it.

**Outro card** (slide): That's Second Look. Today it reads text PDFs of US itemized bills, and Medicare's rules are a guide, since your insurer may follow different ones. Grab the sample bill and try it. Thanks for watching.
