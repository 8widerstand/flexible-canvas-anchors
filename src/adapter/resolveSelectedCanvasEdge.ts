import type { CanvasRuntime } from "../interface/canvasRuntime";

export type SelectedCanvasEdge =
  | { readonly status: "selected"; readonly edge: { readonly id: string } }
  | {
      readonly status:
        | "unavailable"
        | "none"
        | "multiple"
        | "mixed"
        | "unknown"
        | "stale";
    };

export function resolveSelectedCanvasEdge(
  canvas: Pick<CanvasRuntime, "selection" | "edges" | "nodes">,
): SelectedCanvasEdge {
  const { selection, edges, nodes } = canvas;
  if (!(selection instanceof Set)) return { status: "unavailable" };
  if (selection.size === 0) return { status: "none" };

  const selectedEdges: { readonly id: string }[] = [];
  let selectedNodes = 0;
  for (const item of selection as Set<unknown>) {
    if (!isObjectWithId(item)) return { status: "unknown" };
    if (edges.get(item.id) === item) {
      selectedEdges.push(item);
    } else if (nodes.get(item.id) === item) {
      selectedNodes++;
    } else {
      return { status: "stale" };
    }
  }

  if (selectedNodes > 0) return { status: "mixed" };
  if (selectedEdges.length === 0) return { status: "none" };
  if (selectedEdges.length > 1) return { status: "multiple" };
  const edge = selectedEdges[0];
  return edge === undefined ? { status: "none" } : { status: "selected", edge };
}

function isObjectWithId(value: unknown): value is { id: string } {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "id" in value &&
    typeof value.id === "string";
}
