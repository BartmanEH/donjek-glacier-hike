// 3D view of the route: the topo map laid over the real terrain, 1 unit = 1 km (heights true unless the height button stretches them, v1.37), sun-shaded (v1.38).
// Terrain: img/terrain (tools/make_terrain.py). Library: three.js r170 in lib/.
import * as THREE from './lib/three.module.min.js';
import { OrbitControls } from './lib/OrbitControls.js';
import { Line2 } from './lib/Line2.js';
import { LineGeometry } from './lib/LineGeometry.js';
import { LineMaterial } from './lib/LineMaterial.js';

// v1.37: heights from ArcticDEM 10 m (tools/make_dem.py), a point every 21 m: 1279 x 1491. BEFORE: 640 x 746 (42 m) from coarser free tiles.
// WHY: Bart, 2026-12-21: Atlas Pass "doesn't seem steep enough"; the ground there was 21-32 degrees where ArcticDEM shows 39-50. The border keeps 42 m (N0, M0).
const N = 1279, M = 1491, N0 = 640, M0 = 746, MAPW = 4800, MAPH = 5592;
// v1.22, the glacier toe in fine detail (Bart, 2026-12-20: "i'd like some vertical wall perspective at the toe"). heights.bin has a point every 42 m, which made
// a 100 m ramp of the 45 m ice wall; toe.bin (tools/make_toe.py) splits cells I..I+NX, J..J+NY in K: every 6 m. Heights of 2019-09-08, so only with that year's picture.
const TOE = { I: 320, J: 1068, NX: 200, NY: 240, K: 4 };      // v1.37: on the 21 m grid, a point every 5.25 m (BEFORE: 160, 534, 100, 120, 7)
const WX = 55.66 * 0.48064, WZ = 64.848 * 0.48064;   // km on the ground: web-map metres x cos(61.27 deg)
// v1.35: a border around the map (5 km, 10 km from v1.36) (Bart, 2026-12-21: "it looks very cut off"): border.bin (tools/make_border.py), the same grid grown by B
// points (about 42 m apart) on every side. The map's own terrain is unchanged; the border is a ring of its own that meets it point for point.
// v1.36: 10 km, B = 240 (BEFORE v1.35: 120, 5 km). WHY: Bart, 2026-12-21: "expand 3D view same amount again".
const B = 240, NB = N0 + 2 * B, MB = M0 + 2 * B, EX = WX * (NB - 1) / (N0 - 1), EZ = WZ * (MB - 1) / (M0 - 1);      // B in 42 m points
// the border's frame in web-map metres (west, north, width, height), for its satellite picture
const EDGE = { x: -15546880 - B * 55660 / (N0 - 1), y: 8721044 + B * 64848 / (M0 - 1), w: 55660 * (NB - 1) / (N0 - 1), h: 64848 * (MB - 1) / (M0 - 1) };

export async function create(stage, route, sign, photos) {
  const [buf, tex, bbuf] = await Promise.all([
    fetch('img/terrain/heights.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync('img/terrain/topo.webp'),
    fetch('img/terrain/border.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
  ]);
  const h = new Uint16Array(buf), hb = new Uint16Array(bbuf);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#10161d');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.02, 200);

  // height in km at map position u, v (0..1 from the north-west corner)
  let toeH = null, toeOn = false;      // fine heights in decimetres; whether they are showing
  const TW = TOE.NX * TOE.K + 1, TH = TOE.NY * TOE.K + 1;
  // v1.37: heights can be exaggerated (ex, 1 to 3; Bart, 2026-12-21: "what about an elevation exaggeration control multiplier?"). The terrain
  // meshes sit in world, stretched by ex; heightAt gives the stretched height, so the camera, trail, signs and dot stay on the ground. The
  // elevation numbers (profile) are taken once at ex = 1.
  let ex = 1;
  const world = new THREE.Group(); scene.add(world);
  const heightAt = (u, v) => rawAt(u, v) * ex;
  const rawAt = (u, v) => {
    if (toeOn) {
      const a = (u * (N - 1) - TOE.I) * TOE.K, b = (v * (M - 1) - TOE.J) * TOE.K;
      if (a >= 0 && b >= 0 && a < TW - 1 && b < TH - 1) {
        const i = a | 0, j = b | 0, f = a - i, g = b - j, o = j * TW + i;
        return ((toeH[o] * (1 - f) + toeH[o + 1] * f) * (1 - g) + (toeH[o + TW] * (1 - f) + toeH[o + TW + 1] * f) * g) / 10000;
      }
    }
    if (u < 0 || u > 1 || v < 0 || v > 1) {      // v1.35: in the border
      const a = Math.min(NB - 1.001, Math.max(0, u * (N0 - 1) + B)), b = Math.min(MB - 1.001, Math.max(0, v * (M0 - 1) + B));
      const i = a | 0, j = b | 0, f = a - i, g = b - j, o = j * NB + i;
      return ((hb[o] * (1 - f) + hb[o + 1] * f) * (1 - g) + (hb[o + NB] * (1 - f) + hb[o + NB + 1] * f) * g) / 1000;
    }
    const a = Math.min(N - 1.001, Math.max(0, u * (N - 1))), b = Math.min(M - 1.001, Math.max(0, v * (M - 1)));
    const i = a | 0, j = b | 0, f = a - i, g = b - j, o = j * N + i;
    return ((h[o] * (1 - f) + h[o + 1] * f) * (1 - g) + (h[o + N] * (1 - f) + h[o + N + 1] * f) * g) / 1000;
  };
  const at = (p, up) => { const u = p[0] / MAPW, v = p[1] / MAPH; return new THREE.Vector3((u - 0.5) * WX, heightAt(u, v) + up, (v - 0.5) * WZ); };

  // v1.38: sun shading. The terrain was lit only by the picture on it (the satellite's, taken from above), so a 40 degree scree face
  // looked as flat as the valley floor. WHY: Bart, 2026-12-21, of photo 33 in Atlas Pass: "it's so steep, i'm still not getting that impression".
  // NOW: each point's tilt toward a sun in the south-south-west, 35 degrees up (summer afternoon there), lightens or darkens it; flat ground
  // keeps its colour. The normals are worked out from the height grid; the shader stretches them with the height button (world.scale.y).
  const SUN = new THREE.Vector3(-0.41, 0.574, 0.709).normalize(), SUN_D = 0.85, SUN_A = 1 - SUN_D * SUN.y;
  const sunlit = mat => {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSun;').replace('#include <project_vertex>',
        `#include <project_vertex>
        vec3 sn = normalize(vec3(normal.x, normal.y / modelMatrix[1][1], normal.z));
        vSun = ${SUN_A.toFixed(4)} + ${SUN_D.toFixed(4)} * max(dot(sn, vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})), 0.0);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSun;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= vSun;\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'sun';
    return mat;
  };
  const gridNormals = (nx, ny, get, dx, dz) => {      // get(i, j): height in km
    const n = new Float32Array(nx * ny * 3);
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(ny - 1, j + 1);
      const gx = (get(i1, j) - get(i0, j)) / ((i1 - i0) * dx), gz = (get(i, j1) - get(i, j0)) / ((j1 - j0) * dz), l = Math.hypot(gx, 1, gz);
      n[k * 3] = -gx / l; n[k * 3 + 1] = 1 / l; n[k * 3 + 2] = -gz / l;
    }
    return n;
  };

  // terrain
  const pos = new Float32Array(N * M * 3), uv = new Float32Array(N * M * 2), idx = new Uint32Array((N - 1) * (M - 1) * 6);
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < N; i++, k++) {
    pos[k * 3] = (i / (N - 1) - 0.5) * WX; pos[k * 3 + 1] = h[k] / 1000; pos[k * 3 + 2] = (j / (M - 1) - 0.5) * WZ;
    uv[k * 2] = i / (N - 1); uv[k * 2 + 1] = 1 - j / (M - 1);
  }
  // the cells the fine toe replaces come last, so they can be left out
  const inToe = (i, j) => i >= TOE.I && i < TOE.I + TOE.NX && j >= TOE.J && j < TOE.J + TOE.NY;
  let k6 = 0;
  for (const last of [false, true]) for (let j = 0; j < M - 1; j++) for (let i = 0; i < N - 1; i++) {
    if (inToe(i, j) !== last) continue;
    const a = j * N + i;
    idx[k6++] = a; idx[k6++] = a + N; idx[k6++] = a + 1; idx[k6++] = a + 1; idx[k6++] = a + N; idx[k6++] = a + N + 1;
  }
  const land = new THREE.BufferGeometry();
  land.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  land.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  land.setAttribute('normal', new THREE.BufferAttribute(gridNormals(N, M, (i, j) => h[j * N + i] / 1000, WX / (N - 1), WZ / (M - 1)), 3));      // v1.38
  land.setIndex(new THREE.BufferAttribute(idx, 1));
  // v1.37: once on the graphics card the big arrays are let go (heights come from h); the bounds are worked out first
  const letGo = g => { g.computeBoundingSphere(); g.computeBoundingBox(); Object.values(g.attributes).concat(g.index || []).forEach(a => a.onUpload(function () { this.array = null; })); };
  letGo(land);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const landMat = sunlit(new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  world.add(new THREE.Mesh(land, landMat));
  let satTex = null;   // v1.9: the satellite picture (a canvas from site.js), made into a texture once

  let toe = null, toeTex = null, toeWanted = false;
  const makeToe = () => {
    const p = new Float32Array(TW * TH * 3), t = new Float32Array(TW * TH * 2), c = new Float32Array(TW * TH * 3), x = new Uint32Array((TW - 1) * (TH - 1) * 6);
    const step = WX / (N - 1) / TOE.K * 10000;      // decimetres between points
    for (let j = 0, k = 0; j < TH; j++) for (let i = 0; i < TW; i++, k++) {
      const u = (TOE.I + i / TOE.K) / (N - 1), v = (TOE.J + j / TOE.K) / (M - 1);
      p[k * 3] = (u - 0.5) * WX; p[k * 3 + 1] = toeH[k] / 10000; p[k * 3 + 2] = (v - 0.5) * WZ; t[k * 2] = u; t[k * 2 + 1] = 1 - v;
      // Only walls are shaded (from about 35 degrees, full at 60): seen from straight above, the picture has no ice face to show.
      const l = j * TW, e = toeH[l + Math.max(0, i - 1)], w = toeH[l + Math.min(TW - 1, i + 1)], n = toeH[Math.max(0, j - 1) * TW + i], s = toeH[Math.min(TH - 1, j + 1) * TW + i];
      let f = Math.min(1, Math.max(0, (Math.hypot(w - e, s - n) / 2 / step - 0.7) / 1)); f = f * f * (3 - 2 * f);
      c[k * 3] = 1 - 0.5 * f; c[k * 3 + 1] = 1 - 0.4 * f; c[k * 3 + 2] = 1 - 0.32 * f;
    }
    for (let j = 0, k = 0; j < TH - 1; j++) for (let i = 0; i < TW - 1; i++) {
      const a = j * TW + i;
      x[k++] = a; x[k++] = a + TW; x[k++] = a + 1; x[k++] = a + 1; x[k++] = a + TW; x[k++] = a + TW + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(gridNormals(TW, TH, (i, j) => toeH[j * TW + i] / 10000, WX / (N - 1) / TOE.K, WZ / (M - 1) / TOE.K), 3));      // v1.38
    g.setIndex(new THREE.BufferAttribute(x, 1));
    toe = new THREE.Mesh(g, sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
    world.add(toe);
  };
  const showToe = on => {
    if (toe) { toe.visible = on; toe.material.map = toeTex || landMat.map; toe.material.needsUpdate = true; }
    if (on !== toeOn) {
      toeOn = on; land.setDrawRange(0, on ? idx.length - TOE.NX * TOE.NY * 6 : Infinity);
      drawTrail(); setPins(); size();
    }
    dirty = true;
  };

  // v1.35: the 5 km border, a ring around the map's terrain (cells inside it are left out). Shaded relief until its satellite picture comes.
  const bpos = new Float32Array(NB * MB * 3), buv = new Float32Array(NB * MB * 2), bcol = new Float32Array(NB * MB * 3);
  for (let j = 0, k = 0; j < MB; j++) for (let i = 0; i < NB; i++, k++) {
    bpos[k * 3] = ((i - B) / (N0 - 1) - 0.5) * WX; bpos[k * 3 + 1] = hb[k] / 1000; bpos[k * 3 + 2] = ((j - B) / (M0 - 1) - 0.5) * WZ;
    buv[k * 2] = i / (NB - 1); buv[k * 2 + 1] = 1 - j / (MB - 1);
    // v1.38: one earth colour; the sun shading (below) gives the relief. BEFORE: its own relief, lit from the north-west, in these colours.
    bcol[k * 3] = 0.4; bcol[k * 3 + 1] = 0.38; bcol[k * 3 + 2] = 0.31;
  }
  const bidx = [];
  for (let j = 0; j < MB - 1; j++) for (let i = 0; i < NB - 1; i++) {
    if (i >= B && i < B + N0 - 1 && j >= B && j < B + M0 - 1) continue;      // the map's own terrain
    const a = j * NB + i;
    bidx.push(a, a + NB, a + 1, a + 1, a + NB, a + NB + 1);
  }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute('position', new THREE.BufferAttribute(bpos, 3)); ring.setAttribute('uv', new THREE.BufferAttribute(buv, 2));
  ring.setAttribute('color', new THREE.BufferAttribute(bcol, 3)); ring.setIndex(new THREE.BufferAttribute(new Uint32Array(bidx), 1));
  ring.setAttribute('normal', new THREE.BufferAttribute(gridNormals(NB, MB, (i, j) => hb[j * NB + i] / 1000, WX / (N0 - 1), WZ / (M0 - 1)), 3));      // v1.38
  const ringMat = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  letGo(ring);
  world.add(new THREE.Mesh(ring, ringMat));
  let ringTex = null;

  // cut sides, so it looks like a solid block (v1.35: around the border; BEFORE: around the map's own terrain)
  const rim = [], side = [], base = 0.4;
  for (let i = 0; i < NB; i++) rim.push(i);
  for (let j = 1; j < MB; j++) rim.push(j * NB + NB - 1);
  for (let i = NB - 2; i >= 0; i--) rim.push((MB - 1) * NB + i);
  for (let j = MB - 2; j >= 0; j--) rim.push(j * NB);
  for (let k = 0; k < rim.length - 1; k++) {
    const a = rim[k] * 3, b = rim[k + 1] * 3, pos = bpos;
    side.push(pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[a], base, pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[b], base, pos[b + 2], pos[a], base, pos[a + 2]);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(side, 3));
  world.add(new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ color: '#4a4036', side: THREE.DoubleSide })));

  // the trail, 15 m above the ground so the terrain doesn't swallow it
  const red = new LineMaterial({ color: '#e00000', linewidth: 4 });
  const trail = new THREE.Group(); scene.add(trail);
  const drawTrail = () => { trail.children.slice().forEach(l => { trail.remove(l); l.geometry.dispose(); }); route.track.forEach(seg => {      // again when the toe's heights change
    const line = []; let last = null;
    seg.forEach((p, i) => {
      if (last && i < seg.length - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) < 3) return;
      const v = at(p, 0.015); line.push(v.x, v.y, v.z); last = p;
    });
    if (line.length > 3) trail.add(new Line2(new LineGeometry().setPositions(line), red));
  }); };
  drawTrail();

  // signs and names: same size on screen at any distance, on thin poles
  const flags = [], poles = [];
  const flag = (p, up, w, hgt, paint) => {
    const c = document.createElement('canvas'), k = 3, g = c.getContext('2d');
    c.width = w * k; c.height = hgt * k; g.scale(k, k); paint(g, w / 2, hgt / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, alphaTest: 0.05 }));
    const foot = at(p, 0); sp.position.copy(foot); sp.position.y += up; sp.center.set(0.5, 0); sp.userData.at = p; sp.userData.up = up;
    flags.push([sp, w, hgt]); poles.push(foot.x, foot.y, foot.z, sp.position.x, sp.position.y, sp.position.z);
    sp.renderOrder = 2;
    scene.add(sp);
    return sp;
  };
  const campSigns = route.camps.map((p, i) => flag(p, 0.35, 44, 28, (g, x, y) => sign(g, i + 1, x, y)));
  const carSign = flag(route.car, 0.35, 34, 34, (g, x, y) => sign(g, 0, x, y));
  const names = route.names.map(n => flag([n[1], n[2]], 0.5, n[0].length * 8 + 16, 22, (g, x, y) => {
    g.font = 'bold 14px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(n[0], x, y); g.fillStyle = '#fff'; g.fillText(n[0], x, y);
  }));
  names.forEach(sp => { sp.renderOrder = 1; sp.material.depthWrite = false; });   // camp signs win where they overlap
  const pole = new THREE.BufferGeometry(); pole.setAttribute('position', new THREE.Float32BufferAttribute(poles, 3));
  const standing = [...campSigns, carSign, ...names];      // v1.37: put back on the ground when ex changes
  const restand = () => {
    const list = [];
    standing.forEach(sp => { const f = at(sp.userData.at, 0); sp.position.set(f.x, f.y + sp.userData.up, f.z); list.push(f.x, f.y, f.z, f.x, f.y + sp.userData.up, f.z); });
    pole.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); pole.computeBoundingSphere();
  };
  scene.add(new THREE.LineSegments(pole, new THREE.LineBasicMaterial({ color: '#111' })));

  // Fly-through. Order in the file: [main loop 1, main loop 2 (ends at the car), first day up Burwash Creek, from the car to there].
  const km = p => [(p[0] / MAPW - 0.5) * WX, (p[1] / MAPH - 0.5) * WZ];
  const [one, two, start, car] = route.track, near = (list, q, from, to = list.length) => {
    let best = from, d = Infinity;
    for (let i = from; i < to; i++) { const e = Math.hypot(list[i][0] - q[0], list[i][1] - q[1]); if (e < d) { d = e; best = i; } }
    return best;
  };
  const walk = [...car, ...start, ...one, ...two].map(km);
  const kept = [walk[0]], dist = [0];                  // steps of 30 m or more: drops the GPS wobble while standing still
  walk.forEach(p => { const l = kept[kept.length - 1], e = Math.hypot(p[0] - l[0], p[1] - l[1]); if (e >= 0.03) { kept.push(p); dist.push(dist[dist.length - 1] + e); } });
  const STEP = 0.05, total = dist[dist.length - 1], path = [];
  for (let d = 0, i = 0; d <= total; d += STEP) {
    while (i < dist.length - 2 && dist[i + 1] < d) i++;
    const f = (d - dist[i]) / (dist[i + 1] - dist[i]);
    path.push([kept[i][0] + (kept[i + 1][0] - kept[i][0]) * f, kept[i][1] + (kept[i + 1][1] - kept[i][1]) * f]);
  }
  const L = path.length, soften = (list, r) => list.map((_, i) => {
    let a = 0, b = 0, n = 0;
    for (let k = Math.max(0, i - r); k <= Math.min(L - 1, i + r); k++) { a += list[k][0]; b += list[k][1]; n++; }
    return [a / n, b / n];
  });
  const smooth = soften(soften(path, 10), 10);          // the camera follows this; the dot follows the real track
  const pick = (list, t) => { const i = Math.min(L - 2, t | 0), f = t - i; return [list[i][0] + (list[i + 1][0] - list[i][0]) * f, list[i][1] + (list[i + 1][1] - list[i][1]) * f]; };
  const ground = (a, b) => heightAt(a / WX + 0.5, b / WZ + 0.5);
  const profile = path.map(p => ground(p[0], p[1]) * 1000);
  const nights = []; route.camps.map(km).forEach(c => nights.push(near(path, c, nights.length ? nights[nights.length - 1] : 0)));

  // Photo flags. Places come from tools/photos.json; the day keeps the way out and the way back apart where they share a valley.
  const stops = [];
  const sortStops = () => {
    stops.length = 0;
    photos.forEach(p => {
      if (p.camp) { stops.push({ i: nights[p.camp - 1], camp: p.camp, photo: p }); return; }
      stops.push({ i: near(path, km(p.at), p.day > 1 ? nights[p.day - 2] : 0, p.day < 9 ? nights[p.day - 1] + 1 : L), photo: p });
    });
    nights.forEach((n, k) => { if (!stops.some(s => s.camp === k + 1)) stops.push({ i: n, camp: k + 1, photo: null }); });
    stops.sort((a, b) => a.i - b.i);
  };
  const toMap = ([a, b]) => [(a / WX + 0.5) * MAPW, (b / WZ + 0.5) * MAPH];
  const pins = [], pinPoles = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#111' }));
  pinPoles.frustumCulled = false; scene.add(pinPoles);
  const setPins = () => {
   pins.splice(0).forEach(n => (n.camp ? [n.pic] : [n.dotPin, n.pic]).forEach(sp => {
     scene.remove(sp); sp.material.map.dispose(); sp.material.dispose();
     flags.splice(flags.findIndex(f => f[0] === sp), 1);
   }));
   campSigns.forEach(sp => { sp.userData.photo = null; sp.visible = true; });
   sortStops(); poles.length = 0;
   stops.forEach(s => {
    if (s.camp) {
      // v1.7 BEFORE: a camp's photo only showed in the corner card or on a click. NOW: close by, the photo stands on the pole with the sign on its top edge.
      if (!s.photo) return;
      const sp = campSigns[s.camp - 1], pic = flag(route.camps[s.camp - 1], 0.35, 78, 68, () => {});
      pic.visible = false; pic.renderOrder = 3;
      sp.userData.photo = pic.userData.photo = s.photo;
      pins.push({ p: path[s.i], dotPin: sp, pic, thumb: s.photo.thumb, loaded: false, camp: s.camp });
      return;
    }
    // BEFORE v1.20: a photo within 200 m of the last flag got none ("one flag per place; the viewer's arrows reach the others").
    // WHY: Bart, 2026-12-20: the two "Crossing Chert Creek" photos, moved 90 m apart, showed as one. NOW: it stands beside it, k flags to the right.
    const p0 = path[s.i], l = pins.filter(n => !n.camp).pop(), shared = l && Math.hypot(p0[0] - l.p[0], p0[1] - l.p[1]) < 0.2;
    const p = shared ? l.p : p0, k = shared ? l.k + 1 : 0;
    const spot = toMap(p);
    const dotPin = flag(spot, 0.12, 22, 18, (g, x, y) => {                // from afar: a small camera
      g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect(x - 9, y - 5, 18, 12, 2.5); g.rect(x - 4, y - 8, 8, 3); g.fill(); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(x, y + 1, 3.2, 0, 7); g.fill();
    });
    const pic = flag(spot, 0.12, 78, 54, () => {});                        // close by: the photo itself
    pic.visible = false;
    if (k) { dotPin.center.x -= k * 1.1; pic.center.x -= k * 1.05; }        // v1.20: side by side on the same pole
    dotPin.userData.photo = pic.userData.photo = s.photo;
    pins.push({ p, k, dotPin, pic, thumb: s.photo.thumb, loaded: false });
   });
   pinPoles.geometry.dispose(); pinPoles.geometry = new THREE.BufferGeometry();
   pinPoles.geometry.setAttribute('position', new THREE.Float32BufferAttribute(poles, 3));
  };
  setPins();
  const showPins = (far) => pins.forEach(n => {
    // v1.25 BEFORE: pictures within 7 km, camera icons beyond. WHY: Bart, 2026-12-20, asked why some photos weren't there; chose 12 km. NOW: 12 km.
    const close = camera.position.distanceTo(n.pic.position) < 12;
    if (close && !n.loaded) {
      n.loaded = true;
      const im = new Image();
      im.onload = () => {
        const c = n.pic.material.map.image, g = c.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); const top = c.height - 162;      // 162 = 54 x 3, the photo; a camp has its sign above
        g.fillStyle = '#fff'; g.fillRect(0, top, c.width, 162); g.drawImage(im, 7, top + 7, c.width - 14, 148);
        if (n.camp) { g.scale(3, 3); sign(g, n.camp, 39, 14); }
        n.pic.material.map.needsUpdate = true; n.ready = true; dirty = true;
      };
      im.src = n.thumb;
    }
    n.pic.visible = close && !!n.ready; n.dotPin.visible = !n.pic.visible && (far || !!n.camp);
  });

  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
  g.beginPath(); g.arc(32, 32, 24, 0, 7); g.fillStyle = '#1565c0'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke();
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), sizeAttenuation: false, depthTest: false }));
  dot.renderOrder = 5; dot.visible = false; scene.add(dot); flags.push([dot, 20, 20]);

  let t = 0, speed = 1, flying = false, then = 0, yaw = 0, camY = 0, lookY = 0, listener = () => {}, passed = () => {}, hold = 0, campNow = 0, pauseSec = 3;
  // v1.15, flight camera: back = how far behind the dot (+/- and the wheel), lift = tilt up toward the mountains in radians (drag up/down).
  let back = 1, lift = 0;
  const tell = () => {
    const i = Math.round(t), leg = nights.filter(n => n <= i).length;
    listener({ flying, speed, at: t / (L - 1), leg, km: t * STEP, metres: Math.round(profile[Math.min(L - 1, i)] / 10) * 10, started: dot.visible, camp: campNow, standing: !!stood });
  };
  const chase = (dt, jump) => {
    const here = pick(path, t), mid = pick(smooth, t), ahead = pick(smooth, Math.min(L - 1.01, t + 14)), behind = pick(smooth, Math.max(0, t - 6));
    const dx = ahead[0] - behind[0], dz = ahead[1] - behind[1], gy = ground(here[0], here[1]);
    if (Math.hypot(dx, dz) > 0.1) {
      const want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += turn * (jump ? 1 : 1 - Math.exp(-dt * 1.4 * Math.max(1, speed)));
    }
    const x = mid[0] - Math.sin(yaw) * 2 * back, z = mid[1] - Math.cos(yaw) * 2 * back;
    let y = gy + 0.95 * back;                                  // high enough to see the dot over any ridge in between
    for (let f = 0; f < 0.85; f += 0.07) {
      const top = ground(x + (here[0] - x) * f, z + (here[1] - z) * f) + 0.12;
      y = Math.max(y, (top - gy * f) / (1 - f));
    }
    y = Math.min(y, gy + 3 * back);
    const ease = jump ? 1 : 1 - Math.exp(-dt * 1.8 * Math.max(1, speed));
    camY += (y - camY) * ease; lookY += (gy - lookY) * ease;
    camera.position.set(x, Math.max(camY, ground(x, z) + 0.1), z);
    controls.target.set(mid[0] + Math.sin(yaw) * 0.4, lookY, mid[1] + Math.cos(yaw) * 0.4);
    camera.lookAt(controls.target);
    if (lift) camera.rotateX(lift);                     // v1.15: tilted up (or down) by dragging during the flight
    dot.position.set(here[0], gy + 0.02, here[1]);
    dirty = true; tell();
  };

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.4, 1);
  // v1.22 BEFORE: no closer than 1.5 km and 120 m above the ground. WHY: to stand before the ice wall. NOW: 300 m and 30 m.
  controls.minDistance = 0.3; controls.maxDistance = 80; controls.maxPolarAngle = 1.5;
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = false; controls.zoomToCursor = true;
  // v1.28: toward the pointer only for the mouse wheel; a pinch zooms on the middle of the view.
  // BEFORE: a pinch zoomed toward the point between the fingers. WHY: Bart, 2026-12-20, on his phone: "it moves the center of map".
  // v1.29: at every touch, the point the view turns and zooms around moves to the ground in the middle of the screen (the view itself stays).
  // BEFORE: it stayed where the last pan or tilt left it, often under a mountain or far behind what was on screen. WHY: Bart, 2026-12-20, on his
  // iPhone: pan to the glacier toe, tilt, then pinch, and "it goes wildly out of place". NOW: a pinch zooms toward what is in the middle.
  const centreGround = () => {
    const o = camera.position, d = new THREE.Vector3(); camera.getWorldDirection(d);
    const below = t => o.y + d.y * t < ground(o.x + d.x * t, o.z + d.z * t);
    let t0 = 0, t = 0.01;
    while (t < 150 && !below(t)) { t0 = t; t += Math.max(0.01, t * 0.02); }
    if (t >= 150) return null;
    for (let k = 0; k < 20; k++) { const m = (t0 + t) / 2; if (below(m)) t = m; else t0 = m; }
    return o.clone().addScaledVector(d, t);
  };
  const tips = new Map();             // fingers on the 3D view (v1.30)
  renderer.domElement.parentNode.addEventListener('pointerdown', e => {
    const mouse = e.pointerType === 'mouse';
    // v1.32: three.js handles the mouse and one finger (turn); two fingers are all ours (below), so its zoom and pan are off for touches
    // and its turn only for the first finger. BEFORE (v1.31): its pan for two fingers, which did nothing on Bart's iPhone ("still no pan").
    controls.zoomToCursor = controls.enableZoom = controls.enablePan = mouse;
    controls.enableRotate = mouse || (tips.size === 0 && !twoDone);
    // v1.34: no coasting after a touch: the view stops when the fingers stop (BEFORE: three.js's damping glided on; WHY: Bart, 2026-12-20,
    // on his iPhone: "sometimes, the view changes on its own"). The mouse keeps its glide.
    controls.enableDamping = mouse;
    if (!controls.enabled) return;                            // flying: the flight has its own camera
    const p = centreGround();
    if (p && p.distanceTo(camera.position) > controls.minDistance * 1.2 && Math.abs(p.x) < EX / 2 && Math.abs(p.z) < EZ / 2) {      // v1.35: EX, EZ (was WX, WZ)
      controls.target.copy(p); controls.update(); dirty = true;
    }
  }, true);
  // v1.30: when not flying, a pinch is a lens zoom, as in the flight: the middle of the picture grows and the camera stays (up to 6x).
  // Pinching out at normal zoom moves the camera back instead, to see more. Two fingers still slide the map; one finger still turns it.
  // BEFORE (to v1.29): a pinch moved the camera toward the middle (three.js's dolly). WHY: Bart, 2026-12-20, on his iPhone: "all pinch does
  // is change the altitude"; he wants "whatever you're looking at, when you zoom you see more of the middle magnified".
  // v1.31 BEFORE (v1.30): controls.touches.TWO = TOUCH.PAN, which three.js ignores for two fingers, so they did nothing. WHY: Bart, 2026-12-20: "two finger
  // pan doesn't work". NOW: its usual zoom-and-pan, with its zoom switched off for touches (enableZoom, set at each pointerdown above).
  // v1.32: that pan still did nothing on his iPhone, while this pinch worked; so this code slides the map too: the point between the fingers
  // moves the map along with it, through three.js's own pan step (_pan) so it moves as far as a mouse right-drag would.
  let tipGap = null, tipMid = null;
  const mid = () => { const [a, b] = [...tips.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const gap = () => { const [a, b] = [...tips.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  renderer.domElement.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !controls.enabled) return;
    tips.set(e.pointerId, [e.clientX, e.clientY]); tipGap = tips.size === 2 ? gap() : null; tipMid = tips.size === 2 ? mid() : null;
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!tips.has(e.pointerId) || !controls.enabled) return;
    tips.set(e.pointerId, [e.clientX, e.clientY]);
    if (tips.size !== 2 || !tipGap) return;
    const m = mid();
    if (tipMid) { controls._pan((m[0] - tipMid[0]) * controls.panSpeed, (m[1] - tipMid[1]) * controls.panSpeed); controls.update(); }
    tipMid = m; dirty = true;
    const d = gap(); if (d < 10) return;
    const f = d / tipGap; tipGap = d;
    if (f >= 1 || camera.zoom > 1) {
      camera.zoom = Math.max(1, Math.min(6, camera.zoom * f)); camera.updateProjectionMatrix(); fitFlags();
    } else {                                                  // out past normal: step back from the middle
      const v = camera.position.clone().sub(controls.target);
      camera.position.copy(controls.target).add(v.setLength(Math.min(controls.maxDistance, v.length() / f)));
    }
    controls.rotateSpeed = controls.panSpeed = 1 / camera.zoom;   // a finger moves the zoomed picture as far as itself
    dirty = true;
  });
  const tipUp = e => { tips.delete(e.pointerId); tipGap = tips.size === 2 ? gap() : null; tipMid = tips.size === 2 ? mid() : null; };
  // v1.34: after a two-finger slide or pinch, the finger left on the glass does nothing until all are lifted (BEFORE v1.34 it turned the view
  // as the fingers came off one by one, the other half of "changes on its own").
  let twoDone = false;
  renderer.domElement.addEventListener('pointerdown', () => { if (tips.size >= 2) twoDone = true; });
  ['pointerup', 'pointercancel'].forEach(n => renderer.domElement.parentNode.addEventListener(n, () => {
    if (tips.size <= 1) twoDone = false;                       // the last finger is lifting
    controls.enableRotate = !twoDone;
  }, true));
  renderer.domElement.addEventListener('pointerup', tipUp);
  renderer.domElement.addEventListener('pointercancel', tipUp);

  // v1.38: "Stand here": the camera on a photo's spot at eye height, as the photographer stood. A drag turns the head (the picture follows
  // the finger, as in Street View), a pinch or the wheel zooms the lens (1x to 8x); the orbit controls are off meanwhile. Back puts the
  // camera where it was. WHY: Bart, 2026-12-21, of photo 33: from above "i'm still not getting that impression" of how steep it is.
  // The facing comes from the photo's saved view (edit mode, Save view; the sheet's "Photo views" tab); without one, along the trail.
  let stood = null, look = { yaw: 0, pitch: 0 };          // stood: the view to go back to; yaw from north toward east, pitch up, radians
  const EYE = 0.02;                                       // 20 m: above the trail line (drawn 15 m up) and the 21 m grid's bumps
  const aim = () => {
    const c = Math.cos(look.pitch);
    camera.lookAt(camera.position.x + Math.sin(look.yaw) * c, camera.position.y + Math.sin(look.pitch), camera.position.z - Math.cos(look.yaw) * c);
    dirty = true;
  };
  const standLens = z => { camera.zoom = Math.max(1, Math.min(8, z)); camera.updateProjectionMatrix(); fitFlags(); dirty = true; };
  const standAt = photo => {
    if (flying) fly(false);
    if (!stood) stood = { pos: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom };
    controls.enabled = false;
    const spot = photo.camp ? route.camps[photo.camp - 1] : photo.at, v = photo.view;
    camera.position.copy(at(spot, EYE)); camera.near = 0.002;
    if (v) look = { yaw: v.heading * Math.PI / 180, pitch: v.pitch * Math.PI / 180 };
    else {                                                // along the trail, level
      const s = stops.find(q => q.photo === photo), i = s ? s.i : near(path, km(spot), 0), a = path[i], b = path[Math.min(L - 1, i + 8)];
      look = { yaw: Math.atan2(b[0] - a[0], -(b[1] - a[1])), pitch: 0 };
    }
    standLens(v && v.zoom || 1); aim(); tell();
  };
  const standBack = back => {                             // back: to the view before; else the orbit view carries on from here
    if (!stood) return;
    camera.near = 0.02;
    if (back) { camera.position.copy(stood.pos); controls.target.copy(stood.target); camera.zoom = stood.zoom; }
    else { const d = new THREE.Vector3(); camera.getWorldDirection(d); d.y = 0; d.setLength(1); controls.target.copy(camera.position).add(d); controls.target.y = ground(controls.target.x, controls.target.z); }
    camera.updateProjectionMatrix(); fitFlags();
    stood = null; controls.enabled = !flying; controls.rotateSpeed = controls.panSpeed = 1 / camera.zoom; controls.update(); dirty = true; tell();
  };
  const eyes = new Map();
  let eyeGap = null;
  const eyeSpread = () => { const [a, b] = [...eyes.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!stood) return;
    eyes.set(e.pointerId, [e.clientX, e.clientY]);
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* keeps working without */ }
    eyeGap = eyes.size === 2 ? eyeSpread() : null;
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!stood || !eyes.has(e.pointerId)) return;
    const was = eyes.get(e.pointerId); eyes.set(e.pointerId, [e.clientX, e.clientY]);
    if (eyes.size === 2) { const d = eyeSpread(); if (eyeGap && d > 10) standLens(camera.zoom * d / eyeGap); eyeGap = d; return; }
    if (eyes.size > 2) return;
    const k = camera.fov * Math.PI / 180 / hgt / camera.zoom;      // a finger moves the picture as far as itself
    look.yaw -= (e.clientX - was[0]) * k; look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch + (e.clientY - was[1]) * k)); aim();
  });
  ['pointerup', 'pointercancel'].forEach(n => renderer.domElement.addEventListener(n, e => { eyes.delete(e.pointerId); eyeGap = eyes.size === 2 ? eyeSpread() : null; }));
  renderer.domElement.addEventListener('wheel', e => {
    if (!stood) return;
    e.preventDefault(); standLens(camera.zoom * Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.002));
  }, { passive: false });

  let running = false, dirty = true, w = 0, hgt = 0, first = true;
  // signs, flags and the dot keep their size on screen; v1.30: also at any lens zoom (BEFORE: they grew with it)
  const fitFlags = () => {
    if (!hgt) return;
    const unit = 2 * Math.tan(camera.fov * Math.PI / 360) / hgt / camera.zoom;
    flags.forEach(([sp, a, b]) => sp.scale.set(a * unit, b * unit, 1));
  };
  const size = () => {
    w = stage.clientWidth; hgt = stage.clientHeight;
    if (!w || !hgt) return;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt; camera.updateProjectionMatrix();
    red.resolution.set(w, hgt);
    fitFlags();
    // v1.35: from the north-east, the car nearest and the glacier at the far end, as Bart had turned it (read from his view, 2026-12-21:
    // "this should be the starting orientation for 3D"). BEFORE: from the south-west over the glacier, camera (-0.42, 0.62, 0.66) x d
    // around (0, 1.4, 1). Further back on a narrow screen, as before.
    if (first) {
      first = false;
      const d = 45 * Math.max(1, 1.15 / camera.aspect);
      controls.target.set(-1.5, 1.4, 3.9);
      camera.position.set(-1.5 + 0.511 * d, 1.4 + 0.583 * d, 3.9 - 0.632 * d); controls.update();
    }
    renderer.render(scene, camera);      // at once: resizing clears the picture
  };
  controls.addEventListener('change', () => { dirty = true; });
  // v1.15: during the flight the orbit controls are off, so a drag up/down tilts the chase camera (up = toward the mountains, like
  // dragging up in the free view) and the wheel moves it nearer or further back. BEFORE: drags and the wheel did nothing while flying.
  // v1.24: a two-finger pinch moves it nearer or further back too. WHY: the − and + buttons left (Bart, 2026-12-20), and on a phone they were the only way.
  let dragY = null, pinch = null;
  const fingers = new Map(), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!flying) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* keeps working without */ }
    if (fingers.size === 2) { dragY = null; pinch = spread(); } else if (fingers.size === 1) dragY = e.clientY;
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!flying || !fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && fingers.size === 2) { const d = spread(); if (d > 10) { lens(d / pinch); pinch = d; } return; }
    if (dragY === null) return;
    lift = Math.max(-0.35, Math.min(0.8, lift + (dragY - e.clientY) * 0.004)); dragY = e.clientY;
  });
  const lift_off = e => { fingers.delete(e.pointerId); dragY = null; if (fingers.size < 2) pinch = null; };
  renderer.domElement.addEventListener('pointerup', lift_off);
  renderer.domElement.addEventListener('pointercancel', lift_off);
  renderer.domElement.addEventListener('wheel', e => {
    if (!flying) return;
    e.preventDefault(); lens(Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.002));
  }, { passive: false });
  // v1.26: while flying, a pinch or the wheel zooms like a lens (camera.zoom, 1 to 4x out to 0.5x), so the view angle stays.
  // BEFORE (v1.15, v1.24): they moved the camera nearer or further behind the dot (back). WHY: Bart, 2026-12-20, on his phone: "pinch out seems
  // to be tilt not zoom out": the camera's height follows the ridges, not the distance, so moving back mostly lowered the angle.
  const lens = f => { camera.zoom = Math.max(0.5, Math.min(4, camera.zoom * f)); camera.updateProjectionMatrix(); fitFlags(); dirty = true; };
  const unzoom = () => {     // when the flight stops: the same framing with a normal lens, so dragging and pinching work as usual
    // v1.30: only a wide lens (below 1x) is turned into stepping back; a magnified one stays, as the free view now zooms the same way
    if (camera.zoom >= 1) { controls.rotateSpeed = controls.panSpeed = 1 / camera.zoom; return; }
    const d = camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(d.divideScalar(camera.zoom));
    camera.zoom = 1; camera.updateProjectionMatrix(); fitFlags(); controls.rotateSpeed = controls.panSpeed = 1; controls.update(); dirty = true;
  };
  let placed = false;
  function fly(on) {
    if (on && stood) standBack(false);      // v1.38
    if (on && t >= L - 1.02) t = 0;
    const jump = on && (!dot.visible || t === 0 || placed);        // placed (v1.34): the dot was moved without the camera
    placed = false;
    if (!on) { hold = 0; campNow = 0; }
    if (!on) unzoom();
    else { camera.zoom = 1; camera.updateProjectionMatrix(); fitFlags(); controls.rotateSpeed = controls.panSpeed = 1; }   // v1.30: each flight starts at 1x
    flying = on; controls.enabled = !on; then = performance.now();
    if (on) { dot.visible = true; chase(0, jump); } else tell();
    dirty = true;
  }
  const frame = () => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (flying) {
      names.forEach(sp => { sp.visible = true; });
      showPins(true);
      const now = performance.now(), dt = Math.min(0.1, (now - then) / 1000); then = now;
      if (hold > 0) { hold -= dt; if (hold <= 0) campNow = 0; }
      else {
        const was = t;
        t = Math.min(L - 1.01, t + dt * speed * 0.6 / STEP);    // 1x = 0.6 km a second, about 3 minutes in all
        // BEFORE v1.11: three seconds at every camp only. WHY: Bart, 2026-12-20: pauses as an option, at photos too, default 3 s, settable.
        // NOW: pauseSec (0 = none) at every camp and photo, then on by itself.
        const first = pauseSec > 0 && stops.find(s => s.i > was && s.i <= t);
        if (first) { t = first.i; hold = pauseSec; campNow = first.camp || 0; }
        stops.forEach(s => { if (s.i > was && s.i <= t) passed(s.photo, s.camp || 0); });
      }
      if (t >= L - 1.02) fly(false);
      chase(dt, false);
      dirty = false; renderer.render(scene, camera);
      return;
    }
    if (stood) {                                         // v1.38: standing: no orbit controls, names and flags all shown
      if (dirty) { names.forEach(sp => { sp.visible = true; }); showPins(true); dirty = false; renderer.render(scene, camera); }
      return;
    }
    controls.target.x = Math.max(-EX / 2, Math.min(EX / 2, controls.target.x));      // v1.35: the border too (was WX, WZ)
    controls.target.z = Math.max(-EZ / 2, Math.min(EZ / 2, controls.target.z));
    controls.update();
    const u = camera.position.x / WX + 0.5, v = camera.position.z / WZ + 0.5;   // never fly into a mountain
    if (Math.abs(camera.position.x) < EX / 2 && Math.abs(camera.position.z) < EZ / 2) { const low = heightAt(u, v) + 0.03; if (camera.position.y < low) { camera.position.y = low; dirty = true; } }
    const roomy = w > 700 || camera.position.distanceTo(controls.target) < 28;       // on phones, names only from closer by
    names.forEach(sp => { sp.visible = roomy; });
    if (dirty) showPins(roomy);
    if (dirty) { dirty = false; renderer.render(scene, camera); }
  };
  new ResizeObserver(() => { if (running) size(); }).observe(stage);      // also when the caption changes height
  return {
    resume() { size(); if (!running) { running = true; frame(); } },
    pause() { if (flying) fly(false); running = false; },
    edge: EDGE,
    setExaggeration(k) {      // v1.37
      if (k === ex) return;
      const was = ex; ex = k; world.scale.y = k;
      restand(); setPins(); drawTrail(); fitFlags();
      if (dot.visible) dot.position.y = ground(dot.position.x, dot.position.z) + 0.02;
      if (stood) { camera.position.y = ground(camera.position.x, camera.position.z) + EYE; stood.pos.y *= k / was; stood.target.y *= k / was; aim(); }      // v1.38
      else { controls.target.y *= k / was; camera.position.y *= k / was; controls.update(); }
      dirty = true;
    },
    setBorder(canvas) {      // v1.35: the border's satellite picture (a canvas of EDGE from site.js)
      if (ringTex) { ringTex.dispose(); ringTex = null; }
      if (canvas) ringTex = Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: tex.anisotropy });
      ringMat.map = ringTex; ringMat.vertexColors = !ringTex; ringMat.needsUpdate = true; dirty = true;
    },
    setMap(canvas) {   // a canvas: satellite on the terrain; null: back to the topo map
      if (canvas && satTex && satTex.image !== canvas) { satTex.dispose(); satTex = null; }   // v1.21: another year
      if (canvas && !satTex) satTex = Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: tex.anisotropy });
      landMat.map = canvas ? satTex : tex; landMat.needsUpdate = true; dirty = true;
    },
    toeFrame: { u0: TOE.I / (N - 1), u1: (TOE.I + TOE.NX) / (N - 1), v0: TOE.J / (M - 1), v1: (TOE.J + TOE.NY) / (M - 1) },
    // The fine toe on or off. picture: a promise of a sharper satellite canvas of toeFrame; until it comes the toe wears the big picture.
    async setToe(on, picture) {
      toeWanted = on;
      if (!on) { showToe(false); return; }
      if (!toeH) {
        const r = await fetch('img/terrain/toe.bin'); if (!r.ok) throw new Error(r.status);
        const b = new Uint16Array(await r.arrayBuffer());
        if (!toeH) { toeH = b; makeToe(); }
      }
      if (toeWanted) showToe(true);
      const c = await picture;
      if (c && !toeTex) {
        toeTex = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: tex.anisotropy });
        const f = this.toeFrame; toeTex.repeat.set(1 / (f.u1 - f.u0), 1 / (f.v1 - f.v0)); toeTex.offset.set(-f.u0 / (f.u1 - f.u0), -(1 - f.v1) / (f.v1 - f.v0));
      }
      if (toeWanted) showToe(true);
    },
    profile, total, nights: nights.map(n => n / (L - 1)),
    get stops() { return stops.filter(s => s.photo).map(s => s.i / (L - 1)); },
    // Edit mode (?edit): the trail point under a point on the screen, as map pixels and day; where the trail passes twice, the one nearest the dot.
    // v1.34: a tap counts only within 16 px of the red line as drawn on screen, at any zoom. BEFORE: within 150 m of the trail on the ground,
    // which zoomed in on a phone was a big part of the screen. WHY: Bart, 2026-12-20: the view "completely changes" to behind the dot.
    trailAt(x, y) {
      const v = new THREE.Vector3(), near = [];
      let best = 16;
      path.forEach((p, i) => {
        v.set(p[0], ground(p[0], p[1]) + 0.02, p[1]).project(camera);
        if (v.z > 1) return;                                            // behind the camera
        const d = Math.hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * hgt - y);
        if (d <= 16) near.push([i, d]);
        best = Math.min(best, d);
      });
      if (!near.length) return null;                                    // not on the line
      let pick = -1;                                                    // where the trail crosses itself: the part nearest the dot
      near.forEach(([i, d]) => { if (d <= best + 4 && (pick < 0 || Math.abs(i - t) < Math.abs(pick - t))) pick = i; });
      return { at: toMap(path[pick]), day: nights.filter(n => n < pick).length + 1, km: pick * STEP };
    },
    refresh() { setPins(); size(); dirty = true; },
    goTo(photo) { const s = stops.find(q => q.photo === photo); if (flying) fly(false); standBack(false); t = Math.min(L - 1.01, s.i); dot.visible = true; chase(0, true); return s.i * STEP; },
    onFlight(f, p) { listener = f; passed = p; tell(); },
    // the photo flag or camp sign under a point on the screen
    hit(x, y) {
      let best = null, dist = Infinity;
      const seen = sp => {
        for (let k = 1; k < 30; k++) { v.lerpVectors(camera.position, sp.position, k / 30); if (v.y < ground(v.x, v.z)) return false; }
        return true;
      }, v = new THREE.Vector3();
      flags.forEach(([sp, a, b]) => {
        if (!sp.visible || !sp.userData.photo) return;
        v.copy(sp.position).project(camera);
        if (v.z > 1) return;
        const px = (v.x + 1) / 2 * w + (0.5 - sp.center.x) * a, py = (1 - v.y) / 2 * hgt, d = camera.position.distanceTo(sp.position);
        if (Math.abs(x - px) < a / 2 + 4 && y < py + 6 && y > py - b - 4 && d < dist && seen(sp)) { best = sp.userData.photo; dist = d; }
      });
      return best;
    },
    toggle() { fly(!flying); },
    standAt,                                              // v1.38
    standBack() { standBack(true); },
    get standing() { return !!stood; },
    standView() { return { heading: Math.round(((look.yaw * 180 / Math.PI) % 360 + 360) % 360 * 10) / 10, pitch: Math.round(look.pitch * 1800 / Math.PI) / 10, zoom: Math.round(camera.zoom * 100) / 100 }; },
    faster(k) { speed = Math.min(8, Math.max(0.25, speed * k)); tell(); },
    setPause(sec) { pauseSec = sec; if (!sec) { hold = 0; campNow = 0; } },
    // v1.34: keep = only the dot moves, the view stays (a tap on the trail when not flying); "Fly the trail" then starts there with the camera
    // behind it. BEFORE: the camera always jumped behind the dot. WHY: Bart, 2026-12-20, "1 and 2". The elevation profile still jumps the camera.
    seek(f, keep) { t = Math.max(0, Math.min(1, f)) * (L - 1.01); hold = 0; campNow = 0; dot.visible = true;
      if (keep && !flying) { const p = pick(path, t); dot.position.set(p[0], ground(p[0], p[1]) + 0.02, p[1]); placed = true; dirty = true; tell(); }
      else { standBack(false); chase(0, true); }
      const s = stops.filter(q => q.photo && q.i <= t + 2 && q.i > t - 12).pop();       // a photo from the last 600 m
      passed(s ? s.photo : null, s && s.camp || 0, true);
    },
    zoom(f) {
      // BEFORE v1.15: nothing while flying. WHY: Bart, 2026-12-20: "the +/- buttons are inactive while flying". NOW: nearer/further behind the dot.
      if (flying) { lens(1 / f); return; }
      const d = camera.position.clone().sub(controls.target), l = Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * f));
      camera.position.copy(controls.target).add(d.setLength(l)); dirty = true;
    }
  };
}
