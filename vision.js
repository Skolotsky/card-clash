// Finds a card in a photo, straightens it and looks up its fingerprint. Everything stays on the phone.
import * as ort from './lib/ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('./lib/', import.meta.url).href;
ort.env.wasm.numThreads = 1;

const F = 256, RW = 160, RH = 224, OW = 480, OH = 672;
let finder, reader, cutter, prints, count, stencils = null;

export async function load(onProgress = () => {}) {
  const files = ['data/finder.onnx', 'data/reader.onnx', 'data/prints.bin', 'data/cards.json', 'data/cutter.onnx', 'data/stencils.bin'];
  let done = 0;
  const bufs = await Promise.all(files.map(async f => {
    const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) { if (/cutter|stencils/.test(f)) return new ArrayBuffer(0); throw new Error(f + ' ' + r.status); }
    const b = await r.arrayBuffer(); onProgress(++done / (files.length + 1)); return b;
  }));
  const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  finder = await ort.InferenceSession.create(new Uint8Array(bufs[0]), opt);
  reader = await ort.InferenceSession.create(new Uint8Array(bufs[1]), opt);
  cutter = await ort.InferenceSession.create(new Uint8Array(bufs[4]), opt).catch(() => null);
  prints = new Int8Array(bufs[2]); count = prints.length / 128; onProgress(1);
  if (bufs[5].byteLength > count * 2) { const n = new Uint16Array(bufs[5], 0, count), at = new Uint32Array(count + 1); for (let i = 0; i < count; i++) at[i + 1] = at[i] + n[i]; stencils = { at, xy: new Uint8Array(bufs[5], count * 2) }; }
  return JSON.parse(new TextDecoder().decode(bufs[3]));
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx2d = c => { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return x; };

export async function open(file, max = 2000) {
  let im;
  try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { im = new Image(); im.src = URL.createObjectURL(file); await im.decode(); }
  const k = Math.min(1, max / Math.max(im.width, im.height)), c = canvas(Math.round(im.width * k), Math.round(im.height * k));
  ctx2d(c).drawImage(im, 0, 0, c.width, c.height); return c;
}

/** shrink in halves so small text and foil do not turn into noise */
function shrink(src, sx, sy, s, size) {
  let c = canvas(size * 2 ** Math.max(0, Math.floor(Math.log2(s / size))), 0); c.height = c.width;
  if (c.width > 2048) { c.width = c.height = 2048; }
  let x = ctx2d(c); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.width);
  const k = c.width / s; x.setTransform(k, 0, 0, k, -sx * k, -sy * k); x.drawImage(src, 0, 0);
  while (c.width > size) { const h = canvas(c.width / 2, c.width / 2); ctx2d(h).drawImage(c, 0, 0, h.width, h.width); c = h; }
  return c;
}

function tensor(list, w, h) {
  const n = w * h, d = new Float32Array(list.length * 3 * n);
  list.forEach((c, b) => { const p = ctx2d(c).getImageData(0, 0, w, h).data; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[(b * 3 + k) * n + i] = p[i * 4 + k] / 255; });
  return new ort.Tensor('float32', d, [list.length, 3, h, w]);
}

async function corners(src, sx, sy, s) {
  const r = await finder.run({ x: tensor([shrink(src, sx, sy, s, F)], F, F) }), q = r.q.data;
  return { sure: 1 / (1 + Math.exp(-r.p.data[0])), q: [0, 1, 2, 3].map(i => [sx + q[i * 2] * s, sy + q[i * 2 + 1] * s]) };
}

function homography(q) { // unit square -> quad
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}

function straighten(src, q, W = OW, H = OH) {
  const [a, b, c, d, e, f, g, h] = homography(q), sw = src.width, sh = src.height, S = ctx2d(src).getImageData(0, 0, sw, sh).data;
  const out = canvas(W, H), x = ctx2d(out), I = x.createImageData(W, H), D = I.data;
  for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
    const u = (i + .5) / W, v = (j + .5) / H, w = g * u + h * v + 1;
    const px = Math.min(sw - 1.001, Math.max(0, (a * u + b * v + c) / w - .5)), py = Math.min(sh - 1.001, Math.max(0, (d * u + e * v + f) / w - .5));
    const ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy, p = (iy * sw + ix) * 4, r = p + sw * 4;
    for (let k = 0; k < 3; k++) D[o + k] = (S[p + k] * (1 - fx) + S[p + 4 + k] * fx) * (1 - fy) + (S[r + k] * (1 - fx) + S[r + 4 + k] * fx) * fy;
    D[o + 3] = 255;
  }
  x.putImageData(I, 0, 0); return out;
}

/** evens out dim or yellowish room light so the card looks bright on screen */
function brighten(c) {
  const x = ctx2d(c), I = x.getImageData(0, 0, c.width, c.height), D = I.data, lo = [], hi = [];
  for (let k = 0; k < 3; k++) { const h = new Uint32Array(256); let n = 0; for (let p = k; p < D.length; p += 28) { h[D[p]]++; n++; } let s = 0, a = 0; while ((s += h[a]) < n * .01) a++; s = 0; let b = 255; while ((s += h[b]) < n * .015) b--; lo[k] = Math.min(a, 90) * .85; hi[k] = 255 - (255 - Math.max(b, 110)) * .85; }
  const top = (hi[0] + hi[1] + hi[2]) / 3; for (let k = 0; k < 3; k++) { const H = top * .45 + hi[k] * .55, L = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) L[v] = 255 * Math.pow(Math.max(0, Math.min(1, (v - lo[k]) / (H - lo[k]))), .92); for (let p = k; p < D.length; p += 4) D[p] = L[D[p]]; }
  for (let p = 0; p < D.length; p += 4) { const g = D[p] * .3 + D[p + 1] * .59 + D[p + 2] * .11; for (let k = 0; k < 3; k++) D[p + k] = g + (D[p + k] - g) * 1.18; }
  x.putImageData(I, 0, 0); return c;
}

function turned(c) { const o = canvas(c.width, c.height), x = ctx2d(o); x.translate(c.width, c.height); x.rotate(Math.PI); x.drawImage(c, 0, 0); return o; }
function small(c) { const m = canvas(OW / 2, OH / 2); ctx2d(m).drawImage(c, 0, 0, m.width, m.height); const s = canvas(RW, RH); ctx2d(s).drawImage(m, 0, 0, RW, RH); return s; }

function nearest(e, n) {
  const s = new Float32Array(count);
  for (let i = 0, p = 0; i < count; i++) { let d = 0; for (let k = 0; k < 128; k++) d += prints[p++] * e[k]; s[i] = d / 127; }
  return Array.from(s.keys()).sort((a, b) => s[b] - s[a]).slice(0, n).map(i => ({ i, score: s[i] }));
}

/** a quick look at a square camera picture: is there a card, how tall is it (0..1), does it stick out */
export async function locate(src) {
  const s = src.width, r = await corners(src, 0, 0, s), X = r.q.map(p => p[0] / s), Y = r.q.map(p => p[1] / s), y0 = Math.min(...Y), y1 = Math.max(...Y);
  return { sure: r.sure, size: y1 - y0, out: y0 < .02 || y1 > .98 || Math.min(...X) < .02 || Math.max(...X) > .98 };
}

/** photo canvas -> { found, picture, matches:[{i,score}] } */
export async function recognise(src, once = false) {
  const s = Math.max(src.width, src.height), full = [(src.width - s) / 2, (src.height - s) / 2, s];
  let best = null; const tried = [];
  const attempt = async (sx, sy, sz) => {
    let r = await corners(src, sx, sy, sz);
    for (let k = 0; k < 2; k++) { // look again, closer
      const X = r.q.map(p => p[0]), Y = r.q.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
      const z = Math.max(x1 - x0, y1 - y0) * 1.25; if (z < 40) break;
      const sure = r.sure; r = await corners(src, (x0 + x1 - z) / 2, (y0 + y1 - z) / 2, z); r.sure = Math.max(sure, r.sure);
    }
    const pic = straighten(src, r.q), t = await reader.run({ x: tensor([small(pic), small(turned(pic))], RW, RH) });
    const a = nearest(t.e.data.subarray(0, 128), 24), b = nearest(t.e.data.subarray(128, 256), 24), flip = b[0].score > a[0].score, m = flip ? b : a;
    const res = { sure: r.sure, quad: flip ? [2, 3, 0, 1].map(k => r.q[k]) : r.q, src, picture: flip ? turned(pic) : pic, matches: m, score: r.sure < .5 ? 0 : m[0].score }; tried.push(res); // no card there: even a bare table resembles some card a little
    if (!best || res.score > best.score) best = res;
  };
  await attempt(...full);
  if (!once && best.score < .6) { // small or off-centre card: search closer in
    const m = Math.min(src.width, src.height); await attempt((src.width - m) / 2, (src.height - m) / 2, m);
    if (best.score < .6) await attempt((src.width - m * .6) / 2, (src.height - m * .6) / 2, m * .6);
  }
  brighten(best.picture); return best;
}

/** the prepared outline of a known card as a list of [x, y], 0..1 across the card */
function stencil(i) {
  if (!stencils || !(i >= 0) || stencils.at[i + 1] - stencils.at[i] < 3) return null;
  const o = []; for (let k = stencils.at[i]; k < stencils.at[i + 1]; k++) o.push([stencils.xy[k * 2] / 255, stencils.xy[k * 2 + 1] / 255]); return o;
}
function trace(c, pts, dx = 0, dy = 0) { const x = ctx2d(c); x.beginPath(); const P = pts.map(([u, v]) => [u * c.width + dx, v * c.height + dy]), n = P.length, mid = k => [(P[k % n][0] + P[(k + 1) % n][0]) / 2, (P[k % n][1] + P[(k + 1) % n][1]) / 2]; x.moveTo(...mid(0)); for (let k = 1; k <= n; k++) x.quadraticCurveTo(...P[k % n], ...mid(k)); x.closePath(); x.fillStyle = '#fff'; x.fill(); }

/** The straightened corners can be a little off, so the prepared outline is slid to where the net sees the creature. */
function settle(pts, v, w, h) {
  const c = canvas(w, h); trace(c, pts); const A = ctx2d(c).getImageData(0, 0, w, h).data, on = []; for (let p = 0; p < w * h; p++) if (A[p * 4 + 3] > 127) on.push(p);
  let seen = 0; for (let p = 0; p < v.length; p++) if (v[p] > 0) seen++;
  let best = { iou: -1, dx: 0, dy: 0 };
  for (let dy = -6; dy <= 6; dy++) for (let dx = -5; dx <= 5; dx++) { let n = 0; for (const p of on) { const x = p % w + dx, y = (p / w | 0) + dy; if (x >= 0 && x < w && y >= 0 && y < h && v[y * w + x] > 0) n++; } const iou = n / Math.max(1, on.length + seen - n) - .002 * Math.hypot(dx, dy); if (iou > best.iou) best = { iou, dx: dx / w, dy: dy / h }; }
  return best.iou > .45 ? best : { iou: best.iou, dx: 0, dy: 0 };
}

/** mask from the net alone, for cards without a prepared outline; null when not convincing */
function guess(v, w, h) {
  const id = new Int32Array(w * h), sizes = [0]; let clear = 0, on = 0;
  const near = p => { const x = p % w; return [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w].filter(q => q >= 0 && q < v.length); };
  for (let s = 0; s < v.length; s++) { if (v[s] > 0) { on++; if (v[s] > 1.5) clear++; } if (v[s] <= 0 || id[s]) continue; // connected pieces
    const n = sizes.length, stack = [s]; let c = 0; id[s] = n; while (stack.length) { const p = stack.pop(); c++; for (const q of near(p)) if (v[q] > 0 && !id[q]) { id[q] = n; stack.push(q); } } sizes.push(c); }
  const main = Math.max(...sizes); if (main < w * h * .035 || on > w * h * .72 || clear < on * .6) return null;
  const keep = new Uint8Array(w * h), outer = new Uint8Array(w * h), edge = []; for (let p = 0; p < v.length; p++) keep[p] = id[p] && sizes[id[p]] > main * .15 ? 1 : 0;
  for (let p = 0; p < v.length; p++) if (!keep[p] && (p < w || p >= w * (h - 1) || p % w === 0 || p % w === w - 1)) { outer[p] = 1; edge.push(p); } // background is what can be reached from the border; the rest are holes
  while (edge.length) for (const q of near(edge.pop())) if (!keep[q] && !outer[q]) { outer[q] = 1; edge.push(q); }
  const m = canvas(w, h), mx = ctx2d(m), I = mx.createImageData(w, h);
  for (let p = 0; p < v.length; p++) { const inside = !outer[p]; if (!inside && !near(p).some(q => keep[q])) continue; I.data[p * 4 + 3] = keep[p] ? 255 / (1 + Math.exp(-v[p] * 2)) : inside ? 255 : 255 / (1 + Math.exp(-Math.min(0, v[p]) * 2)); }
  mx.putImageData(I, 0, 0); return m;
}

/** Cuts the creature out of the child's own photo as a sticker with a white edge. `known`: card number, when we are sure which card it is. */
export async function cutout(r, known = -1) {
  if (!cutter) return null;
  const pic = r.picture, W = 224, H = 320, w = 112, h = 160, half = canvas(W, H); ctx2d(half).drawImage(pic, 0, 0, W, H);
  const v = (await cutter.run({ x: tensor([half], W, H) })).m.data, line = stencil(known);
  const side = Math.hypot(r.quad[1][0] - r.quad[0][0], r.quad[1][1] - r.quad[0][1]), big = side > OW * 1.1 ? brighten(straighten(r.src, r.quad, 840, 1176)) : pic, m = canvas(big.width, big.height);
  const s = line && settle(line, v, w, h), g = !line || s.iou < .3 ? guess(v, w, h) : null; // the photo clearly disagrees with the outline: trust the photo
  if (line && !g) trace(m, line, s.dx * m.width, s.dy * m.height);
  else { if (!g) return null; ctx2d(m).drawImage(g, 0, 0, m.width, m.height); }
  const A = ctx2d(m).getImageData(0, 0, m.width, m.height).data; let x0 = m.width, x1 = 0, y0 = m.height, y1 = 0;
  for (let y = 0, p = 3; y < m.height; y++) for (let x = 0; x < m.width; x++, p += 4) if (A[p] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return null;
  const E = Math.round(m.width / 53), cut = canvas(x1 - x0 + 1 + E * 2, y1 - y0 + 1 + E * 2), c = ctx2d(cut);
  c.drawImage(m, E - x0, E - y0); c.globalCompositeOperation = 'source-in'; c.drawImage(big, E - x0, E - y0);
  const white = canvas(cut.width, cut.height), wx = ctx2d(white); wx.drawImage(cut, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.fillStyle = '#fff'; wx.fillRect(0, 0, cut.width, cut.height);
  const out = canvas(cut.width, cut.height), o = ctx2d(out); for (let a = 0; a < 24; a++) o.drawImage(white, Math.cos(a * Math.PI / 12) * (E - 2), Math.sin(a * Math.PI / 12) * (E - 2)); o.drawImage(cut, 0, 0);
  return { src: out.toDataURL('image/webp', .92), ratio: out.width / out.height, way: line && !g ? 'outline' : 'net' };
}
