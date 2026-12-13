"use strict";

// Walking and the guide share the same floor plan. Suspended artwork has no footprint.
function makeRoutes(exhibits) {
  const radius = .28;
  const blocks = [
    [-Infinity, -19.65, -Infinity, Infinity], [47.85, Infinity, -Infinity, Infinity],
    [-Infinity, Infinity, -Infinity, -13.65], [-Infinity, Infinity, 13.65, Infinity]
  ];
  function add(x, z, width, depth) {
    const w = width / 2 + radius, d = depth / 2 + radius;
    blocks.push([x - w, x + w, z - d, z + d]);
  }
  // Allow for the door jambs either side of the opening at z = 0 to 5.
  add(20.1, -7, .56, 14.09);
  add(20.1, 9.5, .56, 9.09);
  for (const x of [-3.43, 3.43]) for (const z of [-3.43, 3.43]) add(x, z, .31, .31);
  for (const {x, z, w, d} of exhibits) add(x, z, w, d);

  function clear({x, z}) {
    return !blocks.some(([l, r, n, s]) => x > l && x < r && z > n && z < s);
  }

  // Intersect the entire step with the two slabs of each expanded rectangle.
  // A step tangent to a wall is legal, including when starting on its edge.
  function sweep({x, z}, dx, dz) {
    let hit = null;
    for (const [l, r, n, s] of blocks) {
      if (!dx && (x <= l || x >= r)) continue;
      if (!dz && (z <= n || z >= s)) continue;
      const tx = dx ? ((dx > 0 ? l : r) - x) / dx : -Infinity;
      const tz = dz ? ((dz > 0 ? n : s) - z) / dz : -Infinity;
      const enter = Math.max(tx, tz);
      if (enter < 0 || enter > 1 || (hit && enter >= hit.time)) continue;
      const exitX = dx ? ((dx > 0 ? r : l) - x) / dx : Infinity;
      const exitZ = dz ? ((dz > 0 ? s : n) - z) / dz : Infinity;
      if (enter >= Math.min(exitX, exitZ)) continue;
      hit = tx >= tz ? {time:enter, axis:"x", edge:dx > 0 ? l : r}
                      : {time:enter, axis:"z", edge:dz > 0 ? n : s};
    }
    return hit;
  }

  function move(p, dx, dz) {
    // A collision eliminates one component. The rest slides along that edge.
    for (let pass = 0; pass < 2 && (dx || dz); pass++) {
      const hit = sweep(p, dx, dz);
      if (!hit) {
        p.x += dx;
        p.z += dz;
        break;
      }
      p.x += dx * hit.time;
      p.z += dz * hit.time;
      p[hit.axis] = hit.edge;
      dx = hit.axis === "x" ? 0 : dx * (1 - hit.time);
      dz = hit.axis === "z" ? 0 : dz * (1 - hit.time);
    }
    return p;
  }

  function distance(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const hit = sweep(a, dx, dz);
    return hit && hit.time < 1 - 1e-9 ? Infinity : Math.hypot(dx, dz);
  }

  // Precompute clear lines of sight around corners with a little turning room.
  const corners = [];
  for (const [l, r, n, s] of blocks.slice(4)) {
    for (const x of [l - .18, r + .18]) for (const z of [n - .18, s + .18]) {
      if (clear({x, z})) corners.push({x, z});
    }
  }
  const edges = corners.map(a => corners.map(b => distance(a, b)));
  function path(from, to) {
    if (!clear(from) || !clear(to)) return [];
    const goal = {x:to.x, z:to.z};
    if (distance(from, goal) < Infinity) return [goal];
    const costs = corners.map(p => distance(from, p));
    const tails = corners.map(p => distance(p, goal));
    const previous = corners.map(() => -1);
    const seen = new Set();
    let best = Infinity, last = -1;
    while (true) {
      let u = -1;
      for (let i = 0; i < costs.length; i++) {
        if (!seen.has(i) && costs[i] < (u < 0 ? best : costs[u])) u = i;
      }
      if (u < 0) break;
      seen.add(u);
      if (costs[u] + tails[u] < best) {
        best = costs[u] + tails[u];
        last = u;
      }
      edges[u].forEach((weight, v) => {
        if (costs[u] + weight < costs[v]) {
          costs[v] = costs[u] + weight;
          previous[v] = u;
        }
      });
    }
    if (last < 0) return [];
    const route = [goal];
    for (let i = last; i >= 0; i = previous[i]) route.unshift({...corners[i]});
    return route;
  }
  return {move, path};
}
