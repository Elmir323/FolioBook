import EAN13Reader from '@zxing/library/esm/core/oned/EAN13Reader.js';
import BitArray from '@zxing/library/esm/core/common/BitArray.js';

// Only examine a temporary photo. Never store the photo with the book.
export async function barcode(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width: w, height: h } = ctx.canvas;
  const reader = new EAN13Reader();
  const gray = new Uint8Array(w);
  for (let y = h - 2; y > 0; y -= Math.max(3, Math.floor(h / 130))) {
    const pixels = ctx.getImageData(0, y, w, 1).data;
    for (let x = 0; x < w; x++)
      gray[x] = (pixels[x * 4] + pixels[x * 4 + 1] * 2 + pixels[x * 4 + 2]) / 4;
    const dark = Math.min(...gray),
      light = Math.max(...gray);
    if (light - dark < 52) continue;
    const row = new BitArray(w);
    for (let x = 0; x < w; x++) if (gray[x] < (light + dark) / 2) row.set(x);
    try {
      const code = reader.decodeRow(y, row, new Map()).getText();
      if (/^97[89]\d{10}$/.test(code)) return code;
    } catch {
      /* No complete EAN on this row. */
    }
  }
  return '';
}

