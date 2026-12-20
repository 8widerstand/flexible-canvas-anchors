import { describe, expect, it } from "vitest";
import { inspectCanvasSelection } from "./inspectCanvasSelection";

describe("inspectCanvasSelection", () => {
  const edge = { id: "AB" };
  const node = { id: "A" };
  const maps = {
    edges: new Map([[edge.id, edge]]),
    nodes: new Map([[node.id, node]]),
  };

  it("distinguishes an unavailable selection from an empty one", () => {
    expect(inspectCanvasSelection(maps)).toBeNull();
    expect(inspectCanvasSelection({ ...maps, selection: new Set() }))
      .toEqual({ edgeIds: [], nodeIds: [], unknownCount: 0 });
  });

  it("snapshots mixed selections without accepting a foreign edge with the same ID", () => {
    const selection = new Set([edge, node, { ...edge }]);
    const snapshot = inspectCanvasSelection({ ...maps, selection });
    selection.clear();
    expect(snapshot).toEqual({ edgeIds: ["AB"], nodeIds: ["A"], unknownCount: 1 });
  });
});
