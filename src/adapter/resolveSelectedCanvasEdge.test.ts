import { describe, expect, it } from "vitest";
import { resolveSelectedCanvasEdge } from "./resolveSelectedCanvasEdge";

describe("resolveSelectedCanvasEdge", () => {
  const edgeAB = { id: "AB" };
  const edgeAC = { id: "AC" };
  const nodeA = { id: "A" };
  const maps = {
    edges: new Map([[edgeAB.id, edgeAB], [edgeAC.id, edgeAC]]),
    nodes: new Map([[nodeA.id, nodeA]]),
  };

  it("distinguishes unsupported and empty selections", () => {
    expect(resolveSelectedCanvasEdge(maps)).toEqual({ status: "unavailable" });
    expect(resolveSelectedCanvasEdge({ ...maps, selection: new Set() }))
      .toEqual({ status: "none" });
  });

  it("resolves one edge by its live Canvas object identity", () => {
    expect(resolveSelectedCanvasEdge({ ...maps, selection: new Set([edgeAB]) }))
      .toEqual({ status: "selected", edge: edgeAB });
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([{ ...edgeAB }]),
    })).toEqual({ status: "stale" });
  });

  it("rejects multiple edges, nodes, and mixed selections", () => {
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([edgeAB, edgeAC]),
    })).toEqual({ status: "multiple" });
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([nodeA]),
    })).toEqual({ status: "mixed" });
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([edgeAB, nodeA]),
    })).toEqual({ status: "mixed" });
  });

  it("rejects unknown selection members even if an ID matches a live edge", () => {
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([{ ...edgeAB }]),
    })).toEqual({ status: "stale" });
    expect(resolveSelectedCanvasEdge({
      ...maps,
      selection: new Set([{}]),
    })).toEqual({ status: "unknown" });
  });
});
