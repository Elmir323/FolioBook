// A single tone curve keeps edges crisp, without halos around lettering.
// Inspect a small, evenly spaced sample before touching any source pixels.
export function softenHighlights(pixels, digital = false) {
  let count = 0, bright = 0, clipped = 0, sum = 0;
  const step = 4 * Math.max(1, Math.floor(pixels.length / (4 * 30000)));
  for (let i = 0; i < pixels.length; i += step) {
    if (pixels[i + 3] < 128) continue;
    const y = (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) >> 8;
    sum += y;
    if (y >= 218) bright++;
    if (y >= 248) clipped++;
    count++;
  }
  if (!count) return false;
  // Broad overexposure or a smaller near-white reflection from a flash.
  // A little white text on a dark jacket is normal.
  const exposure = Math.min(1, Math.max(0,
    (sum / count - 172) / 53,
    (bright / count - 0.20) / 0.36,
    (clipped / count - 0.025) / 0.075,
  ));
  if (exposure < 0.08) return false;

  // A digital white page is often intentional. Give it only a paper tint.
  const strength = exposure * (digital ? 0.36 : 1);
  const factors = new Float32Array(256);
  for (let y = 0; y <= 255; y++) {
    const t = Math.max(0, (y - 80) / 175);
    factors[y] = strength * t * t * (3 - 2 * t);
  }
  for (let i = 0; i < pixels.length; i += 4) {
    const y = (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) >> 8;
    const f = factors[y];
    if (!f || !pixels[i + 3]) continue;
    // Pull down luminous whites, retaining colour differences and deep shadows.
    pixels[i] -= y * f * 0.104;
    pixels[i + 1] -= y * f * 0.114;
    pixels[i + 2] -= y * f * 0.130;
  }
  return true;
}

export async function prepareEbookCover(src) {
  const blob = src instanceof Blob;
  if (blob) {
    if (!src.size || src.size > 16 * 1024 * 1024) throw Error('cover size');
  } else if (typeof src !== 'string' ||
      !/^(blob:|data:image\/(png|jpe?g|webp|gif|avif);base64,)/i.test(src) ||
      src.length > 23 * 1024 * 1024) {
    throw Error('local raster cover required');
  }
  const url = blob ? URL.createObjectURL(src) : src;
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('cover decode'));
      image.src = url;
    });
    const w = image.naturalWidth, h = image.naturalHeight;
    if (!w || !h || Math.max(w, h) > 16384 || w * h > 24000000)
      throw Error('cover dimensions');
    const scale = Math.min(1, 1200 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#f5ecd8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (softenHighlights(frame.data, true)) ctx.putImageData(frame, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.93);
  } finally {
    if (blob) URL.revokeObjectURL(url);
  }
}
