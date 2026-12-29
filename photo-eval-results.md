# Local photo comparison check

Qwen3.5 4B through Ollama on an RTX 5070. Compared the backend at b198002 with the three-step version using the same 30 generated JPEG pairs. These are development fixtures used during tuning, so this run cannot estimate accuracy on unseen property photos. All cases used an empty note and a fixed score. A flag means the model requested an in-person check for a possible new change. It does not mean the model correctly named the defect.

| Scenario | Pairs | Original new-change flags | Revised new-change flags |
| --- | ---: | ---: | ---: |
| Introduced dark zigzag or irregular mark | 10 | 10 | 10 |
| Unchanged with exposure or shadow variation | 10 | 3 | 0 |
| Same mark on both dates | 5 | 0 | 0 |
| Strong lighting mismatch | 5 | 0 | 0 |

Both versions rejected the five strong lighting mismatches. The revised version requested another six retakes (four unchanged and two pre-existing). It recognized three existing marks and also described two clean pairs as having a pre-existing mark. Some captions named an object instead of a defect. Verify every finding. Median analysis time across the synthetic pairs increased from 0.68 to 1.70 seconds, excluding browser preprocessing.

Both versions rejected the three illustrative kitchen pairs as unsuitable for proving new damage. None provides a confirmed example of new damage. A useful next test is an independent set of real, matched inspection photos with verified outcomes.

## Reproduce

Start Ollama with qwen3.5:4b installed. For this optional benchmark only, install the canvas implementation in a temporary directory and set NODE_PATH to its node_modules directory. Run the commands below in PowerShell from the project root.

    npm install --prefix "$env:TEMP/unitlens-eval" @napi-rs/canvas@1.2.1
    $env:NODE_PATH = "$env:TEMP/unitlens-eval/node_modules"
    node photo-eval.cjs

The script emits one JSON row per pair, including the full observations. For the original run, copy this script into a separate checkout at b198002 and run it there. No extra dependency is needed by the app.
