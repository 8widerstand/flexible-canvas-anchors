# FCA-01 — Native edge selection

**Decision:** Read the active Canvas selection when a marker is activated. No last-selected-edge
cache is needed. If application is deferred, revalidate the Canvas and edge identities before writing.

## Reproduction and observations

Tested on Windows with Obsidian Desktop 1.13.7 and the production plugin build in an isolated
development vault. Playwright drove the desktop app. Two Canvas files used identical node and edge
IDs: AB and AC leave the right side of A for B and C; DE connects two unrelated nodes.

1. Open the first file. Run **Toggle anchor markers** (60 markers). Use **Inspect active canvas
   runtime** and expand the debug log's `selection` snapshot to inspect each state.
2. Click A, click AB, Shift-click AC, Shift-click A, then press Escape.
3. Select AB alone. Activate A's right 20% marker by mouse click. Repeat after reselecting AB
   with the marker focused programmatically and Enter or Space pressed. Repeat for AC.
4. With AC selected, open the second file in a new tab.

`canvas.selection` was a `Set` of live objects. For each member `x`, exactly one of
`canvas.edges.get(x.id) === x` and `canvas.nodes.get(x.id) === x` was true.

| Action | Edge IDs | Node IDs |
| --- | --- | --- |
| Open | — | — |
| Click A | — | A |
| Click AB | AB | — |
| Shift-click AC | AB, AC | — |
| Shift-click A | AB, AC | A |
| Escape | — | — |

The inspection command reported both edges, A, and zero unknown items for the mixed selection.
For timing, the test harness sampled IDs before activation, at entry to `selectAnchor` via a
temporary wrapper, and 120 ms after input. Each cell below lists the sole selected edge.

| Marker activation | Before | Handler | After |
| --- | --- | --- | --- |
| Click | AB | AB | AB |
| Enter | AB | AB | AB |
| Space | AB | AB | AB |
| Click | AC | AC | AC |
| Enter | AC | AC | AC |
| Space | AC | AC | AC |

The new Canvas had an empty selection. The old Canvas still held AC, and the two AC objects were
distinct. The plugin's `selectedAnchor` still referenced A, right, 20%. IDs alone cannot prove
that a pending anchor belongs to the active view.

## Adapter contract for FCA-02

`inspectCanvasSelection` returns `null` for an unavailable or unsupported selection, otherwise
`{ edgeIds, nodeIds, unknownCount }`. An empty selection is distinct from an unavailable one.
An unrecognized object counts as unknown even when its ID matches a live edge.

- Require one edge, zero nodes, and zero unknown items. Validate the runtime edge and ensure
  the marker identifies a single matching endpoint on its current side.
- Bind pending input to the originating Canvas and edge objects. Clear it on view changes.
  At application, re-read the active selection and verify both identities and the endpoint again.
- On any mismatch or unsupported selection, explain why the command cannot apply and skip the
  write. Never guess based on map order or a previously selected edge.
