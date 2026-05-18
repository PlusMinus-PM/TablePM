/*
 * TablePM High-Performance Hardware-Accelerated Graph Renderer (renderer.js)
 * ES Module Canvas Layout Engine | Stable 60 FPS Visual Cockpit
 */

export class GraphRenderer {
  constructor(canvas, onNodeSelected) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onNodeSelected = onNodeSelected;

    // Viewport Transformation Matrix
    this.panX = 0;
    this.panY = 0;
    this.zoom = 0.9;
    
    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;

    this.nodes = [];
    this.edges = [];
    this.selectedNode = null;
    this.activeStep = null;
    this.stepState = 'Pending'; // Pending, Running, Complete, Failed
    this.flowOffset = 0;

    // Dimensions
    this.nodeWidth = 200;
    this.nodeHeight = 90;

    this.initEvents();
    this.animate();
  }

  // Bind mouse and touch events for fluid panning/zooming and click selection
  initEvents() {
    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Inverse transform mouse position to check node click hits
      const worldX = (mouseX - this.panX) / this.zoom;
      const worldY = (mouseY - this.panY) / this.zoom;

      const hitNode = this.findNodeAt(worldX, worldY);
      if (hitNode) {
        this.selectedNode = hitNode.name;
        if (this.onNodeSelected) this.onNodeSelected(hitNode.name);
      } else {
        this.isDragging = true;
        this.startX = mouseX - this.panX;
        this.startY = mouseY - this.panY;
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      if (this.isDragging) {
        this.panX = mouseX - this.startX;
        this.panY = mouseY - this.startY;
      } else {
        // Change pointer cursor on hovering over nodes
        const worldX = (mouseX - this.panX) / this.zoom;
        const worldY = (mouseY - this.panY) / this.zoom;
        const hoverNode = this.findNodeAt(worldX, worldY);
        this.canvas.style.cursor = hoverNode ? 'pointer' : (this.isDragging ? 'grabbing' : 'default');
      }
    });

    this.canvas.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Maintain zoom target anchor point
      const worldX = (mouseX - this.panX) / this.zoom;
      const worldY = (mouseY - this.panY) / this.zoom;

      const zoomFactor = 1.1;
      if (e.deltaY < 0) {
        this.zoom = Math.min(this.zoom * zoomFactor, 3.0);
      } else {
        this.zoom = Math.max(this.zoom / zoomFactor, 0.2);
      }

      this.panX = mouseX - worldX * this.zoom;
      this.panY = mouseY - worldY * this.zoom;
    });
  }

  // Hit test locator: searches if coordinates sit inside any node
  findNodeAt(x, y) {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const node = this.nodes[i];
      if (
        x >= node.x &&
        x <= node.x + this.nodeWidth &&
        y >= node.y &&
        y <= node.y + this.nodeHeight
      ) {
        return node;
      }
    }
    return null;
  }

  // Update layout nodes and coordinate configurations
  updateGraph(nodes, edges, executionOrder, cycles = []) {
    this.edges = edges;
    this.cycles = cycles;

    // Simple robust topological layout segregated by active workspaces
    const colSpacing = 280;
    const rowSpacing = 140;
    const positions = {};

    let primaryIdx = 0;
    let federatedIdx = 0;

    nodes.forEach(node => {
      const isPrimary = node.workspace !== 'Enterprise Data Workspace';
      if (isPrimary) {
        const col = primaryIdx % 2;
        const row = Math.floor(primaryIdx / 2);
        positions[node.name] = {
          x: 60 + col * colSpacing,
          y: 80 + row * rowSpacing
        };
        primaryIdx++;
      } else {
        const col = federatedIdx % 2;
        const row = Math.floor(federatedIdx / 2);
        positions[node.name] = {
          x: 660 + col * colSpacing,
          y: 80 + row * rowSpacing
        };
        federatedIdx++;
      }
    });

    // Handle fallbacks
    nodes.forEach(node => {
      if (!positions[node.name]) {
        positions[node.name] = {
          x: 60 + Math.random() * 500,
          y: 400 + Math.random() * 200
        };
      }
      node.x = positions[node.name].x;
      node.y = positions[node.name].y;
    });

    this.nodes = nodes;
  }

  // Canvas refresh loop
  animate() {
    this.flowOffset = (this.flowOffset + 0.8) % 40;
    this.render();
    requestAnimationFrame(() => this.animate());
  }

  render() {
    // 1. Reset dimensions
    const width = this.canvas.parentElement.clientWidth;
    const height = this.canvas.parentElement.clientHeight;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.ctx.clearRect(0, 0, width, height);

    // 2. Set calm systems HSL theme backgrounds
    this.ctx.fillStyle = '#0f1115';
    this.ctx.fillRect(0, 0, width, height);

    // 3. Draw grid network patterns (background layer)
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    this.ctx.lineWidth = 1;
    const gridSize = 40 * this.zoom;
    const startGridX = this.panX % gridSize;
    const startGridY = this.panY % gridSize;
    
    for (let x = startGridX; x < width; x += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, height);
      this.ctx.stroke();
    }
    for (let y = startGridY; y < height; y += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(width, y);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // 4. Apply transformation matrix
    this.ctx.save();
    this.ctx.translate(this.panX, this.panY);
    this.ctx.scale(this.zoom, this.zoom);

    // Draw Federated Workspace Cluster Bounding Boxes
    const workspaceGroups = {};
    this.nodes.forEach(node => {
      const ws = node.workspace || 'Primary Workspace';
      if (!workspaceGroups[ws]) workspaceGroups[ws] = [];
      workspaceGroups[ws].push(node);
    });

    Object.keys(workspaceGroups).forEach(wsName => {
      const groupNodes = workspaceGroups[wsName];
      if (groupNodes.length === 0) return;

      let minX = Infinity, minY = Infinity;
      let maxX = -Infinity, maxY = -Infinity;

      groupNodes.forEach(node => {
        if (node.x < minX) minX = node.x;
        if (node.y < minY) minY = node.y;
        if (node.x + this.nodeWidth > maxX) maxX = node.x + this.nodeWidth;
        if (node.y + this.nodeHeight > maxY) maxY = node.y + this.nodeHeight;
      });

      // Add padding
      const pad = 24;
      minX -= pad;
      minY -= pad;
      maxX += pad;
      maxY += pad;

      // Draw dashed cluster card outline
      this.ctx.save();
      this.ctx.strokeStyle = 'rgba(0, 242, 254, 0.12)'; // Glowing cyan cluster border
      this.ctx.lineWidth = 1.5;
      this.ctx.setLineDash([12, 6]);
      this.ctx.beginPath();
      this.ctx.roundRect(minX, minY, maxX - minX, maxY - minY, 8);
      this.ctx.stroke();
      this.ctx.restore();

      // Draw cluster header tag
      this.ctx.fillStyle = 'rgba(0, 242, 254, 0.55)';
      this.ctx.font = 'bold 11px Fira Code, monospace';
      this.ctx.fillText(wsName.toUpperCase(), minX + 8, minY - 10);
    });

    // 5. Render edges (connecting paths)
    this.renderEdges();

    // 6. Render nodes (modules details)
    this.renderNodes();

    this.ctx.restore();
  }

  renderEdges() {
    this.edges.forEach(edge => {
      const sourceNode = this.nodes.find(n => n.name === edge.source);
      const targetNode = this.nodes.find(n => n.name === edge.target);
      if (!sourceNode || !targetNode) return;

      const sx = sourceNode.x + this.nodeWidth / 2;
      const sy = sourceNode.y + this.nodeHeight / 2;
      const tx = targetNode.x + this.nodeWidth / 2;
      const ty = targetNode.y + this.nodeHeight / 2;

      const isFocused = this.selectedNode === edge.source || this.selectedNode === edge.target;
      const isActivePipelineFlow = 
        (this.activeStep && (
          edge.source.includes(this.activeStep.replace('_', '')) ||
          edge.target.includes(this.activeStep.replace('_', ''))
        ));

      // Draw primary edge connection
      this.ctx.beginPath();
      this.ctx.moveTo(sx, sy);
      this.ctx.lineTo(tx, ty);

      if (isActivePipelineFlow) {
        this.ctx.strokeStyle = '#00f2fe'; // Accent cyan for active pipeline flows
        this.ctx.lineWidth = 2.5;
        this.ctx.setLineDash([8, 4]);
        this.ctx.lineDashOffset = -this.flowOffset;
      } else if (isFocused) {
        this.ctx.strokeStyle = 'rgba(0, 242, 254, 0.4)';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([]);
      } else {
        this.ctx.strokeStyle = '#222630'; // Slate border
        this.ctx.lineWidth = 1.2;
        this.ctx.setLineDash([4, 4]);
      }
      this.ctx.stroke();
      this.ctx.setLineDash([]); // Reset line dash

      // Render flowing energy coordinates (particle streams)
      if (isActivePipelineFlow) {
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.floor(dist / 40);
        
        this.ctx.fillStyle = '#00f2fe';
        for (let i = 0; i <= steps; i++) {
          const ratio = ((i * 40 + this.flowOffset) % dist) / dist;
          const px = sx + dx * ratio;
          const py = sy + dy * ratio;
          
          this.ctx.beginPath();
          this.ctx.arc(px, py, 3, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
    });
  }

  renderNodes() {
    this.nodes.forEach(node => {
      const isSelected = this.selectedNode === node.name;
      const isCyclic = this.cycles.includes(node.name);
      
      const isActiveStep = this.activeStep && node.name.includes(this.activeStep.replace('_', ''));
      
      // Determine state border highlighting
      let borderColor = '#222630';
      let borderWeight = 1.2;
      let titleColor = '#ffffff';

      if (isSelected) {
        borderColor = '#00f2fe'; // Cyan focus
        borderWeight = 2;
      } else if (isCyclic) {
        borderColor = '#f50057'; // Magenta cycle warning
        borderWeight = 2.2;
      } else if (isActiveStep) {
        if (this.stepState === 'Running') {
          borderColor = '#00f2fe';
          borderWeight = 2.5;
        } else if (this.stepState === 'Complete') {
          borderColor = '#00e676'; // Emerald success
          borderWeight = 2;
        } else if (this.stepState === 'Failed') {
          borderColor = '#ff1744'; // Crimson crash
          borderWeight = 2.5;
        }
      }

      // Viewport culling check: prevent off-screen rendering
      const rx = node.x * this.zoom + this.panX;
      const ry = node.y * this.zoom + this.panY;
      const rw = this.nodeWidth * this.zoom;
      const rh = this.nodeHeight * this.zoom;

      if (
        rx + rw < 0 ||
        rx > this.canvas.width ||
        ry + rh < 0 ||
        ry > this.canvas.height
      ) {
        return; // Culled offscreen
      }

      // Draw node block
      this.ctx.fillStyle = '#16181d'; // Card widget fill
      this.ctx.beginPath();
      this.ctx.roundRect(node.x, node.y, this.nodeWidth, this.nodeHeight, 6);
      this.ctx.fill();

      // Active state soft glow
      if (isActiveStep && this.stepState === 'Running') {
        this.ctx.save();
        this.ctx.shadowColor = '#00f2fe';
        this.ctx.shadowBlur = 12;
        this.ctx.strokeStyle = borderColor;
        this.ctx.lineWidth = borderWeight;
        this.ctx.beginPath();
        this.ctx.roundRect(node.x, node.y, this.nodeWidth, this.nodeHeight, 6);
        this.ctx.stroke();
        this.ctx.restore();
      } else {
        this.ctx.strokeStyle = borderColor;
        this.ctx.lineWidth = borderWeight;
        this.ctx.beginPath();
        this.ctx.roundRect(node.x, node.y, this.nodeWidth, this.nodeHeight, 6);
        this.ctx.stroke();
      }

      // Render Title text
      this.ctx.fillStyle = titleColor;
      this.ctx.font = 'bold 13px Outfit, sans-serif';
      this.ctx.fillText(node.name, node.x + 12, node.y + 24);

      // Render Version text
      this.ctx.fillStyle = '#687289'; // Text-muted
      this.ctx.font = '11px Fira Code, monospace';
      this.ctx.fillText(`v${node.version}`, node.x + 12, node.y + 42);

      // Draw Whitelisted Capabilities Badges
      if (node.capabilities && node.capabilities.length > 0) {
        node.capabilities.slice(0, 3).forEach((cap, idx) => {
          const capX = node.x + 12 + idx * 56;
          const capY = node.y + 58;
          const capW = 50;
          const capH = 18;

          // Soft background fill based on capability type
          let badgeBg = 'rgba(104, 114, 137, 0.08)';
          let badgeText = '#8e9aa8';

          if (cap.startsWith('fs.read')) {
            badgeBg = 'rgba(0, 230, 118, 0.1)';
            badgeText = '#00e676';
          } else if (cap.startsWith('fs.write')) {
            badgeBg = 'rgba(255, 145, 0, 0.1)';
            badgeText = '#ff9100';
          } else if (cap.startsWith('proc')) {
            badgeBg = 'rgba(245, 0, 87, 0.1)';
            badgeText = '#f50057';
          }

          this.ctx.fillStyle = '#0f1115';
          this.ctx.beginPath();
          this.ctx.roundRect(capX, capY, capW, capH, 3);
          this.ctx.fill();

          this.ctx.strokeStyle = 'rgba(34, 38, 48, 0.8)';
          this.ctx.stroke();

          // Capability label text
          this.ctx.fillStyle = badgeText;
          this.ctx.font = 'bold 9px Outfit, sans-serif';
          const capLabel = cap.substring(0, 6).toUpperCase();
          this.ctx.fillText(capLabel, capX + 6, capY + 12);
        });
      }
    });
  }
}
