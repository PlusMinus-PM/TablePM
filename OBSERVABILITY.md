# TablePM Workspace Observability Architecture (`OBSERVABILITY.md`)

This document defines the architectural specification for TablePM's **Systems Observability Panel**—the operational dashboard tracking indexing performance, process CPU/memory usage, workspace metrics, and telemetry logging streams.

---

## 1. Unified Telemetry Capture Architecture

TablePM establishes a standardized, zero-overhead background logging receiver. It streams local performance telemetry from ecosystem tools using standard Unix sockets or mapped named pipes:

```
  ┌────────────────────────────────────────────────────────┐
  │ TablePM Studio Host process (Tauri Native)             │
  ├────────────────────────────────────────────────────────┤
  │                 Telemetry Stream Router                │
  └───────────────────────────┬────────────────────────────┘
                              │ (Background parsing)
                              ▼
  ┌────────────────────────────────────────────────────────┐
  │ Systems Observability Panel UI Component               │
  ├────────────────────────────────────────────────────────┤
  │  ┌─────────────────────────┐   ┌────────────────────┐  │
  │  │ Performance timelines   │   │ CPU / Memory trace │  │
  │  └─────────────────────────┘   └────────────────────┘  │
  │  ┌─────────────────────────┐                           │
  │  │ Process Logs scrollback │                           │
  │  └─────────────────────────┘                           │
  └────────────────────────────────────────────────────────┘
```

### Telemetry Performance Budgets
To prevent the dashboard itself from consuming system resources, the telemetry pipeline is bound by strict performance limits:
*   **Host Overhead:** CPU usage must remain below **1.5%** during active compilations or pipeline runs.
*   **Idle Overhead:** The dashboard drops its refresh cycle to **0Hz** when no compilation or pipeline is active.
*   **Telemetry Buffer limit:** In-memory trace logs are capped at **5,000 records** per session, discarding older entries to prevent memory leaks.

---

## 2. Workspace Indexing Metrics & Benchmarks

TablePM measures workspace crawl operations to ensure rapid load times in massive monorepos:

```text
WORKSPACE METRICS
-------------------------------------------------------------------------------------
- Workspace Scan Lifetime: 4.8 ms
- Total Files Discovered: 1,424 files
- Active Packages Found: 42 modules
- Dependency Connections: 128 edges
- Average Crawl Latency: 3.3 microseconds/file
- Cache Hits (Incremental): 98.4%
-------------------------------------------------------------------------------------
Index Speed status: EXCELLENT | Database state: Synchronized
```

### Indexing Phases
TablePM visualizes the startup indexing sequence in an interactive phase timeline chart:

```text
STARTUP PERFORMANCE PHASES
-------------------------------------------------------------------------------------
1. Discovery       [====] 0.4ms
2. Crawl           [===================] 1.8ms
3. Parse Metadata  [===========================] 2.1ms
4. Resolve DAG     [===] 0.3ms
5. Render Canvas   [==============] 1.2ms
-------------------------------------------------------------------------------------
Total Workspace Ready Time: 5.8ms
```

---

## 3. Real-Time Resource Tracing (CPU & Memory)

TablePM monitors active compiler processes (`OriginPM`) and VMs (`VectorPM`) to visualize their system footprints:

```text
PROCESS HARDWARE TELEMETRY
-------------------------------------------------------------------------------------
VECTORPM VM (PID: 8472)
- CPU Usage:  [=============>                      ] 32% (1 Core active)
- Memory:     [=======>                             ] 18.2 MB / Arena limit: 128MB
- Disk I/O:   Read: 45MB/s | Write: 12MB/s

LSPPM SERVER (PID: 8473)
- CPU Usage:  [>                                    ] 0.8% (Idle scan)
- Memory:     [=========>                           ] 24.5 MB
-------------------------------------------------------------------------------------
Workspace Total Memory Overhead: 42.7 MB (Ecosystem threshold: 128MB)
```

### Memory Arena Observability
TablePM visualizes **OriginPM Arena Allocator** memory blocks, helping developers detect leaks:

```text
MEM ARENA BLOCKS (OPM)
+-----------------------+-----------------------+-----------------------+
| Block 1 (Static)      | Block 2 (Arena)       | Block 3 (Unallocated) |
| Size: 4MB             | Size: 12MB            | Size: 112MB           |
| Status: ACTIVE [100%] | Status: ACTIVE [34%]  | Status: FREE          |
+-----------------------+-----------------------+-----------------------+
```

---

## 4. Systems Logs Viewer Specification

The Systems Terminal processes streams from all ecosystem compilers, servers, and package tools:

```text
SYSTEMS OBSERVER TERMINAL  [Level: All] [Component: All] [Search Logs]  [Clear Logs]
-------------------------------------------------------------------------------------
16:45:00.001 [PKG] Resolved PkgPM coordinates in 1.4ms
16:45:00.024 [LSP] Indexer completed incremental workspace DAG rebuild (42 packages)
16:45:00.050 [VPM] Starting execution session 'vpm_session_88f2'
16:45:00.051 [VPM] Running step 'fetch_data'...
16:45:01.200 [VPM] [fetch_data] Processed 450,000 records | Heap allocation: 12.4MB
16:45:02.500 [VPM] Step 'fetch_data' succeeded in 2450ms. Saved checkpoint 'c1_fetch'.
16:45:02.512 [OPM] Spawning type verification compiler pass for 'process_vector.opm'...
16:45:03.100 [OPM] [ERR] Type verification failed: Variable escapes arena scope
-------------------------------------------------------------------------------------
[NDJSON logs active] | Stream rate: 4 records/sec | Filter matches: 7
```

### Logs Viewer Interactions
*   **Categorized Logs:** Logs are color-coded based on their source (e.g. `[PKG]` in green, `[LSP]` in cyan, `[OPM]` in magenta).
*   **Instant Jump-to-Source:** Clicking a warning or error code in a log entry navigates the editor panel to the corresponding file line.
*   **JSON Inspections:** Hovering over a log row displays a popover containing the raw JSON telemetry payload, letting developers review the underlying execution context.
