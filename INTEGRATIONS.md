# TablePM Ecosystem Integrations Architecture (`INTEGRATIONS.md`)

This document defines the technical integration specifications for TablePM's first-class bridges to **PkgPM**, **FormatPM**, **LSPPM**, and **VSCodePM**.

---

## 1. PkgPM Capability Auditing & Security Dashboard

TablePM integrates directly with **PkgPM** (`pkg.js`) to provide visual package capability audits, tracking system access permissions across monorepo packages.

```
  [ manifest.yaml ] ──► [ TablePM Crawler ] ──► [ Capability Whitelist Audit ]
                                                          │
                   ┌──────────────────────────────────────┼──────────────────────────────────────┐
                   ▼                                      ▼                                      ▼
     [ FS: READ_ONLY (Allowed) ]            [ NET: SOCKET (CRITICAL) ]             [ SYS: SPAWN (CRITICAL) ]
     Green security badge                   Amber warning halo                     Magenta alert outline
```

### Visual Capability Badges & Security Warnings
Every package is audited for requested capabilities. TablePM highlights risky permissions in its security panels:

```text
PACKAGE SECURITY AUDITS
-------------------------------------------------------------------------------------
PACKAGE        | CAPABILITIES               | ACCESS   | SECURITY EVALUATION
---------------+----------------------------+----------+-----------------------------
core_logger    | [FS: READ_ONLY]            | Isolated | [SAFE] Minimal access
vector_utils   | [FS: RW], [ENV]            | System   | [WARN] Env variable access
data_fetcher   | [NET: TCP], [FS: RW]       | Sandbox  | [CRITICAL] Raw TCP access
runner_daemon  | [SYS: SPAWN]               | Host     | [CRITICAL] Spawns binaries
-------------------------------------------------------------------------------------
System Alert: 'data_fetcher' requests network access. Verifying signature... [VALID]
```

---

## 2. FormatPM AST-Equivalence Safety Dashboard

TablePM bridges **FormatPM**'s formatting operations, displaying a side-by-side AST Equivalence proof to reassure developers before saving code changes:

```text
+------------------------------------------+------------------------------------------+
| ORIGINAL SOURCE (main.opm)               | FORMATTED SOURCE (main.opm)              |
+------------------------------------------+------------------------------------------+
|  fn process_data(arena: *Arena) {        |  fn process_data(arena: *Arena) {        |
|    let x =  12;                          |      let x = 12;                         |
|     let y = 14;                          |      let y = 14;                         |
|  }                                       |  }                                       |
+------------------------------------------+------------------------------------------+
| [AST SIGNATURE: f893a2]                  | [AST SIGNATURE: f893a2] (100% IDENTICAL) |
+------------------------------------------+------------------------------------------+
|   AST Verification Proof: [PASS] (0 byte-semantic shifts, layout normalized)        |
+------------------------------------------+------------------------------------------+
```

### AST-Equivalence Verification Loop
1.  **Format Request:** When the formatting action is triggered, TablePM sends the source content to FormatPM:
    ```bash
    fmt.cmd --verify-ast --stdin
    ```
2.  **Verify AST Output:** FormatPM formats the code and compares the AST hash of the original code against the AST hash of the formatted code.
3.  **Visual Status Overlay:**
    *   **Identical hashes (AST Match):** Displays a green verification checkmark `[PASS]`, certifying zero semantic shifts.
    *   **Mismatched hashes (AST Shift):** Displays a red alert banner `[FAIL]`, warning of semantic drift. The editor blocks saving the file to protect code safety.

---

## 3. LSPPM Stdio Communication Protocol

TablePM spawns **LSPPM** (`lsp.js`) as a persistent background language server, communicating over standard input/output using standard JSON-RPC 2.0 framing.

### LSPPM IPC Handshake
```
  [ TablePM Studio Shell ] ──────────────(STDIN Handshake)─────────────► [ LSPPM Server Process ]
  - initialize (workspace capabilities)                                  - initializeResponse (AST structures)
  - textDocument/didOpen (active files)                                  - publishDiagnostics (lint results)
```

### Symbol Explorer & Cross-Workspace Search
TablePM leverages LSPPM's indexing engine to populate the **Workspace Symbol Tree**:

```typescript
export interface SymbolNode {
  name: string;
  kind: 'Function' | 'Struct' | 'Trait' | 'Variable';
  filePath: string;
  line: number;
  character: number;
  containerName?: string;
}
```

When a developer searches the workspace, TablePM sends a `workspace/symbol` request:

```json
{
  "jsonrpc": "2.0",
  "id": 142,
  "method": "workspace/symbol",
  "params": {
    "query": "normalize"
  }
}
```
LSPPM responds with a list of matched symbols. TablePM renders these in the sidebar search tree, letting developers jump directly to symbol coordinates.

---

## 4. VSCodePM Coexistence & State Sync Bridge

TablePM coexists with VS Code setups running the **VSCodePM** extension. They synchronize workspace states and diagnostics via a shared cache directory:

```
  [ TablePM Studio ] ───(Reads/Writes Cache)───► [ Local Cache: .pm_workspace/ ] ◄───(Reads/Writes Cache)─── [ VSCodePM Shell ]
  Active focused package                         - active_package.json                                    Cursor line focus sync
  Incremental indices                            - workspace_index.db                                     Incremental indices
```

### Synchronization Protocol Specs
*   **Active Package Synchronization:** TablePM updates `.pm_workspace/active_package.json` whenever a package node is selected:
    ```json
    {
      "focused_package": "core_logger",
      "timestamp": "2026-05-18T16:45:00.001Z"
    }
    ```
*   **Editor Focus Sharing:** VSCodePM monitors this file. When updated, it automatically highlights the targeted package or source directory, ensuring a seamless multi-editor workflow.
*   **Shared Index Database:** TablePM and VSCodePM share a common cache directory `.pm_workspace/workspace_index.db`, avoiding redundant disk scans and background process overhead.
*   **Coexistence Safety:** If both environments attempt to run indexing routines simultaneously, TablePM handles file locking gracefully. The indexer waits for lock releases (`max_retry: 3`) before accessing index files, preventing data corruption.
