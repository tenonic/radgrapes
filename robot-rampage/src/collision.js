// Collision math. Solid things are boxes lined up with the axes:
// { min: {x, y, z}, max: {x, y, z} }.

export function makeBox(minX, minY, minZ, maxX, maxY, maxZ) {
  return { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };
}

// Move a round thing (seen from above) by dx, dz and push it out of any box it ends up in.
// Moving one axis at a time lets it slide along walls.
export function moveCircle(pos, dx, dz, radius, boxes) {
  pos.x += dx;
  pushOut(pos, radius, boxes);
  pos.z += dz;
  pushOut(pos, radius, boxes);
}

export function pushOut(pos, radius, boxes) {
  for (const b of boxes) {
    const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x));
    const cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
    const ddx = pos.x - cx, ddz = pos.z - cz;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      const push = (radius - d) / d;
      pos.x += ddx * push;
      pos.z += ddz * push;
    } else {
      // The center is inside the box: push out the shortest way.
      const left = pos.x - b.min.x, right = b.max.x - pos.x;
      const back = pos.z - b.min.z, front = b.max.z - pos.z;
      const m = Math.min(left, right, back, front);
      if (m === left) pos.x = b.min.x - radius;
      else if (m === right) pos.x = b.max.x + radius;
      else if (m === back) pos.z = b.min.z - radius;
      else pos.z = b.max.z + radius;
    }
  }
}

// Where along the line from p to q (0 = p, 1 = q) it first enters the box, or null if it misses.
export function segmentBox(p, q, b) {
  let tmin = 0, tmax = 1;
  for (const a of ["x", "y", "z"]) {
    const d = q[a] - p[a];
    if (Math.abs(d) < 1e-9) {
      if (p[a] < b.min[a] || p[a] > b.max[a]) return null;
    } else {
      let t1 = (b.min[a] - p[a]) / d;
      let t2 = (b.max[a] - p[a]) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

// The first box the line from p to q hits: how far along (0..1), or null.
export function segmentHitsAny(p, q, boxes) {
  let best = null;
  for (const b of boxes) {
    const t = segmentBox(p, q, b);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

// Where along the line from p to q it first touches a ball (center c, radius r), or null.
export function segmentSphere(p, q, c, r) {
  const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
  const fx = p.x - c.x, fy = p.y - c.y, fz = p.z - c.z;
  const a = dx * dx + dy * dy + dz * dz;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const cc = fx * fx + fy * fy + fz * fz - r * r;
  if (cc < 0) return 0;               // starts inside
  if (a < 1e-12) return null;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}
