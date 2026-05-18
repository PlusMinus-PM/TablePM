# TablePM (`Table±`) — The Ecosystem-Native Workspace Studio & Orchestration Center

<p align="center">
  <img src="https://img.shields.io/badge/Ecosystem-±-vibrantgreen?style=for-the-badge" alt="Ecosystem Standard" />
  <img src="https://img.shields.io/badge/Compliance-CorePM_0.1.0-blue?style=for-the-badge" alt="CorePM Compliance" />
  <img src="https://img.shields.io/badge/Architecture-Tauri_Rust_TS-9437ff?style=for-the-badge" alt="Architecture" />
  <img src="https://img.shields.io/badge/Status-Specification--First-orange?style=for-the-badge" alt="Status" />
</p>

---

## 1. Executive Summary & Core Philosophy

**TablePM (`Table±`)** is the canonical, ecosystem-native workspace studio, orchestration dashboard, and operational command center for the `±` ecosystem. 

TablePM is **not** an Electron-heavy IDE clone, a generic text editor with tabs, or an AI-wrapped code generator. In alignment with **CorePM 0.1.0** laws, TablePM is designed as a **visual systems control panel** and an **observability workspace**—a dedicated cockpit engineered to orchestrate and visualize complex monorepos, execution graphs, compiler pipelines, package dependencies, and real-time execution tracing.

While TablePM provides modern editor features (standard text editing, file tree explorer, interactive terminal, and language integration), its primary purpose is to elevate the **`±` ecosystem** into a highly visual, completely observable, and deeply integrated environment:

*   **Workspace Topology:** Rendering active dependency DAGs across local monorepos instead of static folder files.
*   **Orchestration Command Center:** Live execution graphs of **VectorPM** pipelines showing step-by-step state, logs, and telemetry.
*   **observability Layer:** Centralized diagnostics aggregation, memory/CPU traces, and timing profiles for all compiler and VM processes.
*   **Ecosystem Integrations:** Native, deep-level interfaces for **OriginPM**, **VectorPM**, **PkgPM**, **FormatPM**, and **LSPPM**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        TablePM Studio (Tauri Window)                   │
│                                                                        │
│  ┌───────────────────────┐ ┌───────────────────┐ ┌──────────────────┐  │
│  │   WORKSPACE TREE      │ │  SYSTEMS CANVAS   │ │ PERFORMANCE GRID │  │
│  │                       │ │                   │ │                  │  │
│  │  - Package Graph      │ │  - Topology Map   │ │  - Indexing Logs │  │
│  │  - Vector Workflows   │ │  - Vector Execution│ │  - Compiler Tele │  │
│  │  - Active Sources     │ │  - AST Diff Safe  │ │  - Resource usage│  │
│  └───────────────────────┘ └───────────────────┘ └──────────────────┘  │
└─────────────────────────────────────▲──────────────────────────────────┘
                                      │
                         (Stdio JSON-RPC & Event Streams)
                                      │
┌─────────────────────────────────────▼──────────────────────────────────┐
│                      Tauri Native Host (Rust Backend)                  │
│                                                                        │
│   ┌────────────────────┐   ┌────────────────────┐   ┌────────────────┐ │
│   │ Process Manager    │   │ Indexer & Crawler  │   │  Tauri Bridges │ │
│   │ (Spawn & Trace VM) │   │ (Package DAG Sync) │   │  (IPC Router)  │ │
│   └────────────────────┘   └────────────────────┘   └────────────────┘ │
└─────────────────────────────────────▲──────────────────────────────────┘
                                      │
                         (Local Stdio Spawn Coordinates)
                                      │
            ┌─────────────────────────┼─────────────────────────┐
            ▼                         ▼                         ▼
      ┌───────────┐             ┌───────────┐             ┌───────────┐
      │   LSPPM   │             │  FormatPM │             │   PkgPM   │
      │ (Server)  │             │ (Engine)  │             │ (Sandbox) │
      └───────────┘             └───────────┘             └───────────┘
```

---

## 2. Core Architectural Pillars

TablePM implements a lightweight, high-performance visual runtime constrained by these architectural principles:

1.  **Lightweight Native Runtime:** Powered by a **Tauri v2 + Rust** backend and a **TypeScript/React** frontend. This ensures a sub-20MB application bundle, sub-50MB idle memory footprint, and native OS responsiveness, avoiding the multi-gigabyte bloat of Electron.
2.  **GPU-Accelerated Visualization:** Package dependency graphs, VectorPM execution pipelines, and workflow timelines are rendered on a GPU-accelerated canvas (via HTML5 Canvas/WebGL2), ensuring butter-smooth panning and zooming even in massive workspaces with 10,000+ nodes.
3.  **Readability-First Systems Design:** UI typography relies on modern sans-serif typefaces (e.g., Google Fonts' **Inter** and **Outfit**) paired with high-contrast monospace displays (**Fira Code**). Visual spaces prioritize information density, dark-first palettes, and dashboard clarity over empty minimalist spacing.
4.  **Deterministic Subprocess Orchestration:** All compiler (`OriginPM`), runtimes (`VectorPM`), package managers (`PkgPM`), and formatters (`FormatPM`) are spawned as local sandboxed processes. TablePM pipes stdout/stderr streams into structured JSON records, transforming logs into interactive trace nodes.
5.  **Telemetry-Free Compliance:** TablePM contains zero remote tracking, telemetry, cloud dependencies, or external web beacons. Every analysis, rendering, compilation, and execution runs strictly offline on the developer's machine.

---

## 3. High-Fidelity Directory Structure

The TablePM project is structured to enforce a strict separation between UI systems, OS subprocess coordination, workspace crawlers, and performance benchmarking suites:

```text
Table±/
├── COREPM_REFERENCE              # Baseline compliance file for CorePM 0.1.0
├── manifest.yaml                 # Master workspace package manifest
├── README.md                     # Executive System Overview & Master Architecture (This File)
├── STUDIO.md                     # Tauri shell, window management, and native bridge specs
├── WORKSPACES.md                 # Monorepo crawler, incremental updates, and indexing specs
├── TOPOLOGY.md                   # Topological rendering, graph layouts, and SVG canvas specs
├── EXECUTION.md                  # VectorPM VM integration, execution tracking, and trace specs
├── DIAGNOSTICS.md                # Unified diagnostics grid and problem resolution specs
├── OBSERVABILITY.md              # Indexing metrics, process logging, and performance specs
├── INTEGRATIONS.md               # First-party engine interface bridges (LSPPM, FormatPM, PkgPM)
├── ROADMAP.md                    # Core stabilization phases, benchmarks, and validation tests
│
├── studio/                       # Core studio systems and Tauri backend
│   ├── src/                      # Tauri Rust source files
│   │   ├── main.rs               # Application entry and windows orchestrator
│   │   ├── process.rs            # Sandboxed process spawner and stream reader
│   │   └── bridge.rs             # IPC command router matching UI events
│   └── Cargo.toml                # Rust dependencies configuration
│
├── workspace/                    # Workspace file crawlers and package DAG handlers
│   ├── scanner.ts                # Incremental file tree crawler
│   └── indexer.ts                # Package graph resolver and dependency sorter
│
├── topology/                     # Topology maps and interactive canvas engines
│   ├── canvas.ts                 # WebGL2/Canvas graph renderer
│   └── layout.ts                 # Force-directed topological graph sorting engine
│
├── workflows/                    # VectorPM execution pipeline visuals
│   ├── pipeline_graph.ts         # Live workflow execution graph builder
│   └── execution_trace.ts        # Telemetry parsing and step timeline tracker
│
├── diagnostics/                  # Unified diagnostic aggregates
│   ├── aggregator.ts             # Compiler, VM, formatter, and linter diagnostic sink
│   └── grid_filter.ts            # Fast, stable sorting and coordinate filter rules
│
├── observability/                # Telemetry capture and log parsing
│   ├── log_parser.ts             # NDJSON ecosystem telemetry stream parser
│   └── metrics.ts                # Benchmarking and indexing speed tracker
│
├── runtime/                      # Tauri subprocess state coordinator
│   └── runner.ts                 # Execution sandbox spawner and process controller
│
├── package/                      # Package graph and lockfile components
│   ├── audit.ts                  # PkgPM dependency capability whitelist validator
│   └── lock_watcher.ts           # Lockfile integrity and sorting compliance inspector
│
├── formatting/                   # Formatting integration features
│   ├── formatter.ts              # FormatPM workspace coordinator
│   └── ast_diff.ts               # AST syntax-equivalence live diff visualizer
│
├── lsp/                          # Language intelligence integration
│   └── client.ts                 # LSPPM stdio client coordinator
│
├── ui/                           # Dark-first Systems Design & CSS framework
│   ├── theme.css                 # Master HSL color tokens and dark palette
│   ├── layout.css                # Multi-pane grid and dashboard layouts
│   ├── components/               # Pure CSS/TS visual control elements
│   │   ├── canvas_nodes.css      # Flow graph node styling sheet
│   │   ├── terminal.css          # Monospace stdout streaming terminal
│   │   └── sidebar.css           # Workspace topology explorer UI stylesheet
│   └── index.html                # Main studio application view
│
├── validation/                   # Scalability and latency benchmark suites
│   ├── latency_test.ts           # Graph rendering and transition timing benchmarks
│   └── memory_perf.ts            # Tauri window allocation memory leakage suite
│
├── tests/                        # Mock environments and stress test harnesses
│   ├── monorepo_stress.ts        # Graph layout stress testing with 5,000 mock packages
│   └── execution_stress.ts       # VM telemetry streaming and recover simulations
│
└── examples/                     # Sandbox workspaces for developer testing
    ├── standard_monorepo/        # Standard monorepo testing target
    └── vector_pipelines/         # VectorPM pipeline testing target
```

---

## 4. Supported Ecosystem Integrations

TablePM coordinates the existing CLI and server binaries to present unified, visual operations:

| Subsystem | Underlying Engine | TablePM Operational Surface |
| :--- | :--- | :--- |
| **OriginPM Compiler** | `Origin±/backend` | Live compile timing profiles, code memory arena bounds visualization, compiler diagnostic grids. |
| **VectorPM VM** | `Vector±/runtime` | Live DAG workflow runs, execution progress bars, step performance traces, crash recovery timeline. |
| **FormatPM Engine** | `Format±/formatter` | Side-by-side formatted preview, cryptographic AST equivalency displays (validating 0 byte-semantic shifts). |
| **PkgPM Package Manager** | `Pkg±/resolver` | Visual package topology trees, capability Whitelist Audits (FS/Network access indicators), lockfile order checker. |
| **LSPPM Server** | `LSP±/lsppm` | Global symbol index maps, cross-project reference panels, structural document navigation trees. |
| **VSCodePM Shell** | `VSCode±` | Parallel state sync, command proxying, and background indexing caches sharing. |

---

## 5. Master Design Philosophy: The Operational Dashboard

TablePM completely rejects the typical text editor visual design. Instead, the UI is styled after **systems control panels** and **telemetry terminals**:

*   **HSL System Colors:** Rich, harmonized system palettes featuring deep slate backdrops, neon operations accents, and calm warning states (defined in [ui/theme.css](file:///c:/Users/Yasin/Downloads/Table±/ui/theme.css)).
*   **Information-Dense Layouts:** Grid systems designed to present workspace explorer, active diagnostics, system logs, and the main topological canvas on a single screen without overlapping panels.
*   **Live Interactive Elements:** Graph elements react instantly to mouse hovering, showing capability parameters, step runtimes, and diagnostic code popovers.
*   **Performance First:** Zero complex transition animations, zero physics-simulated node jiggles on load, and zero visual decorations that do not serve operational diagnostic visibility.

---

## 6. Constitutional Ecosystem Laws Checklist

In compliance with CorePM laws, TablePM's architecture enforces the following security and design parameters:

- [x] **Zero Telemetry Execution:** No analytics engines, tracking pixels, or remote beacons. The application is completely local-first.
- [x] **Process Isolation:** All spawned CLI compilers (`OriginPM`, `VectorPM`) run inside PkgPM-defined sandbox scopes, inheriting local permission whitelists.
- [x] **AST Equivalence Guarantee:** Formatting actions display a cryptographic verification indicating the formatted code generates an identical AST to the original.
- [x] **Sub-15ms Indexing Scans:** Workspace indexing utilizes incremental cache DAGs to scan 1,000 files in under 15 milliseconds.
- [x] **Crash-Resilient UI:** Subprocess crashes (e.g. OriginPM compilation failures or VectorPM panic) are isolated in log buffers and visualized as clean warning nodes without freezing the Studio interface.

---

## 7. Deep-Dive Specification Architecture

To review the specific technical details, APIs, and schemas for each sub-system of TablePM, proceed directly to the detailed architecture guides:

*   [**STUDIO.md**](file:///c:/Users/Yasin/Downloads/Table±/STUDIO.md) — Tauri Shell, Rust-Frontend IPC Bridge, Window Coordination, and native process sandbox interfaces.
*   [**WORKSPACES.md**](file:///c:/Users/Yasin/Downloads/Table±/WORKSPACES.md) — Incremental Monorepo indexing, Workspace crawler loops, dependency DAG builders, and cache sync protocols.
*   [**TOPOLOGY.md**](file:///c:/Users/Yasin/Downloads/Table±/TOPOLOGY.md) — GPU-accelerated package topology rendering, WebGL graph layout designs, and interactive canvas components.
*   [**EXECUTION.md**](file:///c:/Users/Yasin/Downloads/Table±/EXECUTION.md) — VectorPM workflow live runs, execution telemetry, progress tracking, and panic recovery maps.
*   [**DIAGNOSTICS.md**](file:///c:/Users/Yasin/Downloads/Table±/DIAGNOSTICS.md) — Unified diagnostic registry, stable coordinate orderings, multi-source filters, and quick-action visual boards.
*   [**OBSERVABILITY.md**](file:///c:/Users/Yasin/Downloads/Table±/OBSERVABILITY.md) — Process logs aggregator, CPU/Memory telemetry maps, indexing benchmark charts, and profiling telemetry.
*   [**INTEGRATIONS.md**](file:///c:/Users/Yasin/Downloads/Table±/INTEGRATIONS.md) — Complete API specifications for bridges to FormatPM, PkgPM, LSPPM, and VSCodePM.
*   [**ROADMAP.md**](file:///c:/Users/Yasin/Downloads/Table±/ROADMAP.md) — Implementation schedule, latency limits, scaling stress test designs, and project delivery stages.
