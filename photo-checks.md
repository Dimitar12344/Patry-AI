# Photo checks with local Qwen 3.5 4B

A property manager can use the photos to decide what to inspect again. Only a lower rating calls for a label. A possible mark alone cannot establish who caused it. The manager can correct the suggestion before producing the report.

## What happened in the walkthrough

These are development checks on 15 pairs with no newly introduced damage. Each case used two separate photos, ratings of 4 on both dates, blank notes and a fresh Check with Lens request through Ollama. The test pages supplied photos and fictional records to the normal walkthrough. The browser and model produced the comparisons. No expected answer was supplied to Lens.

| Group | No clear new defect | Mark visible on both dates | Retake | False new damage alert |
|---|---:|---:|---:|---:|
| Motion and reflections | 4 | 0 | 1 | 0 |
| Lighting | 3 | 2 | 0 | 0 |
| Viewpoint | 2 | 1 | 2 | 0 |

The initial viewpoint test raised two false alerts. The aligned images suggested marks on a basket and on patterned fabric, even though the pixel comparison found no localized change and the separate originals showed no obvious defect. Lens now checks a disputed finding against both original views without being told the proposed mark. If the original views agree that the condition is consistent, the interface explains why the alert was withheld. If the evidence still conflicts, it requests verification. This second pass uses the same model and can repeat an error.

For moving fixtures, the extra check considers contents, reflections and normal movement. For uneven lighting, the browser estimates a smooth change in brightness only when matching features support a fixed viewpoint. Lens compares the full photos in that case. The originals are preserved. The rainy window and wider views of the pots and lampshade still needed a retake. A retake leaves the condition unresolved.

These pairs were used during development. They cannot establish accuracy on new apartments or sensitivity to genuine new damage. Separate synthetic tests in perspective-test.cjs exercise localized changes, uneven lighting, obstruction and geometric mismatch without invoking AI. See [earlier synthetic results](photo-eval-results.md) for a separate experiment. For labels, see the [original note test](ai-eval-results.md) and [reworded cases](ai-eval-results-reworded.md). The latter includes a missing alarm whose cause could not be established.

## Repeating the comparisons

Use a separate test inspection. Attach each pair to the named item, leave the note blank, set both scores to 4 and use Check with Lens. For a saved result use Check again with Lens. Count a request for a retake separately from an accepted comparison. A local model version or a new capture may produce a different result.

The lighting and viewpoint tests use [Middlebury 2005](https://vision.middlebury.edu/stereo/data/scenes2005/) and [Middlebury 2006](https://vision.middlebury.edu/stereo/data/scenes2006/) public test scenes. Use HalfSize and Exp1. The lighting test fixes view1. The viewpoint test fixes Illum1. These test images are separate from the apartment photos and are not included in the application.

| Scene | Item | Lighting pair | Camera views |
|---|---|---|---|
| Laundry (2005) | White laundry basket | 1 to 3 | 1 to 2 |
| Wood1 (2006) | Wood shelving | 1 to 2 | 1 to 3 |
| Cloth1 (2006) | Patterned fabric | 2 to 1 | 1 to 4 |
| Flowerpots (2006) | Terracotta flowerpots | 1 to 3 | 1 to 5 |
| Lampshade1 (2006) | Lampshade | 2 to 3 | 1 to 6 |

The motion test used distinct frames from public Wikimedia Commons recordings. Source credits and sampling details follow. The photos used in the fictional apartment are listed separately in [photo credits](photos/PHOTO-CREDITS.md).
    Kitchen tap, unchanged fixture
    Tap-1.png is the move-in test image. Tap-2.png is the move-out test image.
    Distinct frames one second apart, exported as PNG without retouching. These are test images, not actual inspection dates.
    Source: A running tap of water from 2017
    https://commons.wikimedia.org/wiki/File:A_running_tap_of_water_from_2017.webm
    Attribution: Sounds of Changes. Erik Pålsson. Photo and recording by Helena Törnqvist.
    CC BY 3.0 https://creativecommons.org/licenses/by/3.0/
    1.png = move-in, 2.png = move-out. These are separate stills from the same recording, not actual inspection dates.

    2. Ceiling fan | GolhaMedia | CC BY-SA 4.0
    https://commons.wikimedia.org/wiki/File:Slow_motion_ceiling_fan.webm
    https://creativecommons.org/licenses/by-sa/4.0/
    Frames 0 and 5 sampled at 2 fps. Extracted as PNG, limited to 1280 pixels wide. Same license applies to the exported images.

    3. Home washer | Golha | CC BY-SA 4.0
    https://commons.wikimedia.org/wiki/File:Washing_machine_120fps.webm
    https://creativecommons.org/licenses/by-sa/4.0/
    Frames 0 and 3 sampled at 2 fps. Extracted as PNG, limited to 1280 pixels wide. Same license applies to the exported images.

    4. Window | Frank Vincentz | CC BY-SA 3.0
    https://commons.wikimedia.org/wiki/File:Radevormwald_-_Raindrops_on_a_window_08_(1)_ies.webm
    https://creativecommons.org/licenses/by-sa/3.0/
    Frames 0 and 11 sampled at 2 fps. Extracted as PNG, limited to 1280 pixels wide. Same license applies to the exported images.

    5. Laundry room | Fitrah 9131 | CC BY-SA 3.0
    https://commons.wikimedia.org/wiki/File:The_washing_machine_that_is_being_operated.webm
    https://creativecommons.org/licenses/by-sa/3.0/
    Frames 0 and 2 sampled at 2 fps. Extracted as PNG, limited to 1280 pixels wide. Same license applies to the exported images.

## New damage and marker placement

The yellow outline marks a candidate region. For comparable photos with a localized change, UnitLens checks a finer grid for continuous narrow lines and looks for matching features near the same position in the earlier photo. A compact feature with a close match can be suppressed. A solid box shows a comparison candidate. A dashed box highlights an area to inspect in the move-out photo only. Its age is unknown. Unchanged and pre-existing findings have no marker. An outline may cover only a section of a defect. Always check the full photos.

Five genuine laboratory pairs from [CrackQuant](https://doi.org/10.5281/zenodo.18770146) by Lorenz Krefft, Daniel Fröhlich, Ludwig Hoegner and Christoph Dauberschmidt (CC BY 4.0) were cropped around corresponding areas of concrete at different load stages. One earlier crop was rotated. All five areas showed additional cracking. Using local Qwen 3.5 4B, equal scores and blank notes, the initial run found three new cracks, requested one retake and selected an old pit in R5. After the marker changes, R2 through R5 flagged the crack, including the branch in R5. R1 still requested a retake. These are development examples, not a measure of general accuracy.

All results on this page were recorded before one last change: the thin-line search now runs only when the main difference turns out to be an old detail. Without it, the outline on our smoke alarm photo moved away from the missing alarm. The crack pairs have not been repeated since.

For a separate stress test, seven public [Magicman repair pairs](https://magicman.co.uk/examples/) were tested with the repaired photo first. This simulates deterioration. There is no evidence of tenant fault or a real inspection timeline. The original photos are excluded from this repository. Six full views failed the viewpoint or lighting check and the seventh was inconclusive. Six showed a dashed inspection area. The stainless steel sink had no localized box. In five manually selected detail pairs, Lens flagged a dark shower tray mark, missing desk laminate and exposed countertop core. Two needed retakes. The visible mark alone does not establish how the surface was damaged. These detail tests reuse the full-frame examples and are not additional independent cases. The move-out viewer supports hiding the marker during zoom.

## New, old and unusable photos

A last set of prepared pairs, run on the real Qwen 3.5 4B with ratings of 4 on both dates and no notes. The cracks are real photos of walls and concrete. For a "new" crack, the crack was erased from a copy to make the move-in photo. The stain and the holes were drawn on. Each move-out photo has slightly different framing and light.

| Group | First run | After one fix |
|---|---|---|
| New damage: three cracks, a stain, a hole | 5 of 5 | Not repeated |
| The same mark on both dates | 2 of 5 | The three failures passed |
| Unrelated, blurry, dark or covered photos | 5 of 5 asked for a retake | Not repeated |
| Three more old cracks, not used for the fix | | 3 of 3 |
| An old crack plus a new hole, not used for the fix | | 2 of 2 |

In the first run Lens reported three old cracks as new, by repeating its own description of the move-in photo. The app now treats that as the same mark on both dates, unless the photos differ in one specific place. In every pair where an outline was drawn, it was on the damage. Two long cracks had no outline in the first run. The app now outlines a thin crack when it can and says so when it can't.

### Final set

Ten more prepared pairs, run once on the finished version. Nothing was changed afterwards.

| Group | Result |
|---|---|
| New damage: a crack, scratches, a stain, a missing smoke alarm | 4 of 4 |
| The same crack on both dates | 2 of 2 |
| An old crack plus a new hole | 1 of 1 |
| Nothing changed, only light and framing | 1 of 3 |

Both misses were false alarms. Lens pointed to a small dark mark on an unchanged smoke alarm and on an unchanged floor seam. We measured whether a stricter filter could remove them. It would have come too close to hiding the real wall damage in our own inspection, so we left it. When the ratings are equal, a false alarm shows "Check this rating" and no label, so a person looks again.

These are small, prepared sets, so they do not show how accurate Lens is on real apartments. The crack photos come from the DeepCrack dataset, which allows non-commercial research use, and are not included in this project.
