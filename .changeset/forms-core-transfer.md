---
"@gridkitjs/forms-core": minor
---

Adds what a transfer list needs. `TransferDetails` is `ChoiceDetails`
plus `moved`: `"toChosen"`, `"toAvailable"`, `"reorder"`, or `null` for
a change that both added and removed keys; `transferMove` reads it from
two values and `transferDetails` builds the details. `reorderKeys(value,
keys, "up" | "down")` moves keys one place together, and `placeKeys(value,
keys, before)` drops them before another key.

`FormsMessages` gains `available` ("Available"), `chosen` ("Chosen"),
`moveSelected(to)` ("Move selected to Chosen"), `moveAll(to)`, `moveUp`,
`moveDown` and `itemsMoved(count, to)` ("2 items moved to Chosen").
