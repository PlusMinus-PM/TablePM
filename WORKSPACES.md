# TablePM Workspace Graph Architecture (`WORKSPACES.md`)

This document defines the specification for TablePM's workspace crawlers, package graph indexing engines, monorepo dependency graph solvers, and real-time synchronization loops with **LSPPM** and **PkgPM**.

---

## 1. Monorepo Crawling & Indexing Lifecycles

TablePM operates on a **Single-Scan Incremental Model**. When a workspace is loaded, TablePM must construct a complete package directed acyclic graph (DAG) of the monorepo within milliseconds.

```
       [ Workspace Root ]
               │
      (FileSystem Watcher)
               ├────────► Changes in *.opm / *.vpm ────► LSPPM Sync Loop
               └────────► Changes in manifest.yaml ───► Incremental DAG Rebuild
```

### Crawling Rules & Discovery Phase
1.  **Scope Identification:** TablePM crawls the workspace looking for `manifest.yaml` and `pkg.lock` files, establishing package coordinates.
2.  **Configuration Exclusion:** The crawler ignores directory patterns specified in the master exclude list (e.g. `.git`, `.vpm_checkpoints`, `node_modules`).
3.  **Metadata Extraction:** For every package discovered, the crawler parses:
    *   `name`: Global identifier.
    *   `version`: SemVer string.
    *   `dependencies`: Declared targets and version ranges.
    *   `capabilities`: Whitelisted permissions (e.g., networking, filesystem).

---

## 2. Dependency DAG Solver Specification

TablePM represents the monorepo workspace as a Directed Acyclic Graph (DAG):
$$G = (V, E)$$
Where:
*   $V$ is the set of packages (vertices).
*   $E$ is the set of dependency relationships (edges) where $e = (u, v)$ indicates package $u$ depends on package $v$.

### Topological Sorting & Circular Detection
TablePM utilizes Kahn’s Algorithm to resolve compilation and build sequences, identifying circular dependency violations immediately:

```typescript
export interface PackageNode {
  name: string;
  version: string;
  manifestPath: string;
  dependencies: string[];
  capabilities: string[];
}

export function resolveDependencyDAG(packages: Map<string, PackageNode>): {
  order: string[];
  cycles: string[][];
} {
  const inDegree: Map<string, number> = new Map();
  const adjList: Map<string, string[]> = new Map();

  // 1. Initialize structures
  for (const [name, pkg] of packages) {
    inDegree.set(name, 0);
    adjList.set(name, []);
  }

  // 2. Populate dependencies and in-degrees
  for (const [name, pkg] of packages) {
    for (const dep of pkg.dependencies) {
      if (packages.has(dep)) {
        adjList.get(dep)!.push(name);
        inDegree.set(name, inDegree.get(name)! + 1);
      }
    }
  }

  // 3. Queue nodes with 0 in-degree
  const queue: string[] = [];
  for (const [name, degree] of inDegree) {
    if (degree === 0) queue.push(name);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(u);

    for (const v of adjList.get(u)!) {
      inDegree.set(v, inDegree.get(v)! - 1);
      if (inDegree.get(v) === 0) {
        queue.push(v);
      }
    }
  }

  // 4. Identify cycles if nodes remain unresolved
  const cycles: string[][] = [];
  if (order.length < packages.size) {
    // Traverse remaining nodes with inDegree > 0 to extract cyclic chains
    const visited = new Set<string>();
    for (const [name, degree] of inDegree) {
      if (degree > 0 && !visited.has(name)) {
        const path: string[] = [];
        findCycleDFS(name, adjList, visited, path, cycles);
      }
    }
  }

  return { order, cycles };
}

function findCycleDFS(
  node: string,
  adjList: Map<string, string[]>,
  visited: Set<string>,
  path: string[],
  cycles: string[][]
) {
  const index = path.indexOf(node);
  if (index !== -1) {
    cycles.push(path.slice(index));
    return;
  }
  
  path.push(node);
  visited.add(node);

  for (const nextNode of adjList.get(node) || []) {
    findCycleDFS(nextNode, adjList, visited, path, cycles);
  }

  path.pop();
}
```

---

## 3. Incremental Workspace Synchronization Protocol

TablePM does not reload the workspace state when individual files change. Instead, it coordinates with the OS filesystem watcher to handle updates dynamically:

```text
+-----------------------+      File Event       +------------------------------------+
|  OS FS Watcher Event  | ────────────────────► | TablePM Workspace Router           |
+-----------------------+                       +------------------------------------+
                                                                  │
                                            ┌─────────────────────┴────────────────────┐
                                            ▼ (manifest.yaml / pkg.lock)               ▼ (*.opm / *.vpm)
                               +--------------------------+               +--------------------------+
                               | Re-parse Metadata &      |               | Forward to LSPPM         |
                               | Recalculate DAG          |               | (textDocument/didChange) |
                               +--------------------------+               +--------------------------+
                                            │                                          │
                                            ▼                                          ▼
                               +--------------------------+               +--------------------------+
                               | Update Systems Canvas    |               | Render Real-Time         |
                               | (Visual Topology Shifts) |               | Diagnostics Overlays     |
                               +--------------------------+               +--------------------------+
```

### Invalidation & Cache Safety
*   **File Mutations (`*.opm`, `*.vpm`):** The local topology remains untouched. Change events are forwarded to the **LSPPM** JSON-RPC channel, prompting incremental AST recalculations.
*   **Manifest Mutation (`manifest.yaml`):** The dependency solver runs on the affected package node. Only the package and its descendants in the DAG undergo state updates.
*   **Lockfile Mutation (`pkg.lock`):** Triggers a full workspace audit. TablePM verifies the ordering of lock dependencies and alerts the user of any cryptographic signature variations or mismatched hashes.

---

## 4. Synchronization Protocols with LSPPM

TablePM coordinates directly with the **LSPPM** JSON-RPC server over stdio. When a monorepo change is detected, TablePM sends custom notifications to sync boundaries:

```json
{
  "jsonrpc": "2.0",
  "method": "workspace/didChangeWorkspaceFolders",
  "params": {
    "event": {
      "added": [
        {
          "uri": "file:///c:/Users/Yasin/Downloads/Table%C2%B1/packages/new_package",
          "name": "new_package"
        }
      ],
      "removed": []
    }
  }
}
```

Additionally, TablePM reads diagnostic collections broadcasted by LSPPM:

```json
{
  "jsonrpc": "2.0",
  "method": "textDocument/publishDiagnostics",
  "params": {
    "uri": "file:///c:/Users/Yasin/Downloads/Table%C2%B1/packages/core/main.opm",
    "diagnostics": [
      {
        "range": {
          "start": { "line": 12, "character": 4 },
          "end": { "line": 12, "character": 20 }
        },
        "severity": 1,
        "code": "OPM102",
        "message": "Type mismatch: Arena allocated variable cannot escape scope"
      }
    ]
  }
}
```
TablePM captures this payload, resolves the file uri to its corresponding visual package node, and applies a warning halo to the topology map in real time.
