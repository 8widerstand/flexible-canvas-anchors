import { describe, expect, it } from "vitest";
import { createEdgeDataWithoutAnchor } from "./createEdgeDataWithoutAnchor";

describe("createEdgeDataWithoutAnchor", () => {
  it.each(["from", "to"] as const)("removes only %s without mutating input", (endpoint) => {
    const opposite = endpoint === "from" ? "to" : "from";
    const metadata = Object.freeze({
      version: 1, from: { ratio: 0.2 }, to: { ratio: 0.8 }, extension: "keep",
    });
    const data = Object.freeze({
      id: "AB", fromSide: "right", toSide: "left", label: "edge",
      otherPlugin: { enabled: true }, flexibleCanvasAnchors: metadata,
    });
    expect(createEdgeDataWithoutAnchor(data, endpoint)).toEqual({
      ...data,
      flexibleCanvasAnchors: { version: 1, [opposite]: metadata[opposite], extension: "keep" },
    });
    expect(metadata[endpoint]).toBeDefined();
  });

  it("removes the empty container and makes repeated reset a no-op", () => {
    const updated = createEdgeDataWithoutAnchor({
      id: "AB", flexibleCanvasAnchors: { version: 1, from: { ratio: 0.2 } },
    }, "from");
    expect(updated).toEqual({ id: "AB" });
    expect(createEdgeDataWithoutAnchor(updated, "from")).toBe(updated);
  });

  it("does not rewrite an edge when that endpoint has no override", () => {
    const data = { flexibleCanvasAnchors: { version: 1, to: { ratio: 0.8 } } };
    expect(createEdgeDataWithoutAnchor(data, "from")).toBe(data);
  });

  it.each([null, [], { flexibleCanvasAnchors: { version: 2, from: { ratio: 0.2 } } }])(
    "rejects unsupported data without interpreting its metadata",
    (data) => expect(createEdgeDataWithoutAnchor(data, "from")).toBeNull(),
  );
});
