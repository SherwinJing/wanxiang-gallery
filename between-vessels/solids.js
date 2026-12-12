"use strict";

(() => {
  const radius = .245;
  const halfHeight = .86;
  const spine = halfHeight - radius;
  const skin = .01;
  const floorCosine = .60;
  const cellSize = 1;
  const maxStep = .18;
  const origin = [0, 0, 0];
  const clampUnit = (t) => Math.max(0, Math.min(1, t));
  const cell = (v) => Math.floor(v / cellSize);
  const key = (x, y, z) => x + 2048 * (y + 2048 * z);

  // Bake the same scale, rotation and translation used to draw each mesh.
  // A moving mesh keeps its spatial index in the zero-offset pose.
  function transform(vertices, stride, placement) {
    const [sx, sy, sz] = placement.scale ?? [1, 1, 1];
    const [cos, sin] = placement.turn ?? [1, 0];
    const [tx, ty, tz] = placement.offset ?? origin;
    const points = new Float32Array(vertices.length / stride * 3);
    for (let i = 0, j = 0; i < vertices.length; i += stride, j += 3) {
      const x = sx * vertices[i];
      const z = sz * vertices[i + 2];
      points[j] = cos * x + sin * z + tx;
      points[j + 1] = sy * vertices[i + 1] + ty;
      points[j + 2] = cos * z - sin * x + tz;
    }
    return points;
  }

  class Collider {
    constructor(vertices, indices, stride, placement) {
      this.id = placement.id;
      this.anchor = placement.anchor ?? null;
      this.points = transform(vertices, stride, placement);
      this.indices = indices ?? Uint32Array.from({ length: this.points.length / 3 }, (_, i) => i);
      this.normals = new Float32Array(this.indices.length);
      this.cells = new Map();
      this.visited = new Uint32Array(this.indices.length / 3);
      this.stamp = 0;
      this.low = [Infinity, Infinity, Infinity];
      this.high = [-Infinity, -Infinity, -Infinity];
      for (let t = 0; t < this.indices.length; t += 3) this.insert(t);
    }

    insert(t) {
      const { points: p, indices } = this;
      const a = 3 * indices[t];
      const b = 3 * indices[t + 1];
      const c = 3 * indices[t + 2];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (length < 1e-12) return;
      this.normals[t] = nx / length;
      this.normals[t + 1] = ny / length;
      this.normals[t + 2] = nz / length;
      const minX = Math.min(p[a], p[b], p[c]);
      const minY = Math.min(p[a + 1], p[b + 1], p[c + 1]);
      const minZ = Math.min(p[a + 2], p[b + 2], p[c + 2]);
      const maxX = Math.max(p[a], p[b], p[c]);
      const maxY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      const maxZ = Math.max(p[a + 2], p[b + 2], p[c + 2]);
      this.low[0] = Math.min(this.low[0], minX);
      this.low[1] = Math.min(this.low[1], minY);
      this.low[2] = Math.min(this.low[2], minZ);
      this.high[0] = Math.max(this.high[0], maxX);
      this.high[1] = Math.max(this.high[1], maxY);
      this.high[2] = Math.max(this.high[2], maxZ);
      for (let i = cell(minX); i <= cell(maxX); i++) {
        for (let j = cell(minY); j <= cell(maxY); j++) {
          for (let k = cell(minZ); k <= cell(maxZ); k++) {
            const index = key(i, j, k);
            let bucket = this.cells.get(index);
            if (!bucket) this.cells.set(index, bucket = []);
            bucket.push(t);
          }
        }
      }
    }

    query(body, offsets, contact) {
      const offset = this.anchor == null ? origin : offsets[this.anchor] ?? origin;
      const x = body.x - offset[0], y = body.y - offset[1], z = body.z - offset[2];
      const r = contact.range;
      const h = spine + r;
      if (x + r < this.low[0] || x - r > this.high[0] ||
          y + h < this.low[1] || y - h > this.high[1] ||
          z + r < this.low[2] || z - r > this.high[2]) return;
      this.stamp++;
      for (let i = cell(x - r); i <= cell(x + r); i++) {
        for (let j = cell(y - h); j <= cell(y + h); j++) {
          for (let k = cell(z - r); k <= cell(z + r); k++) {
            const bucket = this.cells.get(key(i, j, k));
            if (!bucket) continue;
            for (const t of bucket) {
              if (this.visited[t / 3] === this.stamp) continue;
              this.visited[t / 3] = this.stamp;
              this.checkTriangle(t, x, y, z, contact);
            }
          }
        }
      }
    }

    checkTriangle(t, x, y, z, contact) {
      const { points: p, indices, normals } = this;
      const a = indices[t] * 3;
      const b = indices[t + 1] * 3;
      const c = indices[t + 2] * 3;
      const nx = normals[t], ny = normals[t + 1], nz = normals[t + 2];
      const centerDistance = (x - p[a]) * nx + (y - p[a + 1]) * ny + (z - p[a + 2]) * nz;
      const distance = Math.abs(centerDistance) - spine * Math.abs(ny);
      if (distance > contact.range) return;

      // Project the nearest point of the capsule axis onto the triangle plane.
      // At a face contact the signed distance chooses the side, regardless of winding.
      const dy = Math.abs(ny) < 1e-9 ? 0 : Math.max(-spine, Math.min(spine, -centerDistance / ny));
      const py = y + dy;
      if (insideEdge(p, a, b, x, py, z, nx, ny, nz) &&
          insideEdge(p, b, c, x, py, z, nx, ny, nz) &&
          insideEdge(p, c, a, x, py, z, nx, ny, nz)) {
        const side = centerDistance < 0 ? -1 : 1;
        contact.record(this, radius - distance, nx * side, ny * side, nz * side);
        return;
      }
      // Only the closest edge of this triangle may contribute a contact.
      contact.bestSquared = contact.range * contact.range;
      contact.edge(p, a, b, x, y, z);
      contact.edge(p, b, c, x, y, z);
      contact.edge(p, c, a, x, y, z);
      if (contact.bestSquared >= contact.range * contact.range) return;
      const gap = Math.sqrt(contact.bestSquared);
      if (gap > 1e-8) contact.record(this, radius - gap, contact.ex / gap, contact.ey / gap, contact.ez / gap);
    }
  }

  function insideEdge(p, a, b, x, y, z, nx, ny, nz) {
    const tx = x - p[a], ty = y - p[a + 1], tz = z - p[a + 2];
    const ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2];
    return (ey * tz - ez * ty) * nx + (ez * tx - ex * tz) * ny + (ex * ty - ey * tx) * nz >= -1e-8;
  }

  class Contacts {
    reset(sign, tolerance) {
      this.sign = sign;
      this.range = radius + tolerance;
      this.depth = 0;
      this.floor = null;
      this.floorDepth = -Infinity;
    }

    record(mesh, depth, nx, ny, nz) {
      if (depth > this.depth) {
        this.depth = depth;
        this.nx = nx;
        this.ny = ny;
        this.nz = nz;
      }
      if (ny * this.sign >= floorCosine && depth > this.floorDepth) {
        this.floor = mesh;
        this.floorY = ny;
        this.floorDepth = depth;
      }
    }

    edge(p, a, b, x, y, z) {
      const dx = x - p[a], dy = y - p[a + 1], dz = z - p[a + 2];
      const ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2];
      const horizontal = ex * ex + ez * ez;
      const projected = dx * ex + dz * ez;
      let t = horizontal > 1e-16 ? clampUnit(projected / horizontal) : 0;
      const height = t * ey - dy;
      // Beyond either end of the axis, the nearest pair lies on a sphere cap.
      if (Math.abs(height) > spine) {
        const capY = height < 0 ? -spine : spine;
        t = clampUnit((projected + (dy + capY) * ey) / (horizontal + ey * ey));
      }
      const sx = dx - ex * t;
      const sy = dy - ey * t;
      const sz = dz - ez * t;
      const vertical = sy - Math.max(-spine, Math.min(spine, sy));
      const d2 = sx * sx + vertical * vertical + sz * sz;
      if (d2 < this.bestSquared) {
        this.bestSquared = d2;
        this.ex = sx;
        this.ey = vertical;
        this.ez = sz;
      }
    }
  }

  class SolidWorld {
    constructor() {
      this.colliders = [];
      this.contacts = new Contacts();
      this.lastSupport = new WeakMap();
    }

    add(vertices, indices, stride, placement = {}) {
      const collider = new Collider(vertices, indices, stride, placement);
      this.colliders.push(collider);
      return collider;
    }

    query(body, sign, offsets, tolerance = skin) {
      this.contacts.reset(sign, tolerance);
      for (const mesh of this.colliders) if (!mesh.disabled) mesh.query(body, offsets, this.contacts);
      return this.contacts;
    }

    resolve(body, sign, offsets) {
      // Take the deepest face first. This keeps shared triangle edges from
      // catching the player when walking across a perfectly level surface.
      for (let pass = 0; pass < 8; pass++) {
        const { depth, nx, ny, nz } = this.query(body, sign, offsets);
        if (depth < .00001) break;
        if (ny * sign >= floorCosine && body.vy * sign <= 0) {
          body.y += depth / ny;
          body.vy = 0;
          continue;
        }
        // On a steep wall, separate sideways. Pushing along the full normal
        // here would let walking into a vase lift the player up its side.
        if (ny * sign > 0 && ny * sign < floorCosine) {
          const horizontalSquared = nx * nx + nz * nz;
          const correction = depth / horizontalSquared;
          body.x += nx * correction;
          body.z += nz * correction;
          const intoWall = Math.min(0, body.vx * nx + body.vz * nz) / horizontalSquared;
          body.vx -= intoWall * nx;
          body.vz -= intoWall * nz;
          continue;
        }
        body.x += nx * depth;
        body.y += ny * depth;
        body.z += nz * depth;
        const inward = body.vx * nx + body.vy * ny + body.vz * nz;
        if (inward < 0) {
          body.vx -= inward * nx;
          // A side impact may slow a fall or a jump, but it must never
          // convert sideways motion into a launch against the chosen gravity.
          const upwardBefore = Math.max(0, body.vy * sign);
          const projected = (body.vy - inward * ny) * sign;
          body.vy = sign * Math.min(upwardBefore, projected);
          body.vz -= inward * nz;
        }
      }
    }

    move(body, dx, dy, dz, sign, offsets = []) {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / (radius * .45)));
      const walking = this.lastSupport.get(body) === sign && sign * dy <= 0 && Math.abs(dy) < .04;
      for (let step = 0; step < steps; step++) {
        const oldY = body.y;
        const wantX = body.x + dx / steps;
        const wantZ = body.z + dz / steps;
        const oldVX = body.vx, oldVZ = body.vz;
        body.x = wantX;
        body.y += dy / steps;
        body.z = wantZ;
        this.resolve(body, sign, offsets);
        const blocked = (wantX - body.x) * dx + (wantZ - body.z) * dz;
        if (walking && blocked > .00001) {
          // Step over a low lip only if both headroom and a landing exist.
          const raised = { x: wantX, y: oldY + sign * maxStep, z: wantZ };
          const test = this.query(raised, sign, offsets, maxStep + skin);
          if (test.depth < .00001 && test.floor && test.floorDepth / Math.abs(test.floorY) >= -maxStep) {
            raised.y += test.floorDepth / test.floorY;
            if (this.query(raised, sign, offsets).depth < .0001) {
              body.x = raised.x;
              body.y = raised.y;
              body.z = raised.z;
              body.vx = oldVX;
              body.vy = 0;
              body.vz = oldVZ;
            }
          }
        }
      }
      const snap = walking ? Math.min(.07, skin + Math.hypot(dx, dz)) : skin;
      const hit = this.query(body, sign, offsets, snap);
      const floor = body.vy * sign <= .001 && hit.floor;
      if (floor) {
        if (hit.floorDepth < 0) body.y += hit.floorDepth / hit.floorY;
        body.vy = 0;
        this.lastSupport.set(body, sign);
        return { grounded: true, anchor: floor.anchor, id: floor.id, normalY: hit.floorY };
      }
      this.lastSupport.delete(body);
      return { grounded: false, anchor: null, id: null, normalY: 0 };
    }
  }

  window.SolidWorld = SolidWorld;
})();
