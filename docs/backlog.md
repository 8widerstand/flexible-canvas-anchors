# Flexible Canvas Anchors — MVP backlog

**Release goal:** Create and reconnect Canvas edges at 20%, 50%, or 80% of any side.
Each endpoint keeps its position across moves, resizes, and reopening the file.
Users can return either endpoint to the native midpoint.

## Board

| ID | Ticket | Status | Depends on |
| --- | --- | --- | --- |
| FCA-01 | [Inspect native edge selection](research/edge-selection.md) | Done | — |
| FCA-02 | [Assign an anchor to the selected edge](research/selected-edge-anchor.md) | Review | FCA-01 |
| FCA-03 | Reset one endpoint to the midpoint | In progress | FCA-02 |
| FCA-04 | Move an endpoint to another side | Backlog | FCA-02 |
| FCA-05 | Inspect native create and reconnect gestures | Backlog | FCA-02 |
| FCA-06 | Create an edge using anchors | Backlog | FCA-05 |
| FCA-07 | Reconnect an endpoint using anchors | Backlog | FCA-04, FCA-05 |
| FCA-08 | Validate and release the desktop MVP | Backlog | FCA-03, FCA-06, FCA-07 |

## Working agreement

- Work top to bottom among unblocked tickets. Keep one ticket In progress at a time.
- Move tickets through Backlog → Ready → In progress → Review → Done. Record blockers beside the status.
- Use one branch and PR per ticket, e.g. `spike/fca-01-edge-selection`. Include the ID in the PR title.
- Before review, check the acceptance criteria and attach evidence. For code changes run `npm test`,
  `npm run lint`, and `npm run build`. Test Canvas interactions in a development vault and record the
  Obsidian version, steps, and observed results. Keep internal API access behind adapters.
- Mark Done after validation and merge. Link the PR in the board. A spike delivers documented findings
  and a decision; an unsupported API is a valid finding.

## FCA-01 — Inspect native edge selection

**Question:** Can we reliably identify the edge the user intended when they activate a marker?
Use a fixture with A → B and A → C leaving the same side of A, plus an unrelated D → E.
Investigate selection only; leave edge data and rendering untouched.

- [x] Record what the active Canvas exposes for no selection, a node, one edge, multiple items,
  and a cleared selection. Note any states the native UI cannot produce.
- [x] Select A → B, then activate a marker on A by pointer and keyboard. Record the selected edge ID
  before activation, during the handler, and afterwards. Repeat with A → C.
- [x] Switch Canvas views and check whether the previous selection is still accessible.
- [x] Document observations, version, reproduction steps, and the recommended adapter contract in
  `docs/research/edge-selection.md`. Explain how to avoid stale selections and what to do if selection
  is unavailable. Update FCA-02 if the findings change its scope.

## FCA-02 — Assign an anchor to the selected edge

As a diagram author, I want to separate overlapping edges on the same side of a node.

**Scope:** Replace the current “exactly one edge connected to this node” lookup with the
Canvas-native selected-edge flow. The author selects one edge, then a marker on one of its endpoint
nodes, then runs **Apply selected anchor to connected edge**. Preserve existing anchor geometry and
metadata formats. Do not implement reset, side changes, or drag gestures here.

- [ ] An adapter resolves exactly one selected edge by object identity against the active Canvas
  edge map. No edge, multiple edges, a node/mixed selection, unknown items, or stale edge objects
  produce a specific notice and no data or render-hook changes.
- [ ] Marker selection records its originating Canvas and selected edge object. At application,
  require the same active Canvas and same sole selected edge; reject an edge-selection change
  between marker activation and command execution, even if IDs match in a different Canvas.
- [ ] Assign A → B to 20% and A → C to 80% on A independently. Repeat with incoming edges.
  Leave the unselected edge and the opposite endpoint unchanged.
- [ ] A marker on a node not incident to the selected edge, or on a side different from that
  endpoint's native side, is rejected without modifying edge data or replacing its render hook.
- [ ] Save and reopen the Canvas. Verify the four per-endpoint ratios persist on their respective
  edges and the unrelated edge remains unmodified.

**Out of scope:** Repeating the already validated general move/resize geometry, adding reset or side
changes, and retesting marker mouse/keyboard activation covered by FCA-01.

**Validation evidence:** record the Obsidian version and results for selection states, independent
outgoing/incoming assignments, stale Canvas/edge selection, and reopen in the PR.

## FCA-03 — Reset one endpoint to the midpoint

**Interaction:** Select one edge, then a marker on the endpoint's current side, then run
**Reset selected endpoint to midpoint**. The marker identifies the endpoint; its ratio is ignored.
Reuse FCA-02's selection guards. Remove the selected endpoint's version-1 metadata, rather than
storing an explicit 50% override. Unsupported metadata versions are left intact.

- [ ] Reset either endpoint to 50% and remove its custom override. Preserve the opposite endpoint,
  native edge properties, and unrelated metadata.
- [ ] Repeating the reset is harmless. Reopening the Canvas keeps the endpoint centered.

## FCA-04 — Move an endpoint to another side

- [ ] Assign either endpoint to a marker on another side of its current node. Verify the native
  side, curve, and arrow direction agree with the new position.
- [ ] Reopen with the plugin enabled, then disabled. Verify the chosen ratio when enabled and
  the midpoint of the new side when disabled.

## FCA-05 — Inspect native create and reconnect gestures

- [ ] Trace start, drop, and cancellation for creation and reconnection at two zoom levels.
  Identify when the affected edge and endpoint become identifiable.
- [ ] Document in `docs/research/edge-gestures.md` how to integrate with native gestures, undo,
  and cleanup. Record limitations and update FCA-06 and FCA-07 accordingly.

## FCA-06 — Create an edge using anchors

- [ ] Drag from a 20% marker to an 80% marker. Exactly one edge appears and both anchors survive reopening.
- [ ] A native connection without markers still works. Cancelling leaves no edge or pending assignment.

## FCA-07 — Reconnect an endpoint using anchors

- [ ] Drag either endpoint to a marker on a different node. Only the moved endpoint changes.
  Reopening preserves the new node, side, and ratio.
- [ ] Dropping on a native midpoint clears the old override. Cancelling preserves the original edge.

## FCA-08 — Validate and release the desktop MVP

- [ ] Record results for creation, reconnection, reset, move, resize, undo/redo, and reopening
  with multiple edges at two zoom levels. Resolve release blockers before tagging.
- [ ] Disable and re-enable the plugin. Verify native readability, restored anchors, and no duplicate markers.
- [ ] Update README usage, supported versions, and known limitations. Verify version metadata,
  install the release artifacts in a clean development vault, and publish the tested release.
