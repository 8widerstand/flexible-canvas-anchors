import type { BezierEndpoint } from "../geometry/types";

// Keep unknown metadata intact; only version 1 belongs to this implementation.
// Returning the original object means there is nothing to reset.
export function createEdgeDataWithoutAnchor(
  edgeData: unknown,
  endpoint: BezierEndpoint,
): Record<string, unknown> | null {
  if (!isRecord(edgeData)) return null;
  const metadata = edgeData.flexibleCanvasAnchors;
  if (metadata === undefined) return edgeData;
  if (!isRecord(metadata) || metadata.version !== 1) return null;
  if (!Object.prototype.hasOwnProperty.call(metadata, endpoint)) return edgeData;

  const remaining = { ...metadata };
  delete remaining[endpoint];
  const updated = { ...edgeData };
  if (Object.keys(remaining).every((key) => key === "version")) {
    delete updated.flexibleCanvasAnchors;
  } else {
    updated.flexibleCanvasAnchors = remaining;
  }
  return updated;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
