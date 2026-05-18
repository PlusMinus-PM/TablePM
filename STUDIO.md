# TablePM Studio Architecture (`STUDIO.md`)

This document defines the architectural specification of the **TablePM Studio Shell**—the desktop environment running on a lightweight Tauri v2 and Rust native container with a TypeScript-based hardware-accelerated frontend.

---

## 1. Process Coordination & Container Boundaries

Unlike Electron applications which run multiple heavy chromium renderers and a Node.js sidecar, TablePM is engineered under a strict **Isolated Spawner Model** using Rust's async process management.

```mermaid
sequenceDiagram
    participant UI as TS Studio UI
    participant Bridge as Tauri IPC Bridge (Rust)
    participant Spawn as Sandbox Spawn Manager (Rust)
    participant Proc as External Process (OPM/VPM/LSPPM)

    UI->>Bridge: invoke("spawn_process", { command, args, capability_whitelist })
    Bridge->>Spawn: validate_capabilities(capability_whitelist)
    Spawn->>Spawn: apply_process_limits()
    Spawn->>Proc: std::process::Command::spawn()
    Proc-->>Spawn: Process Handle & Pipes (Stdout/Stderr)
    Spawn-->>UI: emit("process_status", { pid, status: "running" })
    
    loop Stream Output
        Proc->>Spawn: Stdout Stream Frame (chunk)
        Spawn->>Spawn: parse_ndjson_telemetry()
        Spawn-->>UI: emit("process_telemetry", { pid, record })
    end
    
    Proc-->>Spawn: Exit Status Code
    Spawn-->>UI: emit("process_status", { pid, status: "exited", exit_code })
```

### Process Spawner Specifications (`studio/src/process.rs`)

The Rust host is the sole authority permitted to interface with the operating system. It coordinates three distinct process scopes:

1.  **LSPPM Daemon (`lsp.js`):** Persistent stdio process. Managed via a persistent read-write loop. Handles JSON-RPC 2.0 frames over a dedicated thread pool.
2.  **VectorPM Executions (`vpm`):** Transient process, spawned on-demand for pipelines. Progress and runtime state are parsed from the process's stdout telemetry stream in real time.
3.  **FormatPM / PkgPM (`fmt.cmd` / `pkg.cmd`):** Quick-lifetime subprocesses. Output is buffered in-memory up to 10MB and returned as a single unified result.

---

## 2. Master Tauri Rust IPC Schema

Tauri commands bridge the UI with the operating system. The following structures represent the strongly typed contracts matching `studio/src/bridge.rs`:

### Spawning Processes
```rust
#[derive(Serialize, Deserialize)]
pub struct SpawnRequest {
    pub command: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub capability_whitelist: Vec<String>,
}

#[derive(Serialize, Deserialize)]
pub struct SpawnResponse {
    pub pid: u32,
    pub session_id: String,
}

#[tauri::command]
pub async fn spawn_process(req: SpawnRequest) -> Result<SpawnResponse, String> {
    // 1. Check folder access inside workspace limits
    // 2. Filter system environment variables (only keep basic PATH and ecosystem vars)
    // 3. Spawns command in background thread and pipes stdout/stderr
}
```

### Incremental File System Crawling
To prevent indexing locks and heavy CPU usage, TablePM offloads filesystem scanning to a multi-threaded Rust crawler inside the Tauri backend:

```rust
#[derive(Serialize, Deserialize)]
pub struct ScanRequest {
    pub workspace_root: String,
    pub exclude_patterns: Vec<String>,
}

#[derive(Serialize, Deserialize)]
pub struct FileEntry {
    pub path: String,
    pub size_bytes: u64,
    pub is_directory: bool,
    pub last_modified: u64,
}

#[tauri::command]
pub async fn scan_workspace(req: ScanRequest) -> Result<Vec<FileEntry>, String> {
    // Multi-threaded directory crawler returning metadata for incremental synchronization
}
```

---

## 3. UI State Management Architecture

The TypeScript frontend is standard-compliant and runs a **single-directional state container** partitioned into four logical stores to decouple rendering from high-frequency telemetry streams.

```text
                                  ┌────────────────────────┐
                                  │   Tauri Event Router   │
                                  └───────────┬────────────┘
                                              │ (NDJSON Telemetry)
                                              ▼
┌────────────────────────────────────────────────────────────────────────┐
│ UI State Orchestrator                                                  │
│                                                                        │
│  ┌─────────────────────────┐               ┌────────────────────────┐  │
│  │     Workspace Store     │               │    Diagnostics Store   │  │
│  │ - File hierarchy tree   │               │ - Active errors list   │  │
│  │ - Package Graph index   │               │ - Sorted coordinates   │  │
│  └────────────┬────────────┘               └───────────▲────────────┘  │
│               │                                        │               │
│               │ (Triggers Layout)                      │ (Updates)     │
│               ▼                                        │               │
│  ┌─────────────────────────┐               ┌───────────┴────────────┐  │
│  │     Topology Store      │               │     Execution Store    │  │
│  │ - Active SVG Nodes      │──────────────►│ - VM telemetries list  │  │
│  │ - Render Matrices       │ (Trace target)│ - Flow progress states │  │
│  └─────────────────────────┘               └────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### Store Schemas & Event Cycles

1.  **Workspace Store:**
    *   *State:* `{ files: FileNode[], packages: PackageMap, activeFile: string | null }`
    *   *Event Loop:* Updates when Tauri emits `workspace_file_changed` or `pkg_manifest_updated`. Emits incremental updates instead of rebuilding the entire tree.
2.  **Topology Store:**
    *   *State:* `{ nodes: Node[], edges: Edge[], transformMatrix: DOMMatrix, selectedPackage: string | null }`
    *   *Event Loop:* Subscribes to package structural changes. Calculates layouts off-thread via a Web Worker.
3.  **Diagnostics Store:**
    *   *State:* `{ globalDiagnostics: DiagnosticRecord[], filteredGrid: DiagnosticRecord[] }`
    *   *Event Loop:* Debounces incoming diagnostic updates from LSPPM. Updates the Diagnostics Grid at a maximum frequency of 60Hz to prevent rendering stutter during compiler runs.
4.  **Execution Store:**
    *   *State:* `{ activeWorkflow: string | null, stepStates: Map<string, StepProgress>, activeLogs: LogRecord[] }`
    *   *Event Loop:* Receives direct NDJSON telemetry buffers from Tauri process streams. Feeds them directly to the terminal component and live pipeline graph.

---

## 4. Multi-Pane Grid & Layout Management

The interface is styled as a high-density, unified systems control board. The layout engine enforces a strictly non-overlapping, multi-pane CSS Grid:

```text
+-----------------------------------------------------------------------------------+
| TABLEPM STUDIO SHELL                                                     [ _ ] [X] |
+------------------------+-----------------------------------------+----------------+
| MONOREPO COORDINATES  | TOPOLOGY CANVAS / WORKFLOW GRAPH        | METRICS PANEL  |
|                        |                                         |                |
| [Search Workspace]     | [Canvas Render Target: WebGL]           | CorePM: 0.1.0  |
|                        |                                         | CPU: 1.2%      |
| v- core/               |   ( Package A )                         | Memory: 42MB   |
|   - pkg.lock           |         |                               | Index: 4.8ms   |
|   - manifest.yaml      |         v                               |                |
|   - main.opm           |   ( Package B ) ---> [ Package C ]      |                |
| v- pipelines/          |                                         |                |
|   - run.vpm            |                                         |                |
+------------------------+-----------------------------------------+----------------+
| OPERATIONAL TERMINAL & TRACES                                    | DIAGNOSTICS    |
|                                                                  |                |
| [vpm_session_88f2] pipeline started.                             | OPM102 Line 12 |
| [vpm_session_88f2] executing step 1/3 (fetch_data)... [OK]       | FMT042 Line 98 |
| [vpm_session_88f2] executing step 2/3 (process_vector)...        | PKG002 pkg.lock|
+------------------------------------------------------------------+----------------+
| Ready | active: run.vpm | LSPPM: connected | FormatPM: safe | telemetry: inactive  |
+-----------------------------------------------------------------------------------+
```

### Layout Styling Invariants (`ui/layout.css`)
*   **Grid Framework:** Built exclusively with CSS Grid and Flexbox. Drag-to-resize operations recalculate relative fractional units (`fr`), ensuring clean responsiveness across physical monitors.
*   **Dashboard Viewports:** No modal dialog overlays are used for system alerts. Warnings and crash reports stream directly into dedicated viewport status banners to prevent interruption of developer focus.

---

## 5. GPU-Accelerated Canvas Rendering Pipeline

Rendering thousands of package coordinates and real-time execution flows in pure HTML DOM elements creates significant layout overhead. TablePM enforces a **GPU-Accelerated WebGL/2D Canvas Pipeline** for the Systems Canvas.

### WebGL Render Pipeline Specifications
*   **Shader Matrices:** Visual elements (nodes, links, state rings) are rendered using customized instanced geometry shaders, translating graph coordinates `(x, y)` through a 3x3 transformation matrix.
*   **Pan & Zoom Matrix:** Drag and mouse-wheel events update a global `DOMMatrix` transformation map. Interaction math is processed on the GPU:
    $$\vec{p}_{canvas} = M_{transform}^{-1} \cdot \vec{p}_{screen}$$
*   **No Physics-Jiggle Loops:** To maintain sub-4% CPU idle constraints, canvas physics (force-directed graphs) run on-demand only when a new package manifest is introduced. Once a stable state is resolved, layout calculations stop immediately, leaving the render loop completely static.
