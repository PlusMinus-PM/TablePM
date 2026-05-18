# TablePM Unified Diagnostics Registry Spec (`DIAGNOSTICS.md`)

This document defines the specification for TablePM's **Unified Diagnostics Aggregation System**, coordinate sorting rules, diagnostic severity levels, and interactive grid layouts.

---

## 1. Unified Diagnostic Source Aggregation

TablePM compiles diagnostic telemetry streams from five discrete ecosystem sources into a centralized, non-blocking data store:

```
  ┌──────────────────┐
  │ OriginPM Compiler│ ──► [ OPM Diagnostics (Type checks, Arena safety) ] ──┐
  └──────────────────┘                                                       │
  ┌──────────────────┐                                                       │
  │ VectorPM Engine  │ ──► [ VPM Diagnostics (Run pipeline, step bounds) ]  ──┤
  └──────────────────┘                                                       │
  ┌──────────────────┐                                                       │
  │ FormatPM Engine  │ ──► [ FMT Diagnostics (AST equivalency, layout) ]   ──┼─► [ Unified Aggregate Store ]
  └──────────────────┘                                                       │
  ┌──────────────────┐                                                       │
  │ PkgPM Resolver   │ ──► [ PKG Diagnostics (Capability limits, lockfile) ]──┤
  └──────────────────┘                                                       │
  ┌──────────────────┐                                                       │
  │ LSPPM Server     │ ──► [ LSP Diagnostics (Live completion scope, syntax) ]┘
  └──────────────────┘
```

TablePM transforms these multi-source streams into a standardized database of diagnostic records:

```typescript
export type DiagnosticSeverity = 'Error' | 'Warning' | 'Info' | 'Hint';

export interface DiagnosticRecord {
  id: string;               // Unique generated hash
  source: 'OPM' | 'VPM' | 'FMT' | 'PKG' | 'LSP';
  code: string;             // Engine-specific code (e.g. OPM102, FMT042)
  message: string;          // Human-readable message
  filePath: string;         // Absolute source file URI
  coordinates: {
    start: { line: number; character: number }; // 1-indexed coordinates
    end: { line: number; character: number };
  };
  severity: DiagnosticSeverity;
  category: 'Syntax' | 'TypeSafety' | 'Capability' | 'Layout' | 'Runtime';
  quickFixAvailable: boolean;
}
```

---

## 2. Coordinate Mapping & Coordinate Consistency Invariant

To prevent cursor position shifts and mismatches between the UI and local text files, TablePM implements the **Ecosystem Coordinate Consistency Invariant**:

*   **1-Indexed Baseline:** All coordinates parsed from tool outputs must be normalized to standard **1-indexed lines and characters** before rendering.
*   **Byte-to-Character Conversion:** Tool outputs emitting raw byte indexes must be resolved against the target file's active UTF-8 string buffer:

```typescript
export function resolveByteToCoordinate(
  fileContent: string,
  byteOffset: number
): { line: number; character: number } {
  // Safe multi-byte character offset parser tracking exact line and column
  const lines = fileContent.split('\n');
  let currentByte = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const lineLen = Buffer.byteLength(lines[i], 'utf8') + 1; // +1 for newline character
    if (currentByte + lineLen > byteOffset) {
      const lineSlice = lines[i];
      let charOffset = 0;
      let byteWalk = 0;
      const targetByte = byteOffset - currentByte;
      
      while (byteWalk < targetByte && charOffset < lineSlice.length) {
        byteWalk += Buffer.byteLength(lineSlice[charOffset], 'utf8');
        charOffset++;
      }
      return { line: i + 1, character: charOffset + 1 };
    }
    currentByte += lineLen;
  }
  return { line: lines.length, character: 1 };
}
```

---

## 3. Stable Rendering & Sorting Rules

To avoid visual jitter and layout jumping when background linting routines run, TablePM sorts diagnostics using a **Deterministic 4-Tier Sorting Rule**:

1.  **Severity Rank:** `Error` > `Warning` > `Info` > `Hint`.
2.  **File Path:** Lexicographically ordered file URIs.
3.  **Start Line Coordinate:** Ascending order.
4.  **Start Character Coordinate:** Ascending order.

```typescript
export function sortDiagnostics(records: DiagnosticRecord[]): DiagnosticRecord[] {
  const severityValue = { Error: 0, Warning: 1, Info: 2, Hint: 3 };

  return [...records].sort((a, b) => {
    // 1. Severity Comparison
    if (severityValue[a.severity] !== severityValue[b.severity]) {
      return severityValue[a.severity] - severityValue[b.severity];
    }
    // 2. File Path Comparison
    if (a.filePath !== b.filePath) {
      return a.filePath.localeCompare(b.filePath);
    }
    // 3. Start Line Comparison
    if (a.coordinates.start.line !== b.coordinates.start.line) {
      return a.coordinates.start.line - b.coordinates.start.line;
    }
    // 4. Start Character Comparison
    return a.coordinates.start.character - b.coordinates.start.character;
  });
}
```

---

## 4. UI Diagnostics Grid Layout

TablePM presents errors in a unified, high-density diagnostics panel:

```text
DIAGNOSTICS GRID  [Filter by Severity: All] [Search Error Code/Text] [Scope: Current Package]
---------------------------------------------------------------------------------------------
 SEV   | CODE   | CATEGORY   | MESSAGE                                     | COORDINATES
-------+--------+------------+---------------------------------------------+-----------------
 [ERR] | OPM102 | TypeSafety | Arena variable escapes function scope       | core/main.opm:12:4
 [ERR] | VPM302 | Runtime    | Divide by zero inside Vector normalization | flow.vpm:14:24
 [WRN] | FMT042 | Layout     | Mismatched block indentation level          | core/main.opm:98:1
 [WRN] | PKG002 | Capability | 'core' missing 'FS_WRITE' manifest entry    | manifest.yaml:2:1
---------------------------------------------------------------------------------------------
 Total: 2 Errors, 2 Warnings | Scope filter: 'core' | [vpm_session_88f2 failed]
```

### Grid Display Principles
*   **Persistent Focus:** Selecting a row highlights the target node on the Topology Canvas and navigates the source panel to the exact line coordinate.
*   **Quick-Action Resolvers:** Hovering over a row with an active quick-fix displays a fast formatting resolver button:

```text
+-------------------------------------------------------------+
| FMT042: Mismatched indentation (Expected 4 spaces, found 3) |
|                                                             |
|  [ APPLY FORMATPM CORRECTION ]  -or-  [ IGNORE LINT RULE ]  |
+-------------------------------------------------------------+
```
*   **Non-Interruptive Errors:** Warnings that do not prevent builds are rendered with subtle yellow icons `[WRN]`, avoiding flashing red highlights to maintain a calm editing environment.
