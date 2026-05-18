# TablePM Implementation Roadmap & Benchmarks (`ROADMAP.md`)

This document defines the implementation phases, latency limits, scalability benchmarks, and verification plans for the development of TablePM.

---

## 1. Phased Stabilization Milestones

TablePM's development is organized into five progressive stabilization phases, ensuring system reliability at every step:

```
  ┌──────────────────────────────────────────────────────────┐
  │ PHASE 1: Native Container Handshake & IPC Bridges        │
  ├──────────────────────────────────────────────────────────┤
  │ PHASE 2: Monorepo Indexing & Shared Workspace Caches     │
  ├──────────────────────────────────────────────────────────┤
  │ PHASE 3: GPU-Accelerated WebGL Topology Canvas           │
  ├──────────────────────────────────────────────────────────┤
  │ PHASE 4: VectorPM Telemetry Traces & Diagnostics Grids    │
  ├──────────────────────────────────────────────────────────┤
  │ PHASE 5: AST Safety Formatting & PkgPM Whitelist Audits │
  └──────────────────────────────────────────────────────────┘
```

### Phase Details

#### Phase 1: Native Container Handshake & IPC Bridges
*   **Deliverables:** Tauri v2 shell, Rust process spawners (`process.rs`), LSPPM stdio client, and the base multi-pane CSS grid layout.
*   **Verification:** Confirm that TablePM launches with an active stdio connection to LSPPM and initiates a successful JSON-RPC handshake under 20ms.

#### Phase 2: Monorepo Indexing & Shared Workspace Caches
*   **Deliverables:** Multi-threaded directory crawler, Kahn's algorithm DAG dependency solver, and the shared `.pm_workspace/` active package state file.
*   **Verification:** Run the scanner on a monorepo with 50+ packages. Confirm that dependency topology cycles are detected and circular warning states are correctly reported.

#### Phase 3: GPU-Accelerated WebGL Topology Canvas
*   **Deliverables:** Canvas renderer canvas stack, zoom/pan transform calculations, force-directed simulation in a Web Worker, and node capability badge decorations.
*   **Verification:** Ensure frame rates remain above **60 FPS** while panning and zooming around a 200-node package graph on low-end hardware.

#### Phase 4: VectorPM Telemetry Traces & Diagnostics Grids
*   **Deliverables:** NDJSON stream parser, Gantt chart pipeline timeline tracker, unified diagnostics store, and stable-sorted diagnostics lists.
*   **Verification:** Stream high-frequency compiler telemetry logs (250 records/sec) during a simulated workflow crash. Confirm that the UI stays responsive and the panic stack trace renders correctly.

#### Phase 5: AST Safety Formatting & PkgPM Whitelist Audits
*   **Deliverables:** FormatPM side-by-side diff previews, AST hash checker, and the PkgPM capability access auditor panel.
*   **Verification:** Test the formatting verification loop. Verify that code saves are blocked when FormatPM reports an AST mismatch.

---

## 2. Latency & Responsiveness Limits

Every feature in TablePM must adhere to strict performance limits to maintain a lightweight system footprint:

| Metric Target | Strict Maximum Boundary | Optimization Strategies |
| :--- | :--- | :--- |
| **Workspace Crawler Scan** | **Sub-15ms** per 1,000 files | Parallel directory walking, incremental metadata caches. |
| **Dependency Sorting (DAG)**| **Sub-2ms** for 500 packages | Kahn's algorithm with pre-indexed dependency matrices. |
| **WebGL Simulation cooling**| **Sub-1.2s** cooldown | Web Worker execution, repulsion calculations off-thread. |
| **Telemetry Rendering Lag** | **Sub-15ms** update overhead | Decoupled UI state stores, requestAnimationFrame loops. |
| **Idle CPU Footprint** | **Sub-1.5%** total overhead | Zero physics loops, background threads sleep when inactive. |
| **Base Memory Footprint** | **Sub-50MB** RAM usage | Lightweight Tauri Rust container, no heavy webview layers. |

---

## 3. Scalability Verification & Stress Testing Plan

To ensure production-grade stability in enterprise monorepos, TablePM runs automated stress tests under [tests/](file:///c:/Users/Yasin/Downloads/Table±/tests/):

### Massive Monorepo Layout Simulation (`tests/monorepo_stress.ts`)
*   **Harness Setup:** Generates a mock monorepo with **5,000 package nodes** and **15,000 dependency edges**.
*   **Test Invariant:** TablePM must index the directory structure, build the dependency DAG, resolve topological compilation tracks, and compile coordinate locations without exceeding 150MB of RAM or freezing the UI thread.

### High-Volume Telemetry Logging Stress (`tests/execution_stress.ts`)
*   **Harness Setup:** Simulates a massive VectorPM execution run that streams **500 NDJSON logging records per second** into TablePM's terminal spawner.
*   **Test Invariant:** The scrollback logging view must filter, format, and render incoming entries in real time, capping memory usage by dropping older log entries once the buffer threshold is exceeded.

### Crash Recovery Resilience Simulation
*   **Harness Setup:** Spawns a series of failing subprocesses, simulating rapid compiler crashes.
*   **Test Invariant:** The spawner must isolate crashes safely. Standard editor features must remain fully functional while the UI displays the crash state node on the Systems Canvas.
