import type { CanvasRuntime } from "../interface/canvasRuntime";

// Snapshot IDs rather than logging the live Set, which changes as the user clicks.
export function inspectCanvasSelection(
  canvas: Pick<CanvasRuntime, "selection" | "edges" | "nodes">,
) {
  const { selection, edges, nodes } = canvas;
  if (!(selection instanceof Set)) return null;

  const edgeIds: string[] = [];
  const nodeIds: string[] = [];
  let unknownCount = 0;
  for (const item of selection as Set<unknown>) {
    if (item && typeof item === "object" && "id" in item && typeof item.id === "string") {
      if (edges.get(item.id) === item) {
        edgeIds.push(item.id);
        continue;
      }
      if (nodes.get(item.id) === item) {
        nodeIds.push(item.id);
        continue;
      }
    }
    unknownCount++;
  }
  return { edgeIds, nodeIds, unknownCount };
}
