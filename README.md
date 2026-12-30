# UnitLens
UnitLens compares an apartment at move-in and move-out. Doing this by hand is slow, and ordinary wear is easy to mistake for damage. It is made for a property manager who walks through the apartment with a phone and finishes the report on a computer.

1. **Load** the move-in record from Excel, by room, and lock it.
2. **Walk through** each room on a phone or a phone-sized screen: rate each item, add notes by typing or speaking, and take photos.
3. **Review** what changed. Lens, the AI in the app, suggests normal wear, damage or maintenance and says why. The manager accepts or changes every label.
4. **Report**: a summary, a repair list with safety first, and every room with photos from both dates. Print it or save it as a PDF. It shows the labels a person chose and never says who pays.

Items that got better need no label. If a rating is missing, the app says the item can't be compared.

## What the AI does, and how we checked it
Lens is our name for Qwen 3.5 4B, which runs on the computer through Ollama. It describes the photos, reads the notes and suggests a label. A person makes every final decision.

| Test on the real model | Lens | Simple word matching |
|---|---|---|
| [15 new notes](ai-eval-results-final.md), expected answers written first, run once | **14 of 15** | 7 of 15 |
| [12 notes](ai-eval-results.md) used while building | 12 of 12 | 1 of 12 |
| [13 reworded sample notes](ai-eval-results-reworded.md) | 13 of 13 | 11 of 13 |

- The miss in the first test came from one of our own rules, not the model: "has gone dull" was read as a missing item. We fixed the rule afterwards and kept the original score.
- The reworded notes measure consistency only. We added the rule for missing items after the smoke alarm failed in that set.
- The app also checks the AI: answers must fit a fixed format, a second check reads the same note, every suggestion shows a confidence level with a reason, and a rating that doesn't fit its note is flagged.
- When Lens can't tell, the app shows a best guess with low confidence and says what to check. That guess comes from simple rules, not from the model.

## What doesn't work yet
- Photo checks can miss damage or flag a shadow. Large changes of angle, blank walls and dark photos often need a retake. In our [photo checks](photo-checks.md), 15 pairs with no new damage gave no false alarms in the final version and 3 retake requests, and 4 of 5 real crack pairs were flagged. These were recorded just before a last change to where the outline goes. We used these pairs while building it, so they don't show how accurate it is on new apartments. A later set of 20 prepared pairs passed after one fix: the first run had called three old cracks new. On a final set of 10 new pairs, run once, 8 were right. The other two were false alarms where nothing had changed.
- The model is small and can be wrong. Our tests are small too.
- Dictation needs Chrome and an internet connection. The AI and the rest of the app work without one.
- A phone can't run the model itself. It uses the computer on the same Wi-Fi, over a link that is not encrypted.
- One apartment is kept at a time, in one browser. There is no sign-in and no cloud backup.
- The lock on the move-in record prevents accidental changes. It is not a digital signature.

## What is made up
- The apartment, tenant, dates and ratings come from the sample file provided for the hackathon. All other test data is made up.
- Some inspection photos include intentionally simulated damage to demonstrate how UnitLens identifies and compares changes in property condition.
- The floor plan is an illustration, not the real layout.
- The demo on the About page is a fixed example, labelled as one. It doesn't use the AI.
- Automated tests use a simulated model. The scores above come from the real one.

## Start with the free AI
1. Install [Node.js](https://nodejs.org) 22 or newer and [Ollama](https://ollama.com).
2. Download the model once: `ollama pull qwen3.5:4b` (about 4 GB).
3. On Windows, double-click Start-UnitLens.cmd. On a Mac or Linux, run `node local.cjs` and open http://127.0.0.1:4178 in Chrome. Keep the window open.

The model runs on this computer, so there is no API key, no cost, and notes and photos stay local. For a weaker computer, run `ollama pull qwen3.5:2b`, then `node local.cjs 2b`. A paid OpenAI option also exists: set OPENAI_API_KEY and run `node server.cjs` (OPENAI_MODEL picks the model). It sends notes and photos to OpenAI.

**How it checks the AI.** The model first describes the photos without seeing the notes or ratings. If the browser finds the two views too different, the photos cannot be used as proof of new damage. Then it reads the notes and suggests a label. On Review, choose Get Lens labels to do every changed item. The answer must fit a fixed format, labels are only accepted for items whose rating dropped, and a separate text matcher reads the same note. If the two disagree, the item is marked for a closer look. If the model gives no label, the app shows a low-confidence best guess instead. The manager always makes the final choice, and only that choice appears in the report. Editing a note, rating or photo clears the old suggestion.

**Measure it.** `node ai-eval.cjs` runs the AI on the made-up notes in eval-cases.json, compares it with the expected labels and the text matcher (add a model name to test another one), and writes ai-eval-results.md.

## Walk through on a phone, finish on the computer
Start UnitLens with `node local.cjs`, then choose **Use your phone** on the Overview page and scan the code. The phone must be on the same Wi-Fi. Ratings, notes, photos, labels and AI suggestions appear on both screens within a couple of seconds. If the connection drops, the phone keeps working and sends its changes when it is back. The address only answers a phone that has the code, and closes when you choose Stop sharing or stop the program. The link is meant for a trusted home or office network, because it is not encrypted. If Windows asks, allow Node.js on private networks. Set UNITLENS_PHONE_IP if the wrong address is shown. Run `node phone-test.cjs` for the automated checks.

## Without the AI
Opening UnitLens.html directly works without the server. Photo comparison still runs, and you choose the labels yourself. The server and file versions use separate browser storage, so enter the final inspection in one of them. Only use fictional records and authorized photos without people.

## Try the sample
The app loads the Move-in tab for Maple Court 210 from data.js, a transcription of the supplied workbook. The same workbook, or another apartment in the same layout, can be loaded with **Load from Excel** under Move-in record on the Overview page. Start at Entrance. Use Fill other rooms to populate untouched rooms from the Move-out sample for practice. Enter Door and lock 5, Walls 4 (a few small scuffs near the hooks), Smoke alarm 1 (alarm gone, bracket left). Choose **Load kitchen photos** in Practice mode to add three illustrative pairs (8, 10, 12). Items with either photo already attached are skipped. The kitchen angles and dishwasher models differ, so a retake prompt is expected. See [photo credits](photos/PHOTO-CREDITS.md) for sources and terms. Include the credits with the submission.

In Bathroom, check the new chip against the unchanged rating. Confirm the rating or revise it based on evidence. In Review, accept or change each suggested label. Use Report to print or save a PDF. A draft indicates missing entries, unresolved labels, conflicts or insufficient photo pairs. Disable print headers and footers to keep local paths out of the PDF.

## Development
Edit index.html, app.js, model.js or data.js. Run node build.cjs then node test.cjs and node ai-test.cjs (mock provider, no live API cost). Tests use simulated storage and image references. No package installation.
The text matcher uses hand-written examples and compares word overlap. It double-checks the AI and supplies the low-confidence best guess when the AI gives no label. Suggestions need human review.
Built with ChatGPT, Codex and Claude assistance. The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type (SIL Open Font License 1.1, see fonts/ARCHIVO-FONT-LICENSE.txt, which covers only the font). The floor plan layout is illustrative. The scan code uses [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT License, full notice in vendor/QRCODE-GENERATOR-NOTICE.txt, which covers only that file). Attribute photo sources separately when preparing the submission.
## Room dictation
In Walk through, select Bathroom and choose **Dictate notes**. Try saying or pasting the following.

> Ceiling has a water stain, two out of five. Exhaust fan barely turns, rating two. Towel bar pulled out with two large holes, two out of five.

Stop dictation, check the transcript, then choose Review entries. The local parser looks for item names within the selected room and explicit scores like "rating two" or "two out of five". Use one observation per item, naming the item first. Review the proposed splits carefully, particularly when one observation mentions another item. Edit scores or notes, select the items to apply and save. A missing or ambiguous score needs confirmation. Select Unrated if no score is available.

Existing records start unchecked. Replacing an item clears old labels and suggestions while retaining its photos. Browser dictation may use an external speech service and depends on microphone permission and browser support. Use fictional observations only. Typing and pasting work without dictation. No OpenAI key is needed for this step.

Run node voice-test.cjs for simulated speech and entry tests, and node audit-test.cjs for pre-departure checks.

## Browser regression check
Run node build.cjs, then node browser-test.cjs. Open the printed temporary HTML path in Chrome. The page tests the built app in an isolated frame with a unique storage key. It checks room widths, note-only entries, sample records, generated test images, transcript review, label corrections and the report. A PASS title indicates completion. The images are synthetic fixtures and do not belong in the submission. No microphone or paid API request is used. Check print preview separately.

Before recording the demo, use three pairs of permitted photographs and review the actual report. Verify microphone recognition on the device used for the demo and check live model responses with a configured server. Typing a note leaves the rating pending until you choose a score or explicitly select Unrated.

## Loading a move-in record
On the Overview page, choose **Load from Excel** and pick an .xlsx file. The Move-in tab needs the headings Item, Room, What to check, Age at move-in, Rating (1 to 5) and Note, with one item per row. An empty rating means the item was not rated. The address and dates are read from the first tab when it uses the same wording as the sample, and can be corrected before loading.

**Load and lock** freezes the address, dates and move-in ratings and notes. The lock date is shown in the report. Unlocking asks for confirmation. The lock prevents accidental changes. It is not a digital signature.

Loading a file keeps the move-out work of every item whose number, room and name are the same, and says how many others will be deleted. One apartment is kept at a time. The file is read in the browser and is not uploaded.

## Adding an inspection item
The quickest way is to add a row to the Move-in tab and load the file again. To change the built-in list instead:

Add an object with a unique positive integer id, room, name, age, move-in rating b (1–5 or null) and move-in note bn to the items array in data.js. The optional sample object contains a and note for practice mode only. Use plain text names. Run node build.cjs and restart the server so both use the new list. New items use their full name for voice matching. Run node item-test.cjs to exercise a temporary 27th item without modifying the provided apartment.

## Local photo comparison
Add a move-in and move-out photo to the same item. The browser compares the pair immediately, even before a rating or note is entered. Use a similar viewpoint, distance and light. A yellow outline flags one possible change for inspection. No image leaves the browser for this check. Only the separate Check with Lens button can send photos to the configured OpenAI API.

The local algorithm compares brightness patterns, compensates for small camera shifts and screens for mismatched views. It cannot identify the object, determine damage, or rule out defects. Shadows, reflections and camera motion can cause false alarms. Check the edges, fine details and low-contrast areas manually. A fresh photo is recommended for mismatched views. The original images remain unmarked in the report. Run node vision-test.cjs to check synthetic controls. The standalone build embeds the practice photos and their credits.

## Three-step local photo inspection
Qwen inspects each date separately using an item checklist before seeing notes or scores. When the views match, it compares aligned close-ups around the strongest local difference, the shared area of a perspective-aligned pair, or the full views when no crop is available. The browser prepares close-ups only for Ollama and keeps the original evidence intact. The close-up covers one region and can miss damage elsewhere. Check the entire item before accepting a suggestion. See the [photo evaluation and limitations](photo-eval-results.md).

## Comparing different camera angles
Photograph the same flat surface with several distinct details spread across both frames. Keep as much of the area in view as possible. UnitLens automatically estimates a perspective transform from matching patches, checks that it improves the match and compares only the overlapping rectangle. When the comparison says “Perspective aligned”, the yellow outline uses the original move-out coordinates. Check anything outside the overlap in person. After Check with Lens, local Qwen still inspects both originals separately before comparing the temporary matched views.

Large rotations, changes in depth, blank walls, repeating patterns and blocked views can defeat alignment. Follow the retake prompt if it appears. This is a screening aid. A missing outline does not establish that a surface is undamaged.

Run `node perspective-test.cjs` for synthetic geometry checks. Five transforms on two generated textured surfaces give ten unchanged pairs and ten with an added mark. These exercise alignment and mark location independently of Qwen. They do not measure inspection accuracy on real apartments.

## Confidence during review
Walk through and Review show a reason with each confidence level. High requires either a new change seen in both photos that the note agrees with, or agreement with a strong text match and no uncertainty flags. Medium indicates limited support, such as one missing photo or a weak text match. Low flags conflicts, uncertain comparisons or missing suggestions. These are rule-based review cues, not measured probabilities. Both checks read the same note and can both be wrong. The manager still chooses the label. No additional AI requests are made.

## Field checks and limitations

See [photo checks](photo-checks.md) for the 15 development pairs, sources, two false alerts caught during verification and three retakes. Aligned views can hide a mark near an edge. Compare the original photos and inspect the item before deciding. The additional visual checks apply to local Ollama. A second pass may add time. For synthetic photo evaluation only, photo-eval.cjs uses @napi-rs/canvas. The walkthrough does not require this package.
