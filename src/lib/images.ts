import { cleanInk } from "./signatureInk";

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

/** Signature or stamp photo → ink only on a transparent background, cropped tightly around the strokes. */
export async function extractSignature(file: File): Promise<string> {
  const img = await loadImage(file);
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Could not prepare this image.");
  // Photos with their own transparency are flattened onto white paper first.
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  const box = cleanInk(d.data, w, h);
  ctx.putImageData(d, 0, 0);
  if (!box) return c.toDataURL("image/png");
  const pad = 10;
  const x0 = Math.max(0, box.minX - pad), y0 = Math.max(0, box.minY - pad);
  const cw = Math.min(w - 1, box.maxX + pad) - x0 + 1, ch = Math.min(h - 1, box.maxY + pad) - y0 + 1;
  // Keep the saved image small: it lives in this device's storage.
  const fit = Math.min(1, 600 / Math.max(cw, ch));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(cw * fit)); out.height = Math.max(1, Math.round(ch * fit));
  const octx = out.getContext("2d");
  if (octx) { octx.imageSmoothingQuality = "high"; octx.drawImage(c, x0, y0, cw, ch, 0, 0, out.width, out.height); }
  return out.toDataURL("image/png");
}
