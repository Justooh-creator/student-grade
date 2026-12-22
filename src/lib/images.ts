import { inkOpacity } from "./signatureInk";

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Passport photo: center-cropped to 5:6 portrait, ~150×180 JPEG (well under 50 KB). */
export async function passportPhoto(file: File): Promise<string> {
  const img = await loadImage(file);
  const W = 150, H = 180, ratio = W / H;
  let sw = img.width, sh = img.height;
  if (sw / sh > ratio) sw = sh * ratio; else sh = sw / ratio;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  c.getContext("2d")?.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H);
  return c.toDataURL("image/jpeg", 0.72);
}

/** Receipt or voucher photo: readable but small (longest side 1200px JPEG), kept on this device only. */
export async function receiptPhoto(file: File): Promise<string> {
  const img = await loadImage(file);
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.75);
}

/** Preserve original signature/stamp ink colours while removing the paper. */
export async function extractSignature(file: File): Promise<string> {
  const img = await loadImage(file);
  const scale = Math.min(1, 600 / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Could not prepare this image.");
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  const px = d.data;
  // Estimate paper brightness (shadows vary) using the 85th percentile of luminance.
  const lum = new Uint8Array(w * h);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) {
    const l = Math.round(0.299 * (px[i * 4] ?? 0) + 0.587 * (px[i * 4 + 1] ?? 0) + 0.114 * (px[i * 4 + 2] ?? 0));
    lum[i] = l; hist[l] = (hist[l] ?? 0) + 1;
  }
  let acc = 0, paper = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v] ?? 0; if (acc >= w * h * 0.85) { paper = v; break; } }
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < w * h; i++) {
    const a = inkOpacity(px[i * 4] ?? 0, px[i * 4 + 1] ?? 0, px[i * 4 + 2] ?? 0, paper);
    px[i * 4 + 3] = a;
    if (a > 80) { const x = i % w, y = (i / w) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  ctx.putImageData(d, 0, 0);
  if (maxX <= minX || maxY <= minY) return c.toDataURL("image/png");
  const pad = 8;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1; out.height = maxY - minY + 1;
  out.getContext("2d")?.drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
