# TablePM VectorPM Pipeline Execution Engine (`EXECUTION.md`)

This document defines the technical specification for TablePM's **VectorPM Live Pipeline Visualizer**, execution tracing timelines, progress tracking dashboards, and crash recovery panels.

---

## 1. VectorPM Live Telemetry Protocol

TablePM tracks execution by spawning the **VectorPM VM** with a dedicated telemetry streaming flag:
```bash
vpm run pipeline.vpm --telemetry-fd=3
```
Or by capturing structured **NDJSON** records written to `stdout`:

```
[ VectorPM VM ] ──(NDJSON Stream)──► [ TablePM Spawner ] ──► [ Execution Store ]
                                                                       │
                                      ┌────────────────────────────────┴────────────────────────────────┐
                                      ▼                                                                 ▼
                        [ Live Graph Progress State ]                                     [ Scrollback Telemetry Console ]
```

### Telemetry Payload Records (NDJSON Schema)

#### Session Initialized
```json
{
  "timestamp": "2026-05-18T16:45:00.001Z",
  "event": "session_start",
  "session_id": "vpm_session_88f2",
  "pipeline_name": "data_normalization_flow",
  "total_steps": 3,
  "topology": {
    "steps": ["fetch_data", "process_vector", "export_parquet"],
    "edges": [["fetch_data", "process_vector"], ["process_vector", "export_parquet"]]
  }
}
```

#### Step Started
```json
{
  "timestamp": "2026-05-18T16:45:00.050Z",
  "event": "step_start",
  "session_id": "vpm_session_88f2",
  "step": "fetch_data",
  "checkpoint": "c1_fetch_init"
}
```

#### Step Progress Metric
```json
{
  "timestamp": "2026-05-18T16:45:01.200Z",
  "event": "step_progress",
  "session_id": "vpm_session_88f2",
  "step": "fetch_data",
  "percent": 45.0,
  "metrics": {
    "records_processed": 450000,
    "memory_bytes": 12450000
  }
}
```

#### Step Completed
```json
{
  "timestamp": "2026-05-18T16:45:02.500Z",
  "event": "step_success",
  "session_id": "vpm_session_88f2",
  "step": "fetch_data",
  "elapsed_ms": 2450,
  "outputs": {
    "record_count": 1000000,
    "checkpoint_path": ".vpm_checkpoints/c1_fetch_init.chk"
  }
}
```

#### Step Failed (Panic)
```json
{
  "timestamp": "2026-05-18T16:45:03.100Z",
  "event": "step_panic",
  "session_id": "vpm_session_88f2",
  "step": "process_vector",
  "error_code": "VPM302",
  "message": "Divide by zero encountered during vector normalization calculations",
  "checkpoint_resume": ".vpm_checkpoints/c1_fetch_init.chk",
  "stack_trace": [
    "at normalization.vpm:14:24 (normalize_column)",
    "at transform.vpm:8:10 (process_vector)"
  ]
}
```

---

## 2. Live Execution Graph Visualizer

The Systems Canvas switches dynamically to **Workflow Visualization Mode** during pipeline runs. TablePM renders steps as status blocks linked by data pipes:

```text
+-------------------+              +-------------------+              +-------------------+
|  fetch_data       |              |  process_vector   |              |  export_parquet   |
|  [Complete: 2.4s] | ===(1.2M)==> |  [ RUNNING: 45% ] | ===(Pending)=> |  [ Pending ]      |
|  c1_fetch_init    |              |  MEM: 12.4MB      |              |                   |
+-------------------+              +-------------------+              +-------------------+
```

### Visual Node States
1.  **Pending:** Muted slate backdrop `hsl(220, 10%, 15%)`. Dotted data connector lines.
2.  **Running:** Pulsing cyan border `hsl(190, 95%, 45%)`. Moving data connector dashes.
3.  **Complete:** Vibrant emerald green node halo `hsl(145, 80%, 40%)`. Continuous bold connection paths.
4.  **Failed:** Flashing crimson red node border `hsl(0, 85%, 55%)`. Halts down-stream pipeline runs.

---

## 3. Step Execution Trace Panel (Gantt Diagnostics)

Below the canvas viewport, TablePM builds a performance analysis Gantt chart for the running pipeline:

```text
STEP PERFORMANCE TIMELINES
-------------------------------------------------------------------------------------
1. fetch_data      [==============================] 2450ms
2. process_vector                                 [===========! (CRASHED at 1200ms) ]
3. export_parquet                                 [ - Pending -                     ]
-------------------------------------------------------------------------------------
0ms                1000ms              2000ms              3000ms              4000ms
```

This trace calculates exact execution overheads and visualizes performance bottlenecks or data processing spikes across the step sequence.

---

## 4. Crash Observability & Checkpoint Recovery

TablePM handles pipeline failures as recoverable, visual operational events:

```
  (Pipeline execution fails) ───► [ Halt Downstream Steps ]
                                              │
                                              ▼
  (Display detailed error panel) ───► [ Highlight Failure Node & Stack Trace ]
                                              │
                                              ▼
  (Load checkpoint metadata) ───► [ Highlight Checkpoint & Show 'Resume' Controls ]
```

### Checkpoint Recovery Actions
1.  **Checkpoint Highlight:** When a step fails, TablePM maps the `checkpoint_resume` path provided in the panic payload, highlighting the upstream step node that generated the data checkpoint.
2.  **Visual Stack Trace:** Code references in the stack trace are rendered as clickable links, letting developers jump directly to the target line in the source panel.
3.  **Hot Resume:** TablePM presents an interactive **Resume Execution** control panel:

```text
+-----------------------------------------------------------------------------+
| PIPELINE RUN HALTED (VPM302)                                                |
+-----------------------------------------------------------------------------+
| Step 'process_vector' panicked: Divide by zero.                             |
| Upstream checkpoint loaded: '.vpm_checkpoints/c1_fetch_init.chk'            |
|                                                                             |
|  [ EDIT CODE TO FIX ]  -or-  [ RESUME FROM LAST CHECKPOINT (c1_fetch_init) ] |
+-----------------------------------------------------------------------------+
```

Clicking **Resume From Checkpoint** restarts the VectorPM engine, reusing the cached checkpoint state to resume execution immediately, bypassing the slow data discovery phase:

```bash
vpm run pipeline.vpm --resume-from=.vpm_checkpoints/c1_fetch_init.chk
```
