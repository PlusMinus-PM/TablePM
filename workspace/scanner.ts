/* TablePM Workspace Incremental Scanner (scanner.ts) */

import { invoke } from '@tauri-apps/api/core';

export interface FileMetadata {
  path: string;
  sizeBytes: number;
  isDirectory: boolean;
  lastModified: number;
}

export class WorkspaceScanner {
  private workspaceRoot: string;
  private fileCache: Map<string, FileMetadata> = new Map();

  constructor(workspaceRoot: string) {
    this.workspaceRoot = workspaceRoot;
  }

  /**
   * Performs an incremental filesystem scan, returning changed paths only.
   */
  public async scan(): Promise<string[]> {
    try {
      console.log(`[Scanner] Crawling workspace: ${this.workspaceRoot}`);
      // Invoke native multi-threaded scanner in Rust backend
      const files: FileMetadata[] = await invoke('scan_workspace', {
        workspaceRoot: this.workspaceRoot,
        excludePatterns: ['.git', 'node_modules', '.vpm_checkpoints']
      });

      const changedFiles: string[] = [];

      for (const file of files) {
        const cached = this.fileCache.get(file.path);
        if (!cached || cached.lastModified !== file.lastModified) {
          this.fileCache.set(file.path, file);
          changedFiles.push(file.path);
        }
      }

      return changedFiles;
    } catch (err) {
      console.error('[Scanner] Crawl execution failed', err);
      throw err;
    }
  }
}
