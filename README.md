# UnitLens
Open UnitLens.html directly in Chrome or Edge. No installs or API key. The browser stores the inspection locally. Keep using the same file and browser. Only use fictional records and authorized photos without people.

## Try the sample
The app loads the Move-in tab for Maple Court 210 from data.js, a transcription of the supplied workbook. Start at Entrance. Use Fill other rooms to populate untouched rooms from the Move-out sample for practice. Enter Door and lock 5, Walls 4 (a few small scuffs near the hooks), Smoke alarm 1 (alarm gone, bracket left). Add paired move-in and move-out photos for at least three items. No photographs are bundled.

In Bathroom, check the new chip against the unchanged rating. Confirm the rating or revise it based on evidence. In Review, accept or change each suggested label. Use Report to print or save a PDF. A draft indicates missing entries, unresolved labels, conflicts or insufficient photo pairs. Disable print headers and footers to keep local paths out of the PDF.

## Development
Edit index.html, app.js, model.js or data.js. Run node build.cjs then node test.cjs. Tests use simulated storage and image references. No package installation.
The prototype uses a local nearest-neighbour text classifier with hand-written examples based on the practice scenarios. It compares word overlap using cosine similarity. It does not interpret photos, determine responsibility or infer missing ratings. Suggestions need human review and may miss unfamiliar phrasing. The model has not been validated on independent data. Browser storage limits apply.
Built with ChatGPT and Codex assistance. Attribute photo sources separately when preparing the submission.
