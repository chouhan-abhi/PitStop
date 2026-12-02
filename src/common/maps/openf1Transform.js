// src/common/maps/openf1Transform.js
// Fits OpenF1 track-local Cartesian (x, y) coordinates onto real geographic [lat, lng] GeoJSON track coordinates.

const DEG_TO_RAD = Math.PI / 180;

const mean = (arr, getter) => {
  if (!arr.length) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += getter(arr[i]);
  return sum / arr.length;
};

const principalAngleAndSpread = (pts) => {
  const cx = mean(pts, (p) => p[0]);
  const cy = mean(pts, (p) => p[1]);
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - cx;
    const dy = pts[i][1] - cy;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const n = pts.length || 1;
  sxx /= n;
  syy /= n;
  sxy /= n;
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const spread = Math.sqrt(sxx + syy) || 1;
  return { cx, cy, angle, spread };
};

const subsample = (arr, maxCount = 80) => {
  if (arr.length <= maxCount) return arr;
  const step = arr.length / maxCount;
  const out = [];
  for (let i = 0; i < maxCount; i++) {
    out.push(arr[Math.floor(i * step)]);
  }
  return out;
};

/**
 * Project a 2D point (px, py) onto the closest point on a polyline.
 * Returns { x, y, dist2 }.
 */
const projectOntoPolyline = (px, py, polyline) => {
  let bestX = px;
  let bestY = py;
  let bestD2 = Infinity;

  for (let i = 0; i < polyline.length - 1; i++) {
    const ax = polyline[i][0];
    const ay = polyline[i][1];
    const bx = polyline[i + 1][0];
    const by = polyline[i + 1][1];
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    let t = len2 > 1e-12 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    const dx = px - cx;
    const dy = py - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = cx;
      bestY = cy;
    }
  }

  return { x: bestX, y: bestY, dist2: bestD2 };
};

/**
 * Builds a mapper function (x, y) => [lat, lng] by aligning OpenF1 (x, y) points
 * to the circuit's GeoJSON [lat, lng] points via PCA orientation, ICP refinement,
 * and polyline snapping so car markers ride cleanly on the circuit route.
 */
export const buildOpenF1ToLatLngMapper = (openf1Points = [], geoLatLngs = []) => {
  const validF1 = openf1Points
    .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
    .map((p) => [p.x, p.y]);

  if (validF1.length < 10 || geoLatLngs.length < 10) {
    return null;
  }

  const lat0 = mean(geoLatLngs, (p) => p[0]);
  const lng0 = mean(geoLatLngs, (p) => p[1]);
  const cosLat = Math.cos(lat0 * DEG_TO_RAD) || 1;

  // Convert GeoJSON to isotropic local coordinates around centroid
  const geoIso = geoLatLngs.map(([lat, lng]) => [(lng - lng0) * cosLat, lat - lat0]);

  const f1Stats = principalAngleAndSpread(validF1);
  const geoStats = principalAngleAndSpread(geoIso);
  let scale = geoStats.spread / f1Stats.spread;

  const f1Sample = subsample(validF1, 60);
  const geoSample = subsample(geoIso, 140);

  // Test PCA angle + 180 flip, with and without Y-mirror (OpenF1 sometimes has inverted Y)
  const baseDelta = geoStats.angle - f1Stats.angle;
  const candidates = [
    { rot: baseDelta, mirrorY: 1 },
    { rot: baseDelta + Math.PI, mirrorY: 1 },
    { rot: geoStats.angle + f1Stats.angle, mirrorY: -1 },
    { rot: geoStats.angle + f1Stats.angle + Math.PI, mirrorY: -1 },
  ];

  let best = candidates[0];
  let bestError = Infinity;

  for (const cand of candidates) {
    const cosR = Math.cos(cand.rot);
    const sinR = Math.sin(cand.rot);
    let err = 0;

    for (let i = 0; i < f1Sample.length; i++) {
      const dx = (f1Sample[i][0] - f1Stats.cx) * scale;
      const dy = (f1Sample[i][1] - f1Stats.cy) * scale * cand.mirrorY;
      const tx = geoStats.cx + dx * cosR - dy * sinR;
      const ty = geoStats.cy + dx * sinR + dy * cosR;

      let minD2 = Infinity;
      for (let j = 0; j < geoSample.length; j++) {
        const ddx = tx - geoSample[j][0];
        const ddy = ty - geoSample[j][1];
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < minD2) minD2 = d2;
      }
      err += minD2;
    }

    if (err < bestError) {
      bestError = err;
      best = cand;
    }
  }

  // Fine-tune rotation & translation (2-pass ICP against GeoJSON segments)
  let rot = best.rot;
  let offsetX = 0;
  let offsetY = 0;
  const rotStep = 0.035; // ~2 degrees

  for (let pass = 0; pass < 2; pass++) {
    const step = pass === 0 ? rotStep : rotStep * 0.35;
    let bestLocalRot = rot;
    let bestLocalErr = Infinity;

    for (let d = -3; d <= 3; d++) {
      const testRot = rot + d * step;
      const c = Math.cos(testRot);
      const s = Math.sin(testRot);
      let err = 0;
      for (let i = 0; i < f1Sample.length; i++) {
        const dx = (f1Sample[i][0] - f1Stats.cx) * scale;
        const dy = (f1Sample[i][1] - f1Stats.cy) * scale * best.mirrorY;
        const tx = geoStats.cx + dx * c - dy * s + offsetX;
        const ty = geoStats.cy + dx * s + dy * c + offsetY;
        err += projectOntoPolyline(tx, ty, geoSample).dist2;
      }
      if (err < bestLocalErr) {
        bestLocalErr = err;
        bestLocalRot = testRot;
      }
    }
    rot = bestLocalRot;

    // Mean residual translation shift
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    let shiftX = 0;
    let shiftY = 0;
    for (let i = 0; i < f1Sample.length; i++) {
      const dx = (f1Sample[i][0] - f1Stats.cx) * scale;
      const dy = (f1Sample[i][1] - f1Stats.cy) * scale * best.mirrorY;
      const tx = geoStats.cx + dx * c - dy * s + offsetX;
      const ty = geoStats.cy + dx * s + dy * c + offsetY;
      const proj = projectOntoPolyline(tx, ty, geoSample);
      shiftX += proj.x - tx;
      shiftY += proj.y - ty;
    }
    offsetX += shiftX / f1Sample.length;
    offsetY += shiftY / f1Sample.length;
  }

  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const snapMaxDist2 = Math.pow(geoStats.spread * 0.08, 2);

  return (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const dx = (x - f1Stats.cx) * scale;
    const dy = (y - f1Stats.cy) * scale * best.mirrorY;
    let tx = geoStats.cx + dx * cosR - dy * sinR + offsetX;
    let ty = geoStats.cy + dx * sinR + dy * cosR + offsetY;

    // Snap onto the GeoJSON route polyline when within track tolerance
    const proj = projectOntoPolyline(tx, ty, geoIso);
    if (proj.dist2 <= snapMaxDist2) {
      tx = proj.x;
      ty = proj.y;
    }

    const lat = lat0 + ty;
    const lng = lng0 + tx / cosLat;
    return [lat, lng];
  };
};
