/** Remove neutral paper/shadows without recolouring the original ink. */
export function inkOpacity(r: number, g: number, b: number, paper: number): number {
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  const dark = paper * 0.62;
  const soft = paper * 0.8;
  const neutral = Math.max(0, Math.min(1, (soft - luminance) / Math.max(1, soft - dark)));
  const coloured = chroma > 25 ? Math.min(1, (chroma - 25) / 55) : 0;
  return Math.round(255 * Math.max(neutral, coloured));
}

export type InkBox = { minX: number; minY: number; maxX: number; maxY: number };

const percentile = (hist: Uint32Array, total: number, p: number): number => {
  let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v] ?? 0; if (acc >= total * p) return v; }
  return 255;
};

/**
 * Turn a photographed signature or stamp (RGBA, edited in place) into ink on a fully transparent
 * background and return the tight box around the strokes, or null when no ink was found.
 * Paper is estimated locally per colour channel so cast shadows and off-white tints are flattened
 * before ink is measured; faint pen lines are strengthened and un-mixed from the paper colour.
 */
export function cleanInk(px: Uint8ClampedArray, w: number, h: number): InkBox | null {
  const n = w * h;
  if (n === 0) return null;
  // 1. Local paper colour: bright percentile of each coarse cell, floored so dark table edges stay dark.
  const cell = Math.max(12, Math.round(Math.max(w, h) / 14));
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  const grid = new Float32Array(gw * gh * 3);
  const global = [255, 255, 255];
  for (let ch = 0; ch < 3; ch++) {
    const all = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = px[i * 4 + ch] ?? 0; all[v] = (all[v] ?? 0) + 1; }
    const g = Math.max(40, percentile(all, n, 0.85));
    global[ch] = g;
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const hist = new Uint32Array(256);
      let count = 0;
      const y1 = Math.min(h, (gy + 1) * cell), x1 = Math.min(w, (gx + 1) * cell);
      for (let y = gy * cell; y < y1; y++) for (let x = gx * cell; x < x1; x++) {
        const v = px[(y * w + x) * 4 + ch] ?? 0; hist[v] = (hist[v] ?? 0) + 1; count++;
      }
      grid[(gy * gw + gx) * 3 + ch] = Math.max(g * 0.5, percentile(hist, count, 0.9));
    }
  }
  const paperAt = (x: number, y: number, ch: number): number => {
    const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / cell - 0.5)), fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / cell - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const at = (gx: number, gy: number) => grid[(gy * gw + gx) * 3 + ch] ?? global[ch] ?? 255;
    return (at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty) + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty;
  };
  // 2. Flatten the paper to white, then measure ink and strengthen thin strokes.
  const alpha = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const r = Math.min(255, ((px[o] ?? 0) * 255) / paperAt(x, y, 0));
    const g = Math.min(255, ((px[o + 1] ?? 0) * 255) / paperAt(x, y, 1));
    const b = Math.min(255, ((px[o + 2] ?? 0) * 255) / paperAt(x, y, 2));
    const raw = inkOpacity(r, g, b, 255) / 255;
    const a = raw <= 0.04 ? 0 : Math.min(1, Math.pow(raw, 0.55) * 1.15);
    alpha[i] = Math.round(a * 255);
    if (a > 0) {
      // Un-mix the white paper from semi-transparent edges so the ink keeps its own rich colour.
      const k = Math.max(a, 0.35);
      px[o] = Math.max(0, Math.min(255, 255 - (255 - r) / k));
      px[o + 1] = Math.max(0, Math.min(255, 255 - (255 - g) / k));
      px[o + 2] = Math.max(0, Math.min(255, 255 - (255 - b) / k));
    }
  }
  // 3. Group ink into connected marks; drop specks and, when real strokes exist, marks cut by the photo edge.
  const label = new Int32Array(n);
  const stack = new Int32Array(n);
  const marks: { area: number; edge: boolean }[] = [];
  for (let s = 0; s < n; s++) {
    if ((alpha[s] ?? 0) <= 60 || label[s] !== 0) continue;
    const id = marks.length + 1;
    let top = 0, area = 0, edge = false;
    stack[top++] = s; label[s] = id;
    while (top > 0) {
      const p = stack[--top] ?? 0;
      const x = p % w, y = (p / w) | 0;
      area++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (label[q] === 0 && (alpha[q] ?? 0) > 60) { label[q] = id; stack[top++] = q; }
      }
    }
    marks.push({ area, edge });
  }
  const speck = Math.max(4, Math.round(n / 60000));
  const inner = marks.reduce((sum, m) => sum + (!m.edge && m.area >= speck ? m.area : 0), 0);
  const dropEdges = inner >= Math.max(150, n * 0.0005);
  const keep = marks.map((m) => m.area >= speck && !(dropEdges && m.edge));
  // Soft anti-aliased pixels survive only beside a kept mark.
  const box: InkBox = { minX: w, minY: h, maxX: -1, maxY: -1 };
  const near = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const id = label[i] ?? 0;
    if (id === 0 || !keep[id - 1]) continue;
    const x = i % w, y = (i / w) | 0;
    if (x < box.minX) box.minX = x; if (x > box.maxX) box.maxX = x;
    if (y < box.minY) box.minY = y; if (y > box.maxY) box.maxY = y;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) near[ny * w + nx] = 1;
    }
  }
  for (let i = 0; i < n; i++) px[i * 4 + 3] = near[i] ? (alpha[i] ?? 0) : 0;
  return box.maxX < box.minX || box.maxY < box.minY ? null : box;
}
