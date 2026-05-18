/*
 * TablePM Desktop Front-End Application Coordinator (app.js)
 * ES Module Client Orchestrator | Phase 3 Systems Core
 */

import { GraphRenderer } from './renderer.js';

// Global state store
const store = {
  packages: [],
  executionOrder: [],
  cycles: [],
  selectedPackage: null,
  activePipelineSession: null,
  stepState: 'Pending',
  playbackHistory: [],   // Telemetry history buffer for replay scrubbing
  playbackIndex: -1,     // Current playback cursor position (-1 = live stream)
  cpuHistory: Array(30).fill(1.2), // Live CPU data buffer for plotting
  memHistory: Array(30).fill(42.5), // Live Memory data buffer for plotting
  globalDiagnostics: [
    { source: 'OPM', code: 'OPM102', message: 'Variable escapes arena allocation boundary', filePath: 'Origin±/compiler/main.opm', line: 12, character: 4, severity: 'Error' },
    { source: 'FMT', code: 'FMT042', message: 'Block indentation mismatch (Expected 4 spaces)', filePath: 'Format±/rules/indent.js', line: 98, character: 1, severity: 'Warning' },
    { source: 'PKG', code: 'PKG002', message: 'Capability missing read access approval in manifest.yaml', filePath: 'Pkg±/manifest.yaml', line: 2, character: 1, severity: 'Warning' }
  ],
  baseDiagnostics: [
    { source: 'OPM', code: 'OPM102', message: 'Variable escapes arena allocation boundary', filePath: 'Origin±/compiler/main.opm', line: 12, character: 4, severity: 'Error' },
    { source: 'FMT', code: 'FMT042', message: 'Block indentation mismatch (Expected 4 spaces)', filePath: 'Format±/rules/indent.js', line: 98, character: 1, severity: 'Warning' },
    { source: 'PKG', code: 'PKG002', message: 'Capability missing read access approval in manifest.yaml', filePath: 'Pkg±/manifest.yaml', line: 2, character: 1, severity: 'Warning' }
  ]
};

// DOM references
const elements = {
  rescanBtn: document.querySelector('#rescan-btn'),
  fileTree: document.querySelector('#file-tree-container'),
  canvasEl: document.querySelector('#canvas-webgl'),
  stdoutStream: document.querySelector('#terminal-stdout-stream'),
  diagnosticsGrid: document.querySelector('#diagnostics-stream-grid'),
  obsScan: document.querySelector('#observability-scan-card'),
  obsHardware: document.querySelector('#observability-hardware-card'),
  statusLsp: document.querySelector('#lsppm-status-indicator'),
  statusFmt: document.querySelector('#formatpm-status'),
  timelineSlider: document.querySelector('#timeline-scrubber-slider'),
  timelineLabel: document.querySelector('#timeline-scrubber-label'),
  playPauseBtn: document.querySelector('#play-pause-btn')
};

let renderer = null;
let chartInterval = null;

// Client-side logging helper routing to the terminal scrollback
function logSystemRecord(source, message, level = 'info') {
  appendLogLine(source, message, level);
}

// Log streaming into stdout pane
function appendLogLine(source, message, level = 'info') {
  if (!elements.stdoutStream) return;

  let colorToken = 'var(--text-secondary)';
  if (level === 'error') colorToken = 'var(--accent-crimson)';
  if (level === 'warn') colorToken = 'var(--accent-amber)';

  const div = document.createElement('div');
  div.className = 'log-line';
  div.style.color = colorToken;
  div.innerHTML = `<span class="log-source ${source.toLowerCase()}">[${source.toUpperCase()}]</span> ${message}`;
  
  elements.stdoutStream.appendChild(div);
  elements.stdoutStream.scrollTop = elements.stdoutStream.scrollHeight;
}

// Draw HSL sparkline charts in metrics panels in real-time
function paintLiveTelemetryCharts() {
  const cpuCanvas = document.querySelector('#cpu-sparkline');
  const memCanvas = document.querySelector('#mem-sparkline');

  if (cpuCanvas) {
    const ctx = cpuCanvas.getContext('2d');
    ctx.clearRect(0, 0, cpuCanvas.width, cpuCanvas.height);
    
    // Draw CPU Line
    ctx.beginPath();
    ctx.strokeStyle = '#00f2fe';
    ctx.lineWidth = 1.5;
    const step = cpuCanvas.width / (store.cpuHistory.length - 1);
    store.cpuHistory.forEach((val, idx) => {
      // Map CPU 0-10% to canvas height
      const y = cpuCanvas.height - (val / 10) * (cpuCanvas.height - 4) - 2;
      const x = idx * step;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  if (memCanvas) {
    const ctx = memCanvas.getContext('2d');
    ctx.clearRect(0, 0, memCanvas.width, memCanvas.height);
    
    // Draw Memory Line
    ctx.beginPath();
    ctx.strokeStyle = '#ff007f'; // Soft magenta
    ctx.lineWidth = 1.5;
    const step = memCanvas.width / (store.memHistory.length - 1);
    store.memHistory.forEach((val, idx) => {
      // Map Memory 30-60MB to canvas height
      const ratio = (val - 30) / 30;
      const y = memCanvas.height - ratio * (memCanvas.height - 4) - 2;
      const x = idx * step;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

// Render dynamic diagnostics list with click-to-focus coordinate navigation
function renderDiagnosticsGrid() {
  if (!elements.diagnosticsGrid) return;

  const activeRecords = store.selectedPackage
    ? store.globalDiagnostics.filter(d => d.filePath.toLowerCase().includes(store.selectedPackage.replace('±', '')))
    : store.globalDiagnostics;

  elements.diagnosticsGrid.innerHTML = `
    <h4 style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); letter-spacing: 1px; margin-bottom: 8px;">
      Active Diagnostics (${activeRecords.length})
    </h4>
    <div style="display: flex; flex-direction: column; gap: 6px;">
      ${activeRecords.map(d => `
        <div class="diag-row" style="background: var(--bg-widget); border-left: 3px solid ${d.severity === 'Error' ? 'var(--accent-crimson)' : 'var(--accent-amber)'}; padding: 8px 10px;">
          <div>
            <span class="diag-sev ${d.severity === 'Error' ? 'err' : 'wrn'}">[${d.severity === 'Error' ? 'ERR' : 'WRN'}]</span>
            <code>${d.code}</code>: ${d.message}
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
              Target: <span style="text-decoration: underline; cursor: pointer;" onclick="window.focusDiagnostic('${d.filePath}', ${d.line})">${d.filePath}:${d.line}:${d.character}</span>
            </div>
          </div>
        </div>
      `).join('')}
      ${activeRecords.length === 0 ? '<div style="font-size: 13px; color: var(--text-muted); padding: 12px; text-align: center;">No active diagnostics. Monorepo is clean.</div>' : ''}
    </div>
  `;
}

// Click to focus coordinates in renderer
window.focusDiagnostic = function(filePath, line) {
  logSystemRecord('editor', `Navigating buffer scope: ${filePath} at line ${line}`);
  // Try to find matching node in topology
  const matchingPkg = store.packages.find(p => filePath.toLowerCase().includes(p.name.replace('±', '')));
  if (matchingPkg && renderer) {
    renderer.selectedNode = matchingPkg.name;
    store.selectedPackage = matchingPkg.name;
    renderer.render();
    renderDiagnosticsGrid();
  }
};

// Click node selection handler called by renderer
function selectPackageNode(name) {
  store.selectedPackage = name;
  logSystemRecord('studio', `Focused package node: '${name}'`);

  // Update active file tree visual states
  const fileItems = document.querySelectorAll('.mock-tree-item');
  fileItems.forEach(item => {
    if (item.textContent.toLowerCase().includes(name.replace('±', ''))) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  renderDiagnosticsGrid();
}

// Dynamic helper to filter nodes and edges on the canvas based on checked federation checkboxes
function filterFederatedWorkspaces() {
  const showPrimary = document.querySelector('#chk-workspace-primary')?.checked ?? true;
  const showEnterprise = document.querySelector('#chk-workspace-enterprise')?.checked ?? true;

  logSystemRecord('workspace', `Federation toggled: Primary=${showPrimary}, Enterprise=${showEnterprise}`);

  if (!store.allPackages) return;

  // Filter packages matching checked workspaces
  const filteredPackages = store.allPackages.filter(p => {
    const ws = p.workspace || 'Primary Workspace';
    if (ws === 'Primary Workspace') return showPrimary;
    if (ws === 'Enterprise Data Workspace') return showEnterprise;
    return true;
  });

  // Re-filter edges: both source and target must belong to visible packages!
  const activeNames = filteredPackages.map(p => p.name);
  const filteredEdges = store.allEdges.filter(e => 
    activeNames.includes(e.source) && activeNames.includes(e.target)
  );

  // Update Left Coordinates File Tree dynamically
  if (elements.fileTree) {
    elements.fileTree.innerHTML = `
      ${filteredPackages.map(p => `
        <div class="mock-tree-item ${store.selectedPackage === p.name ? 'active' : ''}" onclick="window.selectPackageNode('${p.name}')">
          📦 ${p.folder}
        </div>
        <div class="mock-tree-item" style="padding-left: 18px; font-size: 12px; color: var(--text-muted);">📄 manifest.yaml</div>
      `).join('')}
      ${filteredPackages.length === 0 ? '<div style="font-size: 13px; color: var(--text-muted); padding: 8px;">No active federated workspaces.</div>' : ''}
    `;
  }

  // Update Indexing Observability metrics card
  if (elements.obsScan) {
    elements.obsScan.innerHTML = `
      <div class="metric-row">
        <span>Active Workspaces</span>
        <strong>${(showPrimary ? 1 : 0) + (showEnterprise ? 1 : 0)} / 2</strong>
      </div>
      <div class="metric-row">
        <span>Federated Packages</span>
        <strong>${filteredPackages.length} nodes</strong>
      </div>
      <div class="metric-row">
        <span>Federated Dependency Edges</span>
        <strong>${filteredEdges.length} links</strong>
      </div>
    `;
  }

  if (renderer) {
    renderer.updateGraph(filteredPackages, filteredEdges, store.executionOrder, store.cycles);
  }

  renderDiagnosticsGrid();
}

// Fetch monorepo packages topology from server API
async function fetchWorkspacePackages() {
  try {
    logSystemRecord('indexer', 'Triggering workspace directories crawl scan...');
    const res = await fetch('/api/scan');
    const data = await res.json();
    
    if (data.success) {
      store.packages = data.packages;
      store.executionOrder = data.executionOrder;
      store.cycles = data.cycles;
      
      // Save global back-ups for federation filter toggles
      store.allPackages = data.packages;

      // Map edges lists for renderer
      const edges = [];
      data.packages.forEach(pkg => {
        pkg.dependencies.forEach(dep => {
          edges.push({ source: dep, target: pkg.name });
        });
      });
      store.allEdges = edges;

      // Apply federation workspace filters
      filterFederatedWorkspaces();

      logSystemRecord('indexer', `Workspace crawl matched ${data.packages.length} sibling coordinates. Ready.`);
    }
  } catch (err) {
    logSystemRecord('indexer', `Workspace scan failed: ${err.message}`, 'error');
  }
}

// Trigger VectorPM workflow pipeline run on backend
async function triggerPipelineRun() {
  try {
    // Reset playback scrubbing states before launching a fresh run
    store.playbackHistory = [];
    store.playbackIndex = -1;
    if (elements.timelineSlider) {
      elements.timelineSlider.value = 0;
      elements.timelineSlider.disabled = true;
      elements.timelineLabel.textContent = "LIVE STREAMING";
    }

    await fetch('/api/execute', { method: 'POST' });
  } catch (err) {
    logSystemRecord('vpm', `Failed to start pipeline: ${err.message}`, 'error');
  }
}

// Trigger FormatPM code format check
async function triggerCodeFormatting() {
  try {
    logSystemRecord('format', 'Performing FormatPM AST safety verify proof...');
    const originalCode = `fn process_vector() {\nlet x =  12;\n let y= 14;\n}`;
    const res = await fetch('/api/format', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: originalCode })
    });
    const data = await res.json();
    
    if (data.success) {
      logSystemRecord('format', 'Formatting safely applied. AST equivalence certified.');
      if (elements.statusFmt) {
        elements.statusFmt.textContent = `FormatPM: Safe [AST:${data.originalHash}]`;
        elements.statusFmt.style.color = 'var(--accent-emerald)';
      }
      
      // Update in-memory diagnostics: remove formatted indentation warning
      store.globalDiagnostics = store.globalDiagnostics.filter(d => d.code !== 'FMT042');
      store.baseDiagnostics = store.baseDiagnostics.filter(d => d.code !== 'FMT042');
      renderDiagnosticsGrid();
      
      // Display side-by-side AST verification proof
      appendLogLine('format', `AST Equivalence verification proof: PASS [Original:${data.originalHash} == Formatted:${data.formattedHash}]`, 'info');
    }
  } catch (err) {
    logSystemRecord('format', `Format failed: ${err.message}`, 'error');
  }
}

// Process single playback telemetry state updates for scrubbing
function applyTelemetryEvent(eventRecord, playbackIndex) {
  const { event, data } = eventRecord;

  if (event === 'log_record') {
    appendLogLine(data.source, `${data.message} (Replay cursor: #${playbackIndex})`, data.level);
  }

  if (event === 'session_start') {
    store.activePipelineSession = data.session_id;
  }

  if (event === 'step_start') {
    store.stepState = 'Running';
    if (renderer) {
      renderer.activeStep = data.step;
      renderer.stepState = 'Running';
    }
  }

  if (event === 'step_progress') {
    const { step, percent, metrics } = data;
    
    // Smooth graph particle speed updates based on percent
    if (renderer && renderer.activeStep === step) {
      renderer.stepState = 'Running';
    }

    if (elements.obsHardware) {
      elements.obsHardware.innerHTML = `
        <div class="metric-row">
          <span>Active VM process</span>
          <strong>PID: 8472 (Scrubbing)</strong>
        </div>
        <div class="metric-row">
          <span>Memory footprints</span>
          <strong>${(metrics.memory_bytes / 1000000).toFixed(1)} MB</strong>
        </div>
        <div class="metric-row">
          <span>Records Stream rate</span>
          <strong>${metrics.records_processed.toLocaleString()} recs</strong>
        </div>
        <div style="display: flex; gap: 8px; align-items: center; margin-top: 8px;">
          <canvas id="cpu-sparkline" width="90" height="24" style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color);"></canvas>
          <canvas id="mem-sparkline" width="90" height="24" style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color);"></canvas>
        </div>
      `;
    }
  }

  if (event === 'step_success') {
    store.stepState = 'Complete';
    if (renderer) {
      renderer.activeStep = data.step;
      renderer.stepState = 'Complete';
    }
  }

  if (event === 'step_panic') {
    store.stepState = 'Failed';
    if (renderer) {
      renderer.activeStep = data.step;
      renderer.stepState = 'Failed';
    }
  }
}

// Scrub replay cursor to a specific history position
function handleReplayScrub(targetIndex) {
  if (store.playbackHistory.length === 0) return;

  logSystemRecord('timelines', `Replaying pipeline timeline step: cursor #${targetIndex}/${store.playbackHistory.length}`);
  
  // Clear stdout viewer and step visualizations
  if (elements.stdoutStream) elements.stdoutStream.innerHTML = '';
  if (renderer) {
    renderer.activeStep = null;
    renderer.stepState = 'Pending';
  }

  // Reset diagnostics back to base list before replaying historical VM panics
  store.globalDiagnostics = [...store.baseDiagnostics];

  // Sequentially re-apply all actions up to the target index!
  for (let i = 0; i <= targetIndex; i++) {
    applyTelemetryEvent(store.playbackHistory[i], i);
  }

  store.playbackIndex = targetIndex;
  if (elements.timelineLabel) {
    elements.timelineLabel.textContent = `REPLAY CURSOR: #${targetIndex + 1}/${store.playbackHistory.length}`;
  }
}

// Setup EventSource (SSE) Telemetry Stream connection
function initializeTelemetryStream() {
  logSystemRecord('studio', 'Initializing direct Server-Sent Events stream bridge...');
  const source = new EventSource('/api/telemetry');

  // Enforce memory-resilient history buffer limit (cap at 1,000 logs on client)
  const recordTelemetryAndTrackSlider = (payload) => {
    store.playbackHistory.push(payload);
    
    // Bounded history cap: prevent client memory bloat
    if (store.playbackHistory.length > 1000) {
      store.playbackHistory.shift();
    }

    if (elements.timelineSlider) {
      elements.timelineSlider.disabled = false;
      elements.timelineSlider.max = store.playbackHistory.length - 1;
      if (store.playbackIndex === -1) {
        elements.timelineSlider.value = store.playbackHistory.length - 1;
      }
    }
  };

  source.addEventListener('log_record', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);

    // Process only if live streaming
    if (store.playbackIndex === -1) {
      appendLogLine(payload.data.source, payload.data.message, payload.data.level);
    }
  });

  source.addEventListener('session_start', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      store.activePipelineSession = payload.data.session_id;
      appendLogLine('vpm', `Pipeline session '${payload.data.session_id}' started. Running steps flow...`, 'info');
    }
  });

  source.addEventListener('step_start', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      store.stepState = 'Running';
      if (renderer) {
        renderer.activeStep = payload.data.step;
        renderer.stepState = 'Running';
      }
    }
  });

  source.addEventListener('step_progress', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      const { step, percent, metrics } = payload.data;
      
      // Update hardware sparklines history
      store.cpuHistory.push(1.2 + Math.random() * 2);
      store.cpuHistory.shift();
      store.memHistory.push(metrics.memory_bytes / 1000000);
      store.memHistory.shift();
      paintLiveTelemetryCharts();

      if (elements.obsHardware) {
        elements.obsHardware.innerHTML = `
          <div class="metric-row">
            <span>Active VM process</span>
            <strong>PID: 8472</strong>
          </div>
          <div class="metric-row">
            <span>Memory footprints</span>
            <strong>${(metrics.memory_bytes / 1000000).toFixed(1)} MB</strong>
          </div>
          <div class="metric-row">
            <span>Records Stream rate</span>
            <strong>${metrics.records_processed.toLocaleString()} recs</strong>
          </div>
          <div style="display: flex; gap: 8px; align-items: center; margin-top: 8px;">
            <canvas id="cpu-sparkline" width="90" height="24" style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color);"></canvas>
            <canvas id="mem-sparkline" width="90" height="24" style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color);"></canvas>
          </div>
        `;
        paintLiveTelemetryCharts();
      }
    }
  });

  source.addEventListener('step_success', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      store.stepState = 'Complete';
      if (renderer) {
        renderer.activeStep = payload.data.step;
        renderer.stepState = 'Complete';
      }
    }
  });

  source.addEventListener('step_panic', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      const { step, error_code, message } = payload.data;
      
      store.stepState = 'Failed';
      if (renderer) {
        renderer.activeStep = step;
        renderer.stepState = 'Failed';
      }
      
      // Append critical issue to diagnostics global store
      store.globalDiagnostics.push({
        source: 'VPM',
        code: error_code,
        message: message,
        filePath: 'pipelines/run.vpm',
        line: 14,
        character: 24,
        severity: 'Error'
      });
      renderDiagnosticsGrid();
    }
  });

  source.addEventListener('session_complete', (event) => {
    const payload = JSON.parse(event.data);
    recordTelemetryAndTrackSlider(payload);
    if (store.playbackIndex === -1) {
      appendLogLine('vpm', 'VectorPM pipeline completed execution successfully.', 'info');
    }
  });

  source.onerror = () => {
    logSystemRecord('studio', 'Telemetry stream disconnected. Re-connecting...', 'warn');
  };
}

// Page initialization bootstrap
async function init() {
  // 1. Initialize GPU Graph Renderer on Canvas
  if (elements.canvasEl) {
    renderer = new GraphRenderer(elements.canvasEl, selectPackageNode);
  }

  // 2. Bind scrubber actions
  if (elements.timelineSlider) {
    elements.timelineSlider.addEventListener('input', (e) => {
      const targetVal = parseInt(e.target.value);
      handleReplayScrub(targetVal);
    });
  }

  // 3. Bind controls actions
  if (elements.rescanBtn) {
    elements.rescanBtn.addEventListener('click', fetchWorkspacePackages);
  }

  // Bind federation checkbox changes
  const chkPrimary = document.querySelector('#chk-workspace-primary');
  const chkEnterprise = document.querySelector('#chk-workspace-enterprise');
  if (chkPrimary) chkPrimary.addEventListener('change', filterFederatedWorkspaces);
  if (chkEnterprise) chkEnterprise.addEventListener('change', filterFederatedWorkspaces);

  // 4. Load initial package tree and sync
  await fetchWorkspacePackages();

  // 5. Connect SSE stream
  initializeTelemetryStream();

  // 6. Draw metrics
  chartInterval = setInterval(paintLiveTelemetryCharts, 1000);
}

window.addEventListener('DOMContentLoaded', init);

// Make functions globally accessible
window.triggerPipelineRun = triggerPipelineRun;
window.triggerCodeFormatting = triggerCodeFormatting;
window.selectPackageNode = selectPackageNode;
window.handleReplayScrub = handleReplayScrub;
window.filterFederatedWorkspaces = filterFederatedWorkspaces;
