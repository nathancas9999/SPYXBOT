// Modelage : calcul pur, sans affichage, pour pouvoir tourner en tâche de fond.
export const M = { SABLE: 0, HERBE: 1, TERRE: 2, ROC: 3, PAVE: 4, GRAVIER: 5, CHAMP: 6, CREPI: 7, BOIS: 8, BOISH: 9, CHAUME: 10, TISSU: 11, CUIR: 12, METAL: 13, PEAU: 14, PIERRE: 15, ECORCE: 16, POIL: 17 };

// ---------- Sculpture : une liste de volumes fondus les uns dans les autres ----------
// volume : { a, b?, r, r2?, e?:[ex,ey,ez], k?, os?, z (zone de couleur), m (couche), y?:[min,max], moins? }
const _d = { d: 0 };
function distance(p, x, y, z) {
  const e = p.e; let ax = p.a[0], ay = p.a[1], az = p.a[2], s = 1;
  let px = x - ax, py = y - ay, pz = z - az, r = p.r;
  let bx = 0, by = 0, bz = 0; if (p.b) { bx = p.b[0] - ax; by = p.b[1] - ay; bz = p.b[2] - az; }
  if (e) { px /= e[0]; py /= e[1]; pz /= e[2]; bx /= e[0]; by /= e[1]; bz /= e[2]; s = Math.min(e[0], e[1], e[2]); }
  if (p.b) { const l = bx * bx + by * by + bz * bz; let t = (px * bx + py * by + pz * bz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; px -= bx * t; py -= by * t; pz -= bz * t; if (p.r2 !== undefined) r += (p.r2 - r) * t; }
  let d = (Math.sqrt(px * px + py * py + pz * pz) - r) * s;
  if (p.y) { d = Math.max(d, p.y[0] - y, y - p.y[1]); }
  return d;
}
export function champ(P, x, y, z) {
  let d = 10;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], di = distance(p, x, y, z), k = p.k ?? 0.02;
    if (p.moins) { const h = Math.max(k - Math.abs(d + di), 0) / k; d = Math.max(d, -di) + h * h * k * 0.25; }
    else { const h = Math.max(k - Math.abs(d - di), 0) / k; d = Math.min(d, di) - h * h * k * 0.25; }
  }
  return d;
}

export function sculpterBrut(P, res, nbOs = 0) {
  const mn = [9, 9, 9], mx = [-9, -9, -9];
  for (const p of P) if (!p.moins) for (const q of [p.a, p.b || p.a]) for (let i = 0; i < 3; i++) { const r = Math.max(p.r, p.r2 ?? 0) * (p.e ? p.e[i] : 1); let lo = q[i] - r, hi = q[i] + r; if (i === 1 && p.y) { lo = Math.max(lo, p.y[0]); hi = Math.min(hi, p.y[1]); } mn[i] = Math.min(mn[i], lo); mx[i] = Math.max(mx[i], hi); }
  const o = mn.map(v => v - res * 2.5), n = mx.map((v, i) => Math.ceil((v - o[i]) / res) + 4), [nx, ny, nz] = n;
  const f = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  const g = champ;
  // chaque bloc de 4x4x4 ne retient que les volumes assez proches pour compter
  const bx = Math.ceil(nx / 4), by = Math.ceil(ny / 4), listes = new Array(bx * by * Math.ceil(nz / 4)), kMax = Math.max(...P.map(p => p.k ?? 0.02)), marge = res * 7 + kMax * 2, dist = new Float64Array(P.length);
  const proches = (x, y, z) => { let m = 9; for (let i = 0; i < P.length; i++) { dist[i] = distance(P[i], x, y, z); if (!P[i].moins && dist[i] < m) m = dist[i]; } return P.filter((p, i) => dist[i] < (p.moins ? 0 : Math.max(m, 0)) + Math.max(marge, p.moins ? 0 : 0.07)); };
  const listeDe = (i, j, k) => listes[(i >> 2) + bx * ((j >> 2) + by * (k >> 2))];
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) { // on saute les blocs loin de la surface
    const d = champ(P, o[0] + (i + 1.5) * res, o[1] + (j + 1.5) * res, o[2] + (k + 1.5) * res), loin = Math.abs(d) > res * 5.5 + 0.02, L = loin ? P : (listes[(i >> 2) + bx * ((j >> 2) + by * (k >> 2))] = proches(o[0] + (i + 1.5) * res, o[1] + (j + 1.5) * res, o[2] + (k + 1.5) * res));
    for (let c = k; c < Math.min(k + 4, nz); c++) for (let b = j; b < Math.min(j + 4, ny); b++) for (let a = i; a < Math.min(i + 4, nx); a++) f[I(a, b, c)] = loin ? d : g(L, o[0] + a * res, o[1] + b * res, o[2] + c * res);
  }
  const pos = [], ind = [], blocs = [], som = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0, masque = 0; const q = I(i, j, k);
    for (let v = 0; v < 8; v++) if (f[q + (v & 1) + (v >> 1 & 1) * nx + (v >> 2) * nx * ny] < 0) masque |= 1 << v;
    if (!masque || masque === 255) continue;
    for (let v = 0; v < 8; v++) for (let ax = 0; ax < 3; ax++) { const w = v | (1 << ax); if (w === v || (masque >> v & 1) === (masque >> w & 1)) continue;
      const fa = f[q + (v & 1) + (v >> 1 & 1) * nx + (v >> 2) * nx * ny], fb = f[q + (w & 1) + (w >> 1 & 1) * nx + (w >> 2) * nx * ny], t = fa / (fa - fb);
      sx += (v & 1) + (ax === 0 ? t : 0); sy += (v >> 1 & 1) + (ax === 1 ? t : 0); sz += (v >> 2) + (ax === 2 ? t : 0); c++; }
    som[q] = pos.length / 3; blocs.push(listeDe(i, j, k) || P); pos.push(o[0] + (i + sx / c) * res, o[1] + (j + sy / c) * res, o[2] + (k + sz / c) * res);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? ind.push(a, b, c, a, c, d) : ind.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = I(i, j, k), s = f[q] < 0;
    if (s !== f[q + 1] < 0) quad(som[q - nx - nx * ny], som[q - nx * ny], som[q], som[q - nx], s);
    if (s !== f[q + nx] < 0) quad(som[q - 1 - nx * ny], som[q - 1], som[q], som[q - nx * ny], s);
    if (s !== f[q + nx * ny] < 0) quad(som[q - 1 - nx], som[q - nx], som[q], som[q - 1], s);
  }
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), cou = new Float32Array(nv), zones = new Uint8Array(nv * 2), mix = new Float32Array(nv);
  const si = nbOs ? new Uint8Array(nv * 4) : null, sw = nbOs ? new Float32Array(nv * 4) : null, poids = new Float32Array(nbOs || 1);
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], e = res * 0.7, L = blocs[v];
    const a = champ(L, x + e, y - e, z - e), b = champ(L, x - e, y - e, z + e), c = champ(L, x - e, y + e, z - e), d = champ(L, x + e, y + e, z + e);
    let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d; const l = Math.hypot(gx, gy, gz) || 1; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
    let d1 = 9, d2 = 9, p1 = null, p2 = null; if (nbOs) poids.fill(0);
    for (const p of L) {
      if (p.moins) continue; const reel = distance(p, x, y, z), di = reel + (p.retrait || 0); // retrait : zone de couleur resserrée
      if (di < d1) { if (!p1 || p1.z !== p.z) { d2 = d1; p2 = p1; } d1 = di; p1 = p; } else if (di < d2 && p.z !== p1.z) { d2 = di; p2 = p; }
      if (nbOs) { const w = Math.exp(-Math.max(0, reel) / 0.013); if (p.os.length) for (const [os, k] of p.os) poids[os] += w * (typeof k === 'function' ? k(x, y, z) : k); else poids[p.os] += w; }
    }
    cou[v] = p1.m ?? 11; zones[v * 2] = p1.z; zones[v * 2 + 1] = p2 ? p2.z : p1.z; mix[v] = p2 ? Math.max(0, 0.5 - (d2 - d1) / (res * 0.9)) : 0;
    if (nbOs) { let t = 0; for (let s = 0; s < 4; s++) { let m = 0, mi = 0; for (let i = 0; i < nbOs; i++) if (poids[i] > m) { m = poids[i]; mi = i; } si[v * 4 + s] = mi; sw[v * 4 + s] = m; poids[mi] = 0; t += m; } for (let s = 0; s < 4; s++) sw[v * 4 + s] /= t || 1; if (!t) sw[v * 4] = 1; }
  }
  return { pos: new Float32Array(pos), nor, cou, ind: new Uint32Array(ind), si, sw, zones, mix };
}
