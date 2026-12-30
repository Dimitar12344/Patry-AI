# UnitLens development guide

See the [quick start](README.md) for local setup and [testing guide](TESTING.md) for verification.

## Building the app

Edit `index.html` and its source scripts, then run `node build.cjs` to regenerate `UnitLens.html`. Restart the server after changing the built-in inspection data.

## Alternative model settings

For a smaller local model, run `ollama pull qwen3.5:2b`, then `node local.cjs 2b`.

**Optional paid OpenAI mode** sends inspection notes and any photos included in AI requests to OpenAI. Use fictional records and authorized sample images only. Set `OPENAI_API_KEY` in the server environment, leave `UNITLENS_LOCAL_MODEL` unset and run `node server.cjs`. Set `OPENAI_MODEL` to override the default model. Keep the key out of source files. The local launcher uses Ollama.

## Phone connection

Choose **Use your phone** on Overview and scan the code on a trusted private network. The connection is unencrypted. If Windows asks, allow Node.js on private networks. Set `UNITLENS_PHONE_IP` if the displayed address is incorrect. Changes made offline sync when the phone reconnects. **Stop sharing** or stop the server to close access.

## Loading a move-in record

On the Overview page, choose **Load from Excel** and pick an .xlsx file. The Move-in tab needs the headings Item, Room, What to check, Age at move-in, Rating (1 to 5) and Note, with one item per row. An empty rating means the item was not rated. The address and dates are read from the first tab when it uses the same wording as the sample, and can be corrected before loading.

**Load and lock** freezes the address, dates and move-in ratings and notes. The lock date is shown in the report. Unlocking asks for confirmation.

Loading a file keeps the move-out work of every item whose number, room and name are the same, and says how many others will be deleted. One apartment is kept at a time. The file is read in the browser and is not uploaded.

## Adding an inspection item

Add a row to the Move-in tab and reload the workbook. To change the built-in list, add an object with a unique positive integer id, room, name, age, move-in rating b (1–5 or null) and move-in note bn to the items array in data.js. The optional sample object contains a and note for practice mode only. Use plain text names. Run `node build.cjs` and restart the server so both use the new list. New items use their full name for voice matching.

## Room dictation

Start each observation with the item name and include an explicit score. Select **Review entries**, check the proposed splits and scores, then select the items to save. Confirm ambiguous scores or choose **Unrated**. Existing records start unchecked. Replacing one clears its labels and suggestions but retains its photos. Pasting a transcript works without microphone access.

## How the app checks suggestions

The text matcher uses hand-written examples and compares word overlap. It double-checks the AI and supplies the low-confidence best guess when the AI gives no label. Suggestions need human review.

Walk through and Review show a reason with each confidence level. High requires either a new change seen in both photos that the note agrees with, or agreement with a strong text match and no uncertainty flags. Medium indicates limited support, such as one missing photo or a weak text match. Low flags conflicts, uncertain comparisons or missing suggestions. These are rule-based review cues, not measured probabilities. Both checks read the same note and can both be wrong. The manager still chooses the label. No additional AI requests are made.

## Photo comparison and alignment

The browser compares brightness patterns and compensates for small camera shifts. It screens for mismatched views and highlights one possible change. This step runs locally, independently of the configured AI provider. The report keeps the original photos unmarked.

Photograph the same flat surface with several distinct details spread across both frames. Keep as much of the area in view as possible. UnitLens automatically estimates a perspective transform from matching patches, checks that it improves the match and compares only the overlapping rectangle. When the comparison says “Perspective aligned”, the yellow outline uses the original move-out coordinates. Check anything outside the overlap in person. After Check with Lens, local Qwen still inspects both originals separately before comparing the temporary matched views.

Large rotations, changes in depth, blank walls, repeating patterns and blocked views can defeat alignment. Follow the retake prompt if it appears. This is a screening aid. A missing outline does not establish that a surface is undamaged.

### Local model review

Qwen inspects each date separately using an item checklist before seeing notes or scores. When the views match, it compares aligned close-ups around the strongest local difference, the shared area of a perspective-aligned pair, or the full views when no crop is available. The browser prepares close-ups only for Ollama and keeps the original evidence intact. The close-up covers one region and can miss damage elsewhere. Check the entire item before accepting a suggestion. See the [photo evaluation and limitations](photo-eval-results.md).
