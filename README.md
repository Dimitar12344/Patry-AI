# UnitLens

UnitLens helps property managers compare move-in and move-out inspections. Walk through an apartment on a phone, review changes on a computer and export a report with paired photos and a prioritized repair list.

## How it works

1. **Load and lock** the room-by-room move-in record from Excel.
2. **Inspect** each item at move-out. Rate it, type or dictate notes and add a photo.
3. **Review** lower ratings. Lens suggests normal wear, damage or maintenance and explains why. The manager confirms or changes each label.
4. **Export** the report as a PDF. It records the manager's decisions and leaves payment responsibility open.

See the [finished report](inspection-report.pdf) from our own inspection of the sample apartment.

## Getting started

Install [Node.js](https://nodejs.org) 22 or newer and [Ollama](https://ollama.com). Start Ollama, then run these commands from the project folder. The first command downloads the model once (about 4 GB).

```sh
ollama pull qwen3.5:4b
node local.cjs
```

Open [UnitLens](http://127.0.0.1:4178) in Chrome and keep the terminal open. On Windows, you can double-click `Start-UnitLens.cmd` instead of running the second command. Local AI requires no API key.

**On a phone**, join the same trusted Wi-Fi network, choose **Use your phone** on Overview and scan the code. The computer runs the model. The connection is unencrypted. Choose **Stop sharing** when finished.

**Without AI**, open `UnitLens.html` directly. Photo comparison and manual labels still work. The file and server versions store inspections separately, so finish in the version you started.

## Try the demo

1. On **Overview**, review the preloaded 26-item Maple Court 210 sample and lock the record. To import the supplied workbook yourself, choose **Load from Excel**.
2. In **Entrance**, rate Door and lock **5**, Walls **4** ("small scuffs near the hooks") and Smoke alarm **1** ("alarm gone, bracket left").
3. In **Practice mode**, select **Fill other rooms**, then **Load kitchen photos** to add three sample pairs. Different angles and dishwasher models can trigger a retake prompt.
4. In **Bathroom**, check the note about a new chip against the unchanged rating. Confirm or revise the rating based on the evidence.
5. In **Review**, choose **Get Lens labels** with local AI running. Check each suggestion, then open **Report** to print or save a PDF. A draft flags incomplete entries, unresolved decisions, conflicts or too few photo pairs.

To try **Dictate notes** in Bathroom, say or paste "Ceiling has a water stain, two out of five. Exhaust fan barely turns, rating two." Check the proposed entries before saving.

## AI and photo analysis

Lens uses Qwen 3.5 4B through Ollama. It inspects photos before reading notes or ratings. The browser highlights one possible change in yellow and requests a retake when views differ too much. Compare both originals, including areas outside the outline.

The app checks the response format and compares the suggestion with a separate text matcher. A disagreement prompts review. If the model gives no label, a rule-based guess appears with low confidence. Confidence levels guide review and do not represent measured probabilities.

## Testing and results

| Check | Result |
| --- | --- |
| [15 new notes](ai-eval-results-final.md), expected labels set before a single run | Lens classified **14 of 15** correctly. Simple word matching classified **7 of 15** correctly. |
| [10 new prepared photo pairs](photo-checks.md), single run | **8 of 10** correct. Two unchanged scenes triggered false alarms. |

The note test used the real model. Automated checks use simulated responses. These small samples cannot establish accuracy across apartments. See [testing methods and earlier results](TESTING.md).

## Limitations and privacy

- Shadows, reflections and camera movement can trigger false alarms. A missing outline does not rule out damage.
- Missing ratings prevent comparison. Improved ratings need no label.
- The browser stores one apartment at a time without sign-in or cloud backup. Locking prevents accidental edits and provides no digital signature.
- Local analysis keeps notes and photos on your devices. Chrome dictation requires internet access and may use an external speech service. The [optional cloud configuration](DEVELOPMENT.md#alternative-model-settings) sends notes and submitted photos to OpenAI.

## Sample data and transparency

The apartment, tenant, dates and ratings come from the hackathon workbook. Other test records are fictional. Some inspection photos show intentionally simulated damage. The floor plan is illustrative. The **About** demo uses a fixed example without running AI.

Use fictional records and authorized photos without people. See [photo sources and usage terms](photos/PHOTO-CREDITS.md).

## Technology and attribution

- Built with assistance from ChatGPT, Codex and Claude.
- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type uses the [SIL Open Font License 1.1](fonts/ARCHIVO-FONT-LICENSE.txt).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase uses the [MIT License](vendor/QRCODE-GENERATOR-NOTICE.txt).

See the [development guide](DEVELOPMENT.md) for model settings, Excel fields, custom items and photo alignment.
