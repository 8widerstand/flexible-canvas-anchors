# FCA-02 — Assign an anchor to the selected edge

## Scope

Replaces the single-connected-edge experiment with assignment to exactly one currently selected
Canvas edge. The native Canvas selection must contain one live edge object and no nodes or unknown
items. A marker selection is bound to the exact Canvas and edge objects where it was made.

The existing marker activation behavior (mouse and keyboard preserve native edge selection) was
validated in FCA-01. FCA-02 adds identity checks around assignment and does not change the marker
interaction or metadata format.

## Implementation

- `resolveSelectedCanvasEdge` distinguishes unavailable, empty, multiple, mixed, unknown, and stale
  selections. A selected object is accepted only when the same object is present in the active
  Canvas edge map.
- Assignment captures the originating Canvas and selected edge when the marker is selected. It
  rechecks the active Canvas and sole selected edge at command time, rejecting changes before any
  render hook or edge data is touched.
- It verifies that the chosen node belongs to the edge and the chosen marker side matches the
  endpoint's native side before replacing the render hook.
- Canvas changes clear the pending assignment.

## Validation

Tested against Obsidian Desktop 1.13.7 in the isolated FCA-01 development vault, using a fixture
with A → B, A → C, B → A, C → A, and unrelated D → E. Native marker click/keyboard preservation
was separately confirmed in FCA-01.

The assignment handler was exercised with each live edge selected and the corresponding marker
assignment:

| Edge | Endpoint on A | Ratio persisted |
| --- | --- | --- |
| A → B | `from` | 80% |
| A → C | `from` | 20% |
| B → A | `to` | 20% |
| C → A | `to` | 80% |
| D → E | — | No metadata |

After save and reopening the Canvas, the four ratios remained on their respective edge endpoints;
D → E remained unchanged. A selection change between marker selection and command execution was
rejected without changing either edge's data. Switching to a second Canvas with identical IDs
cleared the pending assignment.

The runtime selection in this integration check was set to the live edge object before invoking
the assignment handler. Physical mouse and keyboard marker activation remain covered by FCA-01.

## Tests

- `npm test`: 56 tests passed.
- `npm run lint`: passed.
- `npm run build`: passed.
