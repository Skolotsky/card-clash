// Energy colours, small emblems, particle attacks and synthesised sounds. All original, no assets.
export const LOOK = [ // same order as TYPES
  ['#cfc8b8', '#171a26', 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z'],
  ['#3f9a4d', '#ffffff', 'M20 3C9 3 4 8 4 14c0 2 .6 3.700 1.500 5L15 9 7.500 20.500C15 22 21 16 20 3z'],
  ['#e0502b', '#ffffff', 'M13 2c1 4 6 6 6 12a7 7 0 0 1-14 0c0-3 2-4.500 2.500-7 1.500 1 2 2 2.500 3.500C12 8 13 5 13 2z'],
  ['#2b7fd0', '#ffffff', 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z'],
  ['#f4c322', '#171a26', 'M14 2L5 13h6l-2 9 10-12h-6z'],
  ['#8b49b5', '#ffffff', 'M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z'],
  ['#b0592a', '#ffffff', 'M6 8h3V5h3v3h3V6h3v9c0 4-3 6-6 6s-6-2-6-6z'],
  ['#2f3a4f', '#ffffff', 'M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z'],
  ['#7f909d', '#171a26', 'M12 2l9 5v10l-9 5-9-5V7zm0 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  ['#db6a9f', '#171a26', 'M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 8-10 13z'],
  ['#a58a22', '#171a26', 'M3 4l9 4 9-4-3 9-6 8-6-8zM12 11l-3 2 3 4 3-4z'],
];
export const pip = t => `<i class="pip" style="--c:${LOOK[t][0]};--t:${LOOK[t][1]}"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${LOOK[t][2]}"/></svg></i>`;

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHADES = [['#fff', '#e8e0cc', '#b9b09b'], ['#7fd069', '#3f9a4d', '#c9ee8a'], ['#ffd23c', '#ff8a1f', '#e0502b'], ['#bfe6ff', '#4aa5ee', '#fff'], ['#fff6b0', '#ffd23c', '#fff'],
  ['#e3a6ff', '#a45bd6', '#ff7ae0'], ['#d9a066', '#8a4a22', '#f3d9b0'], ['#11141f', '#4b3a77', '#2f3a4f'], ['#f2f6f8', '#a9b8c2', '#6b7c88'], ['#ffd3e8', '#ff8cc3', '#fff'], ['#ffe27a', '#c9a227', '#7ad0c2']];
let cv, g, parts = [], raf = 0, last = 0;

export function attach(canvas) { cv = canvas; g = cv.getContext('2d'); }
function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } g.setTransform(d, 0, 0, d, 0, 0); }
function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
export function clear() { parts = []; }

function step(now) {
  const dt = Math.min(.04, (now - last) / 1000); last = now; size(); g.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => (p.age += dt) < p.life);
  for (const p of parts) {
    if (p.age < 0) continue;
    const k = p.age / p.life; p.vy += (p.grav || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += (p.spin || 0) * dt;
    g.save(); g.globalAlpha = Math.min(1, (1 - k) * 2.2); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = g.strokeStyle = p.c; draw(p, k); g.restore();
  }
  if (parts.length) raf = requestAnimationFrame(step); else { raf = 0; g.clearRect(0, 0, cv.width, cv.height); }
}
function draw(p, k) {
  const s = p.s;
  if (p.kind === 'icon') { g.scale(s / 24, s / 24); g.translate(-12, -12); g.fill(p.path, 'evenodd'); }
  else if (p.kind === 'ring') { g.lineWidth = s * .16 * (1 - k); g.beginPath(); g.arc(0, 0, s * (.2 + k), 0, 7); g.stroke(); }
  else if (p.kind === 'shard') { g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s * .22); g.lineTo(s, 0); g.lineTo(0, s * .22); g.fill(); }
  else if (p.kind === 'bolt') { g.lineJoin = 'round'; for (const [w, c] of [[s, '#171a26'], [s * .62, '#ffd23c'], [s * .24, '#fff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } }
  else if (p.kind === 'burst') { g.beginPath(); const R = s * (.5 + .7 * k); for (let i = 0; i < 20; i++) { const r = i % 2 ? R : R * .5; g.lineTo(Math.cos(i * .314) * r, Math.sin(i * .314) * r); } g.fill(); }
  else { g.beginPath(); g.arc(0, 0, s * (1 - k * .6), 0, 7); g.fill(); }
}
const R = (a, b) => a + Math.random() * (b - a), pickOf = l => l[Math.random() * l.length | 0];

/** an attack of energy type t flies from a to b; resolves when it lands */
export function shoot(t, a, b, power = 1) {
  const T = .42, n = Math.round((calm ? 10 : 46) * (.6 + power * .7)), dx = b.x - a.x, dy = b.y - a.y, path = new Path2D(LOOK[t][2]);
  if (t === 4) for (let k = 0; k < 3; k++) {
    const pts = [[0, 0]]; for (let i = 1; i < 9; i++) pts.push([dx * i / 9 + R(-30, 30), dy * i / 9 + R(-30, 30)]); pts.push([dx, dy]);
    parts.push({ kind: 'bolt', x: a.x, y: a.y, vx: 0, vy: 0, a: 0, s: 9 + 6 * power, pts, age: -.2 - k * .1, life: .26 });
  }
  else for (let i = 0; i < n; i++) {
    const w = t === 6 || t === 8 ? 12 : 34, life = R(T * .9, T * 1.25), icon = i % 5 === 0;
    parts.push({ kind: icon ? 'icon' : t === 5 ? 'ring' : t === 8 || t === 0 ? 'shard' : 'dot', path, x: a.x + R(-w, w), y: a.y + R(-w, w), vx: (dx + R(-w, w)) / T, vy: (dy + R(-w, w)) / T,
      a: t === 8 || t === 0 ? Math.atan2(dy, dx) : R(0, 6), spin: icon ? R(-9, 9) : 0, s: (icon ? R(34, 58) : R(9, 21)) * (.7 + power * .6), c: pickOf(SHADES[t]), age: -R(0, .3), life });
  }
  run(); return new Promise(r => setTimeout(r, 560));
}
export function impact(t, b, power = 1) {
  const path = new Path2D(LOOK[t][2]);
  parts.push({ kind: 'burst', x: b.x, y: b.y, vx: 0, vy: 0, a: R(0, 1), spin: 1, s: 110 + 100 * power, c: '#fff', age: 0, life: .26 }, { kind: 'ring', x: b.x, y: b.y, vx: 0, vy: 0, a: 0, s: 130 * power + 50, c: SHADES[t][0], age: 0, life: .5 });
  for (let i = 0; i < (calm ? 8 : 30 + 45 * power); i++) { const a = R(0, 6.3), v = R(80, 420) * (.6 + power * .5); parts.push({ kind: i % 4 ? 'dot' : 'icon', path, x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 500, a, spin: R(-9, 9), s: i % 4 ? R(6, 14) : R(24, 44), c: pickOf(SHADES[t]), age: 0, life: R(.4, .9) }); }
  run();
}
export function gather(t, b) { for (let i = 0; i < 12; i++) { const a = R(0, 6.3), d = R(60, 110); parts.push({ kind: 'dot', x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, vx: -Math.cos(a) * d / .4, vy: -Math.sin(a) * d / .4, a: 0, s: R(4, 8), c: pickOf(SHADES[t]), age: -R(0, .15), life: .4 }); } run(); }
export function confetti(t, w, h) { const path = new Path2D(LOOK[t][2]); for (let i = 0; i < (calm ? 12 : 44); i++) parts.push({ kind: 'icon', path, x: R(0, w), y: R(-h * .5, -20), vx: R(-40, 40), vy: R(100, 260), grav: 90, a: R(0, 6), spin: R(-5, 5), s: R(14, 30), c: pickOf(['#ffd23c', '#fff', '#171a26']), age: 0, life: R(1.4, 2.4) }); run(); }

let ac, on = true;
export const setSound = v => { on = v; };
export function wake() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { } }
function tone(type, f0, f1, dur, vol = .15, at = 0) { if (!ac || !on) return; const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); }
function noise(f0, f1, dur, vol = .3, q = 1) { if (!ac || !on) return; const t = ac.currentTime, b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(.001, t); v.gain.linearRampToValueAtTime(vol, t + dur * .3); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(v).connect(ac.destination); s.start(); }
const CAST = [[500, 1400, 1], [900, 2600, 2], [300, 900, .7], [600, 1800, 3], [2500, 6000, 4], [700, 1500, 8], [150, 400, 1], [400, 120, 2], [3000, 5000, 9], [2000, 4500, 6], [250, 1200, 3]];
export const sfx = {
  cast: t => { noise(CAST[t][0], CAST[t][1], .55, .4, CAST[t][2]); if (t === 4) tone('sawtooth', 1800, 90, .35, .1, .15); if (t === 5 || t === 9) tone('sine', 400, 1300, .5, .1); },
  hit: p => { noise(900, 90, .3, .5 + p * .2, .6); tone('sine', 170, 40, .3, .35); }, energy: () => tone('triangle', 420, 840, .16, .12), coin: () => { tone('square', 1200, 1250, .06, .05); tone('square', 1700, 1750, .15, .05, .07); },
  shutter: () => { noise(2500, 5000, .05, .25, 2); tone('square', 900, 500, .04, .05); },
  miss: () => tone('triangle', 500, 180, .3, .12), out: () => tone('sawtooth', 380, 50, .8, .13), found: () => { tone('triangle', 520, 530, .12, .15); tone('triangle', 780, 790, .22, .15, .11); }, win: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, i === 3 ? .7 : .16, .18, i * .14)),
};
