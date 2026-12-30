# Testing UnitLens

See the [README](README.md) for the walkthrough and the [development guide](DEVELOPMENT.md) for model settings. Run commands from the repository root with Node.js 22 or newer.

## Automated checks

Run `node build.cjs` first. The automated checks use simulated inputs and model responses. Run the live evaluation separately to measure model performance.

| Command | Coverage |
| --- | --- |
| `node test.cjs` | Core inspection workflow |
| `node ai-test.cjs` | AI integration using a mock provider |
| `node phone-test.cjs` | Phone sharing |
| `node voice-test.cjs` | Simulated dictation and entry review |
| `node audit-test.cjs` | Pre-departure checks |
| `node item-test.cjs` | Temporary 27th inspection item |
| `node vision-test.cjs` | Synthetic photo comparisons |
| `node perspective-test.cjs` | Alignment and mark location on generated surfaces |

## Browser regression check

After building, run `node browser-test.cjs`. Open the printed temporary HTML path in Chrome. The page tests the built app in an isolated frame with a unique storage key. It checks room widths, note-only entries, sample records, generated test images, transcript review, label corrections and the report. A PASS title indicates completion. The images are synthetic fixtures. No microphone or paid API request is used. Check print preview separately.

For a manual check, verify microphone recognition on the intended device, inspect live suggestions and review the printed report with three authorized photo pairs.

## Live evaluation

`node ai-eval.cjs` runs the AI on the made-up notes in eval-cases.json, compares it with the expected labels and the text matcher (add a model name to test another one), and overwrites `ai-eval-results.md`.

The [15 new notes](ai-eval-results-final.md) were scored separately from the [development cases](ai-eval-results.md) and [reworded samples](ai-eval-results-reworded.md).

- The miss in the first test came from one of our own rules, not the model: "has gone dull" was read as a missing item. We fixed the rule afterwards and kept the original score.
- The reworded notes measure consistency only. We added the rule for missing items after the smoke alarm failed in that set.

## Photo evidence

See the [photo checks](photo-checks.md) for development runs, retakes and the final ten prepared pairs. The [synthetic photo evaluation](photo-eval-results.md) uses `photo-eval.cjs` with `@napi-rs/canvas`. The walkthrough does not require this package. Synthetic geometry checks measure alignment and mark location independently of Qwen. They cannot establish accuracy in real apartments.
