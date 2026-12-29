# AI test results

Model: qwen3.5:4b. 12 made-up notes, no photos. Expected labels were set before the run.

- AI: 12 of 12 correct
- Simple text matching: 1 of 12 correct

| Item | Note | Expected | AI | Text matching | AI reason |
|---|---|---|---|---|---|
| Entrance · Walls | Faint grey rubbing at shoulder height beside the door | Normal wear | Normal wear | none | The evidence describes a faint grey rubbing mark caused by paint transfer, which is consistent with normal wear and tear rather than damage from an event or leak. |
| Living room · Walls | Doorknob went straight through the drywall | Damage | Damage | none | The evidence describes a doorknob penetrating the drywall, which constitutes physical breakage and structural failure rather than gradual wear. |
| Living room · Window and blinds | Blind cord has yellowed from the sun | Normal wear | Normal wear | none | The yellowing of the blind cord is a result of prolonged sun exposure, which constitutes normal cosmetic aging rather than functional failure or damage. |
| Living room · Baseboard heater | Cover is hot but no heat reaches the room, clicking sound inside | Maintenance | Maintenance | none | The clicking sound and lack of heat indicate a malfunction rather than simple wear or damage. |
| Kitchen · Cabinets | Someone carved initials into two cabinet fronts | Damage | Damage | none | The evidence describes intentional carving of initials, which constitutes damage rather than accidental breakage or normal wear. |
| Kitchen · Fridge and stove | Oven glass smashed, pieces still on the floor | Damage | Damage | Damage | The oven glass was smashed with pieces remaining on the floor, indicating a sudden breakage rather than gradual wear. |
| Kitchen · Tap | Handle stiff and limescale around the base, water pressure low | Maintenance | Maintenance | none | The note indicates stiff handling and low water pressure, which are functional issues rather than cosmetic wear or physical damage. |
| Kitchen · Flooring, vinyl | Finish has lost its shine near the sink where people stand | Normal wear | Normal wear | none | The note describes a loss of shine near the sink, which is consistent with normal wear and tear from foot traffic rather than active damage or moisture issues. |
| Bathroom · Bathtub and tiles | Sealant has come away and water seeps behind the tiles | Maintenance | Maintenance | none | Evidence of sealant failure and water seeping behind tiles indicates active moisture intrusion requiring maintenance. |
| Bedroom · Flooring, carpet | Large red paint spill soaked into the pile | Damage | Damage | none | The move-out note describes a large paint spill soaked into the pile, which constitutes damage from an external event rather than gradual wear. |
| Bedroom · Closet | Sliding track worn smooth, door still glides | Normal wear | Normal wear | none | The sliding track is worn smooth but the door still functions, indicating normal wear rather than a malfunction or damage. |
| Balcony · Railing | Rust has eaten through the bolts at the base | Maintenance | Maintenance | none | The note explicitly states rust has eaten through bolts, indicating a structural failure requiring repair. |

Replayed locally with Ollama on the merged photo-inspection revision ac924fb. The earlier ai-backend prompt at 17cbe01 scored 10/12 on the same notes. This small test covers text classification only. The expected labels are used for scoring and never enter the model request. Run node ai-eval.cjs to regenerate the table.
