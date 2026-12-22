import {Notice, Plugin, TextFileView} from "obsidian";
import type {CanvasRuntime} from "./interface/canvasRuntime";
import type {CanvasViewWithRuntime} from "./interface/canvasViewWithRuntime";
import {extractNodeBounds} from "./adapter/extractNodeBounds";
import {inspectCanvasSelection} from "./adapter/inspectCanvasSelection";
import {
  resolveSelectedCanvasEdge,
  type SelectedCanvasEdge,
} from "./adapter/resolveSelectedCanvasEdge";
import {ANCHOR_MARKER_CLASS, renderAnchorMarkers} from "./ui/renderAnchorMarkers";
import {extractNodeElement} from "./adapter/extractNodeElement";
import type {NodeAnchor} from "./model/nodeAnchor";
import {renderEdgeWithAnchor} from "./adapter/renderEdgeWithAnchor";
import {installEdgeUpdatePathHook} from "./adapter/installEdgeUpdatePathHook";
import {isCanvasEdgeRuntime} from "./adapter/isCanvasEdgeRuntime";
import {findEdgeEndpointForNode} from "./adapter/findEdgeEndpointForNode";
import { persistEdgeAnchorMetadata } from "./adapter/persistEdgeAnchorMetadata";
const ANCHOR_CURSOR_OVERRIDE_CLASS = "flexible-canvas-anchors__cursor-override";
import { installPersistedEdgeAnchorHook } from "./adapter/installPersistedEdgeAnchorHook";
import { createEdgeDataWithoutAnchor } from "./adapter/createEdgeDataWithoutAnchor";
import { extractPersistedNodeAnchors } from "./adapter/extractPersistedNodeAnchors";

export default class FlexibleCanvasAnchorsPlugin extends Plugin {
  private readonly anchorMarkers = new Set<HTMLElement>();
  private readonly edgeAnchorOverrideCleanups =
    new Map<string, () => void>();
  private selectedAnchor: NodeAnchor | null = null;
  private selectedAnchorCanvas: CanvasRuntime | null = null;
  private selectedAnchorEdge: object | null = null;
  private selectedAnchorMarker: HTMLElement | null = null;
  private cursorOverrideTarget: HTMLElement | null = null;

  override onload(): void {
    this.app.workspace.onLayoutReady(() => {
      this.restorePersistedEdgeAnchors();
    });

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.clearSelectedAnchor();
        this.restorePersistedEdgeAnchors();
      }));
    this.register(() => {
      this.clearAnchorMarkers();
      this.clearAllEdgeAnchorOverrides();
    });

    this.registerDomEvent(
      this.app.workspace.containerEl,
      "pointermove",
      (event) => {
        this.handleAnchorMarkerPointerMove(event);
      },
      { capture: true },
    );

    this.registerDomEvent(
      this.app.workspace.containerEl,
      "pointerdown",
      (event) => {
        this.handleAnchorMarkerPointerDown(event);
      },
      {
        capture: true,
      }
    )

    this.addCommand({
      id: "show-status",
      name: "Show plugin status",
      callback: () => {
        new Notice("The plugin is active.");
      },
    });

    this.addCommand({
      id: "inspect-active-canvas-runtime",
      name: "Inspect active canvas runtime",
      callback: () => {
        const canvas = this.getActiveCanvasRuntime();

        if (!canvas) {
          new Notice("Open a canvas before running this command.");
          return;
        }

        const nodeBounds = Array.from(canvas.nodes.entries()).map((entry) => {
          const nodeId = entry[0];
          const runtimeNode = entry[1];
          return {
            id: nodeId,
            bounds: extractNodeBounds(runtimeNode)
          }
        })

        console.debug("[Flexible Canvas Anchors] Active Canvas runtime", {
          canvas,
          selection: inspectCanvasSelection(canvas),
          data: canvas.getData(),
          nodes: Array.from(canvas.nodes.entries()),
          edges: Array.from(canvas.edges.entries()),
          nodeBounds,
        });

        new Notice(
          `Canvas runtime: ${canvas.nodes.size} node(s), ${canvas.edges.size} edge(s).`,
        );
      },

    });

    this.addCommand({
      id: "toggle-anchor-markers",
      name: "Toggle anchor markers",
      callback: () => {
        if (this.anchorMarkers.size > 0) {
          this.clearAnchorMarkers();
          new Notice("Anchor markers hidden");
          return;
        }

        const canvas = this.getActiveCanvasRuntime();
        if (!canvas) {
          new Notice("Open a canvas before running showing anchor markers.");
          return;
        }

        let markerCount = 0;

        for (const [nodeId, runtimeNode] of canvas.nodes.entries()) {
          const nodeElement = extractNodeElement(runtimeNode);
          if (!nodeElement) {
            continue;
          }
          const markers = renderAnchorMarkers(nodeElement, nodeId, (anchor, marker) => {
            this.selectAnchor(anchor, marker, canvas);
          });

          for (const marker of markers) {
            this.anchorMarkers.add(marker);
            markerCount++;
          }
        }
        new Notice(`${markerCount} anchor marker(s) shown.`);
      }
    });

    this.addCommand({
      id: "apply-selected-anchor-to-connected-edge",
      name: "Apply selected anchor to connected edge",
      callback: () => {
        const target = this.getSelectedAnchorTarget();
        if (target === null) return;
        const { anchor, canvas, edge, endpoint } = target;

        this.clearEdgeAnchorOverride(edge.id);

        let anchorApplied = false;

        const cleanup = installEdgeUpdatePathHook(edge,
          () => {
            anchorApplied = renderEdgeWithAnchor(
              edge,
              anchor,
            );
          },
        );

        if (!anchorApplied) {
          cleanup();

          new Notice("Could not apply the anchor. For this experiment, select a marker on the edge's current side.",);
          return;
        }

        const isPersisted = persistEdgeAnchorMetadata(
          canvas,
          edge,
          endpoint,
          anchor.position.ratio,
        );

        if (!isPersisted) {
          cleanup();
          new Notice("The anchor could not be persisted.");
          return;
        }

        cleanup();

        const persistedCleanup =
          installPersistedEdgeAnchorHook(edge);

        if (persistedCleanup === null) {
          new Notice(
            "The persisted anchors could not be rendered.",
          );
          return;
        }

        this.edgeAnchorOverrideCleanups.set(
          edge.id,
          persistedCleanup,
        );

        new Notice(`Anchor applied at ${Math.round(anchor.position.ratio * 100)}%.`);
      },
    });

    this.addCommand({
      id: "reset-selected-anchor",
      name: "Reset selected endpoint to midpoint",
      callback: () => {
        const target = this.getSelectedAnchorTarget();
        if (target === null) return;
        const { canvas, edge, endpoint } = target;
        const previous = edge.getData();
        const updated = createEdgeDataWithoutAnchor(previous, endpoint);
        if (updated === null) {
          new Notice("The anchor metadata format is unsupported.");
          return;
        }
        if (updated === previous) {
          new Notice("This endpoint already uses the native midpoint.");
          return;
        }

        this.clearEdgeAnchorOverride(edge.id);
        edge.setData(updated);
        edge.updatePath();
        const cleanup = installPersistedEdgeAnchorHook(edge);
        if (cleanup === null && extractPersistedNodeAnchors(updated).length > 0) {
          // Keep the opposite endpoint intact if its custom rendering cannot be restored.
          edge.setData(previous as Record<string, unknown>);
          const restored = installPersistedEdgeAnchorHook(edge);
          if (restored !== null) this.edgeAnchorOverrideCleanups.set(edge.id, restored);
          new Notice("Could not preserve the opposite anchor. Reset cancelled.");
          return;
        }
        if (cleanup !== null) this.edgeAnchorOverrideCleanups.set(edge.id, cleanup);
        canvas.requestSave();
        new Notice("Selected endpoint reset to the native midpoint.");
      },
    });
  }

  private getSelectedAnchorTarget() {
    const anchor = this.selectedAnchor;
    if (anchor === null) {
      new Notice("Select an anchor marker first.");
      return null;
    }
    const canvas = this.getActiveCanvasRuntime();
    if (canvas === null) {
      new Notice("Open a canvas before editing an anchor.");
      return null;
    }
    if (canvas !== this.selectedAnchorCanvas) {
      new Notice("The selected marker belongs to another canvas. Select a marker in this canvas.");
      return null;
    }
    const selected = resolveSelectedCanvasEdge(canvas);
    if (selected.status !== "selected") {
      new Notice(selectionErrorMessage(selected.status));
      return null;
    }
    if (selected.edge !== this.selectedAnchorEdge) {
      new Notice("The selected edge changed. Select the edge, then choose its anchor again.");
      return null;
    }
    const edge = selected.edge;
    if (!isCanvasEdgeRuntime(edge)) {
      new Notice("The selected edge runtime is unavailable.");
      return null;
    }
    const endpoint = findEdgeEndpointForNode(edge, anchor.nodeId);
    if (endpoint === null) {
      new Notice("The selected edge is not connected to the marker's node.");
      return null;
    }
    if (edge[endpoint].side !== anchor.position.side) {
      new Notice("Choose an anchor on the selected edge's current side of this node.");
      return null;
    }
    return { anchor, canvas, edge, endpoint };
  }

  private getActiveCanvasRuntime(): CanvasRuntime | null {
    const view = this.app.workspace.getActiveViewOfType(TextFileView);
    if (view?.getViewType() !== "canvas") {
      return null;
    }
    return (view as CanvasViewWithRuntime).canvas ?? null;
  }

  private clearAnchorMarkers(): void {
    this.updateCursorOverride(null);
    for (const marker of this.anchorMarkers) {
      marker.remove();
    }

    this.anchorMarkers.clear();
    this.selectedAnchor = null;
    this.selectedAnchorCanvas = null;
    this.selectedAnchorEdge = null;
    this.selectedAnchorMarker = null;
  }

  private handleAnchorMarkerPointerDown(event: PointerEvent): void {
    const marker = this.findAnchorMarkerAtPoint(event);

    if (!marker) return;

    event.stopPropagation();

    if (event.target === marker) return;

    event.preventDefault();
    marker.click(); // trigger addEventListener() in renderAnchorMarkers.ts
  }

  private findAnchorMarkerAtPoint(event: PointerEvent): HTMLElement | null {
    const elementsAtPointer =
      this.app.workspace.containerEl.ownerDocument.elementsFromPoint(
        event.clientX,
        event.clientY,
      );

    const marker = elementsAtPointer.find((element) =>
      element.classList.contains(ANCHOR_MARKER_CLASS),
    );

    if (!marker?.instanceOf(HTMLElement)) {
      return null;
    }

    return marker;
  }

  private selectAnchor(
    anchor: NodeAnchor,
    marker: HTMLElement,
    canvas: CanvasRuntime,
  ): void {
    this.selectedAnchorMarker?.removeClass("is-selected");

    this.selectedAnchor = anchor;
    this.selectedAnchorCanvas = canvas;
    const selectedEdge = resolveSelectedCanvasEdge(canvas);
    this.selectedAnchorEdge =
      selectedEdge.status === "selected" ? selectedEdge.edge : null;
    this.selectedAnchorMarker = marker;

    marker.addClass("is-selected");

    console.debug("[Flexible Canvas Anchors] Selected Anchor", {
      anchor: this.selectedAnchor,
      marker: this.selectedAnchorMarker,
    });
  }

  private clearSelectedAnchor(): void {
    this.selectedAnchorMarker?.removeClass("is-selected");
    this.selectedAnchor = null;
    this.selectedAnchorCanvas = null;
    this.selectedAnchorEdge = null;
    this.selectedAnchorMarker = null;
  }

  private handleAnchorMarkerPointerMove(event: PointerEvent): void {
    if (this.anchorMarkers.size === 0) {
      this.updateCursorOverride(null);
      return;
    }

    const marker = this.findAnchorMarkerAtPoint(event);
    const pointerTarget = event.targetNode;

    if (!marker || !pointerTarget?.instanceOf(HTMLElement) || pointerTarget === marker) {
      this.updateCursorOverride(null);
      return;
    }

    this.updateCursorOverride(pointerTarget);
  }

  private updateCursorOverride(target: HTMLElement | null): void {
    if (this.cursorOverrideTarget === target) {
      return;
    }

    this.cursorOverrideTarget?.removeClass(ANCHOR_CURSOR_OVERRIDE_CLASS);

    this.cursorOverrideTarget = target;

    this.cursorOverrideTarget?.addClass(ANCHOR_CURSOR_OVERRIDE_CLASS);
  }

  private restorePersistedEdgeAnchors(): void {
    this.clearAllEdgeAnchorOverrides();

    const canvas = this.getActiveCanvasRuntime();

    if (canvas === null) {
      return;
    }

    for (const edge of canvas.edges.values()) {
      if (!isCanvasEdgeRuntime(edge)) {
        continue;
      }

      const cleanup =
        installPersistedEdgeAnchorHook(edge);

      if (cleanup === null) {
        continue;
      }

      this.edgeAnchorOverrideCleanups.set(
        edge.id,
        cleanup,
      );
    }
  }

  private clearEdgeAnchorOverride(edgeId: string): void {
    const cleanup =
      this.edgeAnchorOverrideCleanups.get(edgeId);

    if (cleanup === undefined) {
      return;
    }

    this.edgeAnchorOverrideCleanups.delete(edgeId);
    cleanup();
  }

  private clearAllEdgeAnchorOverrides(): void {
    const cleanups = Array.from(
      this.edgeAnchorOverrideCleanups.values(),
    );

    this.edgeAnchorOverrideCleanups.clear();

    for (const cleanup of cleanups) {
      cleanup();
    }
  }
}

function selectionErrorMessage(
  status: Exclude<SelectedCanvasEdge["status"], "selected">,
): string {
  switch (status) {
    case "unavailable":
      return "Canvas edge selection is unavailable.";
    case "none":
      return "Select exactly one edge before choosing its anchor.";
    case "multiple":
      return "Select only one edge before choosing its anchor.";
    case "mixed":
      return "Select one edge only; deselect any selected nodes.";
    case "unknown":
      return "Canvas contains an unsupported selection. Clear it and select one edge.";
    case "stale":
      return "The selected edge is no longer part of this Canvas. Select it again.";
  }
}
