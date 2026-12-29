# UnitLens
## Run the copilot
Use Node.js 22 or newer. No dependency installation is necessary. On Windows, run Start-UnitLens.cmd, enter your OpenAI API key at the hidden prompt and open http://127.0.0.1:4178 in the same computer's browser. Keep the terminal open. Press Ctrl+C to stop. The launcher only sets the key for this session. Do not add keys to source files or share them. If OPENAI_API_KEY is already set, run node server.cjs directly. OPENAI_MODEL optionally selects another compatible model before launch.

Select a move-out photo and choose Analyze with photos before scoring to get observations. Add both dates for comparison. Enter a rating and notes, then analyze again to get a classification. Editing evidence clears stale suggestions. The manager chooses the report label. Each Analyze click sends this item's original and current records plus its attached photos to the OpenAI Responses API using gpt-5.4-mini by default. Only use permitted fictional data and photos with no identifiable people. API usage can incur charges. Review suggestions carefully. If analysis fails, the local classifier remains available.

## Local mode
Open UnitLens.html directly in Chrome or Edge for text matching without an API key. The server and file versions use separate browser storage. The browser stores the inspection locally. Keep using the same file and browser. Only use fictional records and authorized photos without people.

## Try the sample
The app loads the Move-in tab for Maple Court 210 from data.js, a transcription of the supplied workbook. Start at Entrance. Use Fill other rooms to populate untouched rooms from the Move-out sample for practice. Enter Door and lock 5, Walls 4 (a few small scuffs near the hooks), Smoke alarm 1 (alarm gone, bracket left). Choose **Load kitchen photos** in Practice mode to add three illustrative pairs (8, 10, 12). Items with either photo already attached are skipped. The kitchen angles and dishwasher models differ, so a retake prompt is expected. See [photo credits](photos/PHOTO-CREDITS.md) for sources and terms. Include the credits with the submission.

In Bathroom, check the new chip against the unchanged rating. Confirm the rating or revise it based on evidence. In Review, accept or change each suggested label. Use Report to print or save a PDF. A draft indicates missing entries, unresolved labels, conflicts or insufficient photo pairs. Disable print headers and footers to keep local paths out of the PDF.

## Development
Edit index.html, app.js, model.js or data.js. Run node build.cjs then node test.cjs and node ai-test.cjs (mock provider, no live API cost). Tests use simulated storage and image references. No package installation.
The standalone fallback uses a local nearest-neighbour text classifier with hand-written examples based on the practice scenarios. It compares word overlap using cosine similarity. It does not interpret photos, determine responsibility or infer missing ratings. Suggestions need human review and may miss unfamiliar phrasing. The model has not been validated on independent data. Browser storage limits apply.
Built with ChatGPT, Codex and Claude assistance. Attribute photo sources separately when preparing the submission.
## Room dictation
In Inspect, select Bathroom and choose **Dictate or paste room notes**. Try saying or pasting the following.

> Ceiling has a water stain, two out of five. Exhaust fan barely turns, rating two. Towel bar pulled out with two large holes, two out of five.

Stop dictation, check the transcript, then choose Review entries. The local parser looks for item names within the selected room and explicit scores like "rating two" or "two out of five". Use one observation per item, naming the item first. Review the proposed splits carefully, particularly when one observation mentions another item. Edit scores or notes, select the items to apply and save. A missing or ambiguous score needs confirmation. Select Unrated if no score is available.

Existing records start unchecked. Replacing an item clears old labels and suggestions while retaining its photos. Browser dictation may use an external speech service and depends on microphone permission and browser support. Use fictional observations only. Typing and pasting work without dictation. No OpenAI key is needed for this step.

Run node voice-test.cjs for simulated speech and entry tests, and node audit-test.cjs for pre-departure checks.

## Browser regression check
Run node build.cjs, then node browser-test.cjs. Open the printed temporary HTML path in Chrome. The page tests the built app in an isolated frame with a unique storage key. It checks room widths, note-only entries, sample records, generated test images, transcript review, label corrections and the report. A PASS title indicates completion. The images are synthetic fixtures and do not belong in the submission. No microphone or paid API request is used. Check print preview separately.

Before recording the demo, use three pairs of permitted photographs and review the actual report. Verify microphone recognition on the device used for the demo and check live model responses with a configured server. Typing a note leaves the rating pending until you choose a score or explicitly select Unrated.

## Adding an inspection item
Add an object with a unique positive integer id, room, name, age, move-in rating b (1–5 or null) and move-in note bn to the items array in data.js. The optional sample object contains a and note for practice mode only. Use plain text names. Run node build.cjs and restart the server so both use the new list. New items use their full name for voice matching. Run node item-test.cjs to exercise a temporary 27th item without modifying the provided apartment.

## Local photo comparison
Add a move-in and move-out photo to the same item. The browser compares the pair immediately, even before a rating or note is entered. Use a similar viewpoint, distance and light. A yellow outline flags one possible change for inspection. No image leaves the browser for this check. Only the separate Analyze action can send photos to the configured OpenAI API.

The local algorithm compares brightness patterns, compensates for small camera shifts and screens for mismatched views. It cannot identify the object, determine damage, or rule out defects. Shadows, reflections and camera motion can cause false alarms. Check the edges, fine details and low-contrast areas manually. A fresh photo is recommended for mismatched views. The original images remain unmarked in the report. Run node vision-test.cjs to check synthetic controls. The standalone build embeds the practice photos and their credits.
