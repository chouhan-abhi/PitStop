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
 * Builds a mapper function (x, y) => [lat, lng] by aligning OpenF1 (x, y) points
 * to the circuit's GeoJSON [lat, lng] points via PCA orientation + minimum nearest-neighbor error.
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
  const scale = geoStats.spread / f1Stats.spread;

  const f1Sample = subsample(validF1, 60);
  const geoSample = subsample(geoIso, 120);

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

  const cosR = Math.cos(best.rot);
  const sinR = Math.sin(best.rot);

  return (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const dx = (x - f1Stats.cx) * scale;
    const dy = (y - f1Stats.cy) * scale * best.mirrorY;
    const tx = geoStats.cx + dx * cosR - dy * sinR;
    const ty = geoStats.cy + dx * sinR + dy * cosR;
    const lat = lat0 + ty;
    const lng = lng0 + tx / cosLat;
    return [lat, lng];
  };
};
