/* TablePM Diagnostics Stream Aggregator (aggregator.ts) */

export type DiagnosticSeverity = 'Error' | 'Warning' | 'Info' | 'Hint';

export interface DiagnosticItem {
  source: 'OPM' | 'VPM' | 'FMT' | 'PKG' | 'LSP';
  code: string;
  message: string;
  filePath: string;
  line: number;
  character: number;
  severity: DiagnosticSeverity;
}

export class DiagnosticsAggregator {
  private activeDiagnostics: Map<string, DiagnosticItem[]> = new Map();

  /**
   * Add diagnostics received from an active ecosystem tool
   */
  public publish(uri: string, items: DiagnosticItem[]): void {
    this.activeDiagnostics.set(uri, items);
    console.log(`[DiagnosticsAggregator] Published ${items.length} issues for ${uri}`);
  }

  /**
   * Resolves a sorted list of active workspace diagnostics
   */
  public getSortedList(): DiagnosticItem[] {
    const allItems: DiagnosticItem[] = [];
    for (const list of this.activeDiagnostics.values()) {
      allItems.push(...list);
    }

    const severityOrder = { Error: 0, Warning: 1, Info: 2, Hint: 3 };

    return allItems.sort((a, b) => {
      // 1. Severity Comparison
      if (severityOrder[a.severity] !== severityOrder[b.severity]) {
        return severityOrder[a.severity] - severityOrder[b.severity];
      }
      // 2. File Path Comparison
      if (a.filePath !== b.filePath) {
        return a.filePath.localeCompare(b.filePath);
      }
      // 3. Line Comparison
      if (a.line !== b.line) {
        return a.line - b.line;
      }
      // 4. Character Column Comparison
      return a.character - b.character;
    });
  }
}
