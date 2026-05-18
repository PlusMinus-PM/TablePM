# TablePM Workspace Topology Canvas Spec (`TOPOLOGY.md`)

This document defines the specification for TablePM's **GPU-Accelerated Topology Canvas**, layout engines, node visual hierarchies, interaction coordinates, and package health state indicators.

---

## 1. Visual Aesthetics & Dark-First Theme

TablePM’s design system represents code architectures as functional networks. The typography is clean, modern, and systems-focused. Colors are defined in **HSL Space** to maintain visual balance and legibility against a dark background:

| Aesthetic Dimension | Specification | HSL Token / Color Representation |
| :--- | :--- | :--- |
| **Canvas Backdrop** | Dark slate gray | `hsl(220, 15%, 8%)` |
| **Grid Lines Overlay**| Fine grid gridlines | `hsl(220, 12%, 14%)` |
| **Node Baseline** | Calm background slate | `hsl(220, 10%, 18%)` with subtle outer border |
| **Node Active / Focus**| Interactive focal cyan | `hsl(190, 95%, 45%)` (neon blue) |
| **Healthy State** | Safe, normal status | `hsl(145, 80%, 40%)` (emerald green) |
| **Diagnostic Warn** | Local warning warning | `hsl(45, 90%, 50%)` (amber yellow) |
| **Diagnostic Error**| Critical syntax error | `hsl(0, 85%, 55%)` (crimson red) |
| **Cyclic Dependency**| Fatal DAG loop violation | `hsl(285, 90%, 60%)` (vibrant magenta) |

---

## 2. Interactive SVG/Canvas Render Stack

The topology canvas uses a layered rendering approach. It combines a WebGL background layer for connection lines with an SVG overlay for interactive node elements:

```
┌────────────────────────────────────────────────────────┐
│ Interactive SVG Layer (Pointer Events, Text Nodes)     │
├────────────────────────────────────────────────────────┤
│ High-Frequency Overlay (Focus Rings, Hover Targets)     │
├────────────────────────────────────────────────────────┤
│ WebGL Line/Edge Buffer (Direct connection drawing)     │
├────────────────────────────────────────────────────────┤
│ WebGL Grid Layer (Static HSL grid lines)               │
└────────────────────────────────────────────────────────┘
```

### Canvas Coordinate Transformations
Pan and zoom gestures map screen coordinate matrices directly to the canvas viewport:

```typescript
export interface ViewportTransform {
  x: number;      // Horizontal offset
  y: number;      // Vertical offset
  zoom: number;   // Scale factor (min: 0.1, max: 4.0)
}

export function screenToCanvas(
  screenX: number,
  screenY: number,
  transform: ViewportTransform,
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number } {
  const originX = canvasWidth / 2;
  const originY = canvasHeight / 2;
  return {
    x: (screenX - originX - transform.x) / transform.zoom,
    y: (screenY - originY - transform.y) / transform.zoom
  };
}
```

---

## 3. Force-Directed Layout Specifications

To prevent messy layouts, TablePM uses an off-thread layout engine powered by a Web Worker. This worker runs a **Structured Force-Directed Layout** with hierarchical constraints:

```
  (Input: Unresolved Packages) ────► [ Force-Directed Simulation ]
                                                 │
                                                 ▼
  (Constraint: Sort Monorepo)  ────► [ Apply Topological Layer Forces ]
                                                 │
                                                 ▼
  (Output: Stable Node Map)    ────► [ Freeze Simulator Engine ]
```

### Layout Constraints & Gravity Equations
*   **Layer Separation:** Nodes are arranged horizontally based on their topological compilation order, grouping packages by build depth.
*   **Repulsion Force:** Prevents overlapping nodes:
    $$F_{repulsion}(d) = \frac{k_{repulsion}}{d^2}$$
*   **Attraction Force:** Groups dependent packages together:
    $$F_{attraction}(d) = k_{attraction} \cdot d$$
*   **Simulation Freeze Invariant:** The force simulation runs on a cooling schedule. The simulation ceases entirely when the total velocity vector falls below a threshold ($v_{total} < 0.01$), freeing up CPU resources:
    $$\Delta t \le 1.2s$$

---

## 4. Node Structures & Capability Indicators

Each node in the topology canvas presents a detailed overview of its respective package, displaying diagnostics, test coverage, and capability flags at a glance:

```text
+-------------------------------------------------------------+
|  [H] core_logger | v1.2.0                    [ERRORS: 0]   |
+-------------------------------------------------------------+
|  PATH: /packages/core_logger                               |
|  CAPABILITIES:                                              |
|  [FS: READ-ONLY] [ENV: LOG_LEVEL]                           |
|                                                             |
|  DEPENDENCIES: [stdlib, vector_utils]                       |
+-------------------------------------------------------------+
```

### Capability Badges
TablePM displays a security audit badge for each capability requested in the package's `manifest.yaml`:

*   **`[FS]` (Filesystem):**
    *   *Read-Only:* Silver badge `[FS:R]`.
    *   *Read-Write:* Orange warning badge `[FS:RW]`.
*   **`[NET]` (Network access):**
    *   Red critical warning badge `[NET]`. TablePM visually highlights packages that open raw socket channels.
*   **`[SYS]` (System/Subprocess Spawning):**
    *   Magenta critical warning badge `[SYS]`. Indicates the package can spawn external executables.

---

## 5. Interaction & Focus Chains

Clicking a package node sets off a visual focus chain:

1.  **Direct Focus:** The selected node is highlighted with a cyan ring (`hsl(190, 95%, 45%)`).
2.  **Upstream Highlighting (Dependencies):** Edges and nodes that the focused package depends on are highlighted in green.
3.  **Downstream Highlighting (Dependents):** Edges and nodes that depend on the focused package are highlighted in yellow.
4.  **Diagnostics Synced:** The Diagnostics Panel filters automatically, showing only issues relevant to the selected package node.
