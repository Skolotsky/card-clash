// Zero shutter lag: keeps the last moments of the camera, so a photo can come from just BEFORE the press.
// Pressing the button shakes the phone; the frames before it are steadier.
const KEEP = 10, EVERY = 80, MAX = 1280; // ten frames, 80 ms apart: about the last 0.8 s

/** draw(canvas, max) paints the current camera picture into the canvas */
export function burst(video, draw) {
  const ring = []; let on = true, held = false, last = -1e9;
  const next = f => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(f) : requestAnimationFrame(f);
  const tick = () => {
    if (!on) return; const t = performance.now();
    if (!held && t - last >= EVERY - 8 && video.videoWidth) {
      last = t; const s = ring.length < KEEP ? { c: document.createElement('canvas') } : ring.shift(); // reuse the oldest canvas
      draw(s.c, MAX); s.t = performance.now(); ring.push(s);
    }
    next(tick);
  };
  next(tick);
  return {
    hold() { held = true; },
    resume() { held = false; ring.length = 0; },
    stop() { on = false; ring.forEach(s => s.c.width = s.c.height = 0); ring.length = 0; },
    /** frames taken before the moment `t`, best first: sharp, and rather fresh than old (the child was still lining the card up) */
    before(t) { return ring.filter(s => s.t <= t).map(s => ({ c: s.c, t: s.t, sharp: sharpness(s.c) * (1 - Math.min(.6, (t - s.t) / 1500)) })).sort((a, b) => b.sharp - a.sharp); },
  };
}

const probe = document.createElement('canvas'); probe.width = 360; probe.height = 504; let px = null;
/** Edge energy inside the card frame. Blur from shaking or focusing lowers it. Only compare frames of one scene. */
export function sharpness(c) {
  px ||= probe.getContext('2d', { willReadFrequently: true }); const W = probe.width, H = probe.height, h = c.height / 1.3, w = h * 5 / 7;
  px.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, W, H);
  const d = px.getImageData(0, 0, W, H).data, g = new Float32Array(W * H); let sum = 0, light = 0;
  for (let i = 0; i < g.length; i++) light += g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = i + W - 2; i < e; i++) { const a = g[i + 1] - g[i - 1], b = g[i + W] - g[i - W]; sum += a * a + b * b; }
  light /= g.length; return sum / g.length / (light * light + 100); // a brighter frame is not a sharper one
}
