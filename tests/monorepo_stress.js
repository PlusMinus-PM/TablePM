/*
 * TablePM Monorepo Scaling & Dependency DAG Stress Tester (monorepo_stress.js)
 * Simulates performance benchmarks with 5,000 package nodes
 */

console.log("====================================================");
console.log("TablePM Workspace Graph Indexer Scaling Stress Test");
console.log("====================================================");

// 1. Generate 5,000 mock packages
const PACKAGES_COUNT = 5000;
const EDGES_COUNT = 15000;

console.log(`[Stress] Generating ${PACKAGES_COUNT} mock package vertices...`);
const packages = [];
for (let i = 1; i <= PACKAGES_COUNT; i++) {
  packages.push({
    name: `pkg_module_${i}`,
    version: `${Math.floor(Math.random()*5)}.${Math.floor(Math.random()*10)}.${Math.floor(Math.random()*10)}`,
    dependencies: [],
    capabilities: ['fs.read']
  });
}

console.log(`[Stress] Linking ${EDGES_COUNT} mock dependency edges...`);
for (let e = 0; e < EDGES_COUNT; e++) {
  const sourceIdx = Math.floor(Math.random() * PACKAGES_COUNT);
  const targetIdx = Math.floor(Math.random() * PACKAGES_COUNT);
  
  // Prevent direct self dependency
  if (sourceIdx !== targetIdx) {
    const sourcePkg = packages[sourceIdx];
    const targetPkg = packages[targetIdx];
    
    // Enforce topological downward references to keep it acyclic
    if (sourceIdx < targetIdx) {
      if (!sourcePkg.dependencies.includes(targetPkg.name)) {
        sourcePkg.dependencies.push(targetPkg.name);
      }
    }
  }
}

// 2. Kahn's topological sort execution solver
function resolveTopologyDAG(packages) {
  const inDegree = {};
  const adjList = {};

  packages.forEach(pkg => {
    inDegree[pkg.name] = 0;
    adjList[pkg.name] = [];
  });

  packages.forEach(pkg => {
    pkg.dependencies.forEach(dep => {
      if (inDegree[dep] !== undefined) {
        adjList[dep].push(pkg.name);
        inDegree[pkg.name]++;
      }
    });
  });

  const queue = [];
  Object.keys(inDegree).forEach(name => {
    if (inDegree[name] === 0) queue.push(name);
  });

  const order = [];
  while (queue.length > 0) {
    const u = queue.shift();
    order.push(u);

    (adjList[u] || []).forEach(v => {
      inDegree[v]--;
      if (inDegree[v] === 0) queue.push(v);
    });
  }

  const cycles = [];
  if (order.length < packages.length) {
    Object.keys(inDegree).forEach(name => {
      if (inDegree[name] > 0) cycles.push(name);
    });
  }

  return { order, cycles };
}

// 3. Run and measure performance
console.log("[Stress] Initiating topological dependency DAG solver...");
const startTime = process.hrtime.bigint();

const { order, cycles } = resolveTopologyDAG(packages);

const endTime = process.hrtime.bigint();
const elapsedMs = Number(endTime - startTime) / 1000000;

console.log("====================================================");
console.log("BENCHMARK RESULTS SUMMARY:");
console.log("----------------------------------------------------");
console.log(`- Total Packages Resolved: ${order.length}`);
console.log(`- Resolved DAG Ratio: ${(order.length / PACKAGES_COUNT * 100).toFixed(1)}%`);
console.log(`- Cyclic violation modules detected: ${cycles.length}`);
console.log(`- Total Indexing execution time: ${elapsedMs.toFixed(3)} ms`);
console.log(`- Processing Latency Speed: ${(elapsedMs / PACKAGES_COUNT * 1000).toFixed(3)} microseconds / package`);
console.log("----------------------------------------------------");

if (elapsedMs < 15.0) {
  console.log("Ecosystem Latency Performance Threshold Check: [EXCELLENT PASS] (Sub-15ms)");
} else {
  console.log("Ecosystem Latency Performance Threshold Check: [WARNING] (Over-15ms limit)");
}
console.log("====================================================");
