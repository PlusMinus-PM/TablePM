/* TablePM Off-Thread Force-Directed Graph Layout Engine (layout.ts) */

export interface GraphNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  weight: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export class ForceDirectedLayout {
  private nodes: GraphNode[] = [];
  private edges: GraphEdge[] = [];
  private k: number = 0; // Target distance

  constructor(nodes: GraphNode[], edges: GraphEdge[], width: number, height: number) {
    this.nodes = nodes;
    this.edges = edges;
    this.k = Math.sqrt((width * height) / (nodes.length || 1));
  }

  /**
   * Performs a single cooling layout iteration. Returns total movement delta.
   */
  public tick(temp: number): number {
    let displacement = 0;

    // 1. Calculate repulsion forces between nodes
    for (let i = 0; i < this.nodes.length; i++) {
      const u = this.nodes[i];
      for (let j = 0; j < this.nodes.length; j++) {
        if (i === j) continue;
        const v = this.nodes[j];
        const dx = u.x - v.x;
        const dy = u.y - v.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        
        // Repulsion equation
        const force = (this.k * this.k) / dist;
        u.vx += (dx / dist) * force;
        u.vy += (dy / dist) * force;
      }
    }

    // 2. Calculate attraction forces along edges
    for (const edge of this.edges) {
      const u = this.nodes.find(n => n.id === edge.source);
      const v = this.nodes.find(n => n.id === edge.target);
      if (!u || !v) continue;

      const dx = u.x - v.x;
      const dy = u.y - v.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      
      // Attraction equation
      const force = (dist * dist) / this.k;
      const fX = (dx / dist) * force;
      const fY = (dy / dist) * force;

      u.vx -= fX;
      u.vy -= fY;
      v.vx += fX;
      v.vy += fY;
    }

    // 3. Apply cooled updates
    for (const node of this.nodes) {
      const vDist = Math.sqrt(node.vx * node.vx + node.vy * node.vy) || 1;
      const capped = Math.min(vDist, temp);
      
      node.x += (node.vx / vDist) * capped;
      node.y += (node.vy / vDist) * capped;
      
      displacement += capped;

      // Clear velocities
      node.vx = 0;
      node.vy = 0;
    }

    return displacement;
  }
}
