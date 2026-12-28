import EAN13Reader from '@zxing/library/esm/core/oned/EAN13Reader.js';
import BitArray from '@zxing/library/esm/core/common/BitArray.js';

async function raster(src, width, height) {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = src;
  await im.decode();
  const c = document.createElement('canvas');
  c.width = width || Math.min(1000, im.naturalWidth);
  c.height =
    height || Math.round((c.width * im.naturalHeight) / im.naturalWidth);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0, c.width, c.height);
  return ctx;
}

// Sample the rectified back cover locally, including codes near the bottom edge.
export async function barcode(src) {
  const ctx = await raster(src);
  const { width: w, height: h } = ctx.canvas;
  const reader = new EAN13Reader();
  for (let y = h - 2; y > 0; y -= Math.max(3, Math.floor(h / 130))) {
    const pixels = ctx.getImageData(0, y, w, 1).data;
    const gray = new Uint8Array(w);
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

export async function analyze(src) {
  const ctx = await raster(src, 128, 192);
  const pixels = ctx.getImageData(0, 0, 128, 192).data;
  let sum = 0,
    sharp = 0;
  for (let i = 4; i < pixels.length - 512; i += 4) {
    const v = pixels[i + 1];
    sum += v;
    sharp += Math.abs(2 * v - pixels[i - 3] - pixels[i + 513]);
  }
  const count = pixels.length / 4;
  const issue =
    sum / count < 45
      ? 'Фото слишком тёмное'
      : sum / count > 238
        ? 'Возможна засветка'
        : sharp / count < 6
          ? 'Возможно, фото размыто'
          : '';
  const tiny = await raster(src, 8, 12);
  const grid = tiny.getImageData(0, 0, 8, 12).data;
  const rgb = [0, 1, 2].map((ch) => {
    let n = 0;
    for (let i = ch; i < grid.length; i += 4) n += grid[i];
    return n / 96;
  });
  const color =
    '#' +
    rgb
      .map((v) =>
        Math.round(24 + v * 0.4)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  return { grid, issue, color };
}
function distance(a, b) {
  if (!a || !b) return Infinity;
  let delta = 0;
  for (let i = 0; i < a.length; i += 4)
    for (let c = 0; c < 3; c++) delta += Math.abs(a[i + c] - b[i + c]);
  return delta;
}
async function fetchItem(url, signal) {
  const r = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!r.ok) throw Error('catalog');
  return r;
}
async function candidate(url, signal, grid) {
  const response = await fetchItem(url, signal);
  const blob = await response.blob();
  if (blob.size > 6e6 || !/^image\/(png|jpeg|webp)/i.test(blob.type))
    throw Error('format');
  const src = URL.createObjectURL(blob);
  try {
    const ctx = await raster(src);
    if (ctx.canvas.width < 75 || ctx.canvas.height < 95)
      throw Error('thumbnail');
    const data = ctx.canvas.toDataURL('image/jpeg', 0.92);
    const sample = await analyze(data);
    return { data, score: distance(grid, sample.grid) };
  } finally {
    URL.revokeObjectURL(src);
  }
}
export async function lookup(term, grid, signal, publish) {
  const clean = term.replace(/[\s-]/g, '');
  const isbn = /^(?:97[89]\d{10}|\d{9}[\dX])$/i.test(clean) ? clean : '';
  const jobs = [],
    found = [],
    seen = new Set();
  function enqueue(x) {
    if (signal.aborted || seen.has(x.url) || seen.size >= 8) return;
    seen.add(x.url);
    jobs.push(
      candidate(x.url, signal, grid)
        .then((photo) => {
          if (signal.aborted) return;
          found.push({ ...x, ...photo });
          publish([...found].sort((a, b) => a.score - b.score));
        })
        .catch(() => {}),
    );
  }
  const ol = (id) =>
    'https://covers.openlibrary.org/b/' + id + '-L.jpg?default=false';
  if (isbn) enqueue({ title: 'ISBN ' + isbn, isbn, url: ol('isbn/' + isbn) });
  const endpoint =
    'https://www.googleapis.com/books/v1/volumes?q=' +
    encodeURIComponent(isbn ? 'isbn:' + isbn : term) +
    '&maxResults=6';
  const searches = [
    fetchItem(endpoint, signal)
      .then((r) => r.json())
      .then((j) => {
        for (const { volumeInfo: v } of j.items || []) {
          const url = v.imageLinks?.thumbnail?.replace('http:', 'https:');
          if (!url?.startsWith('https://books.google.')) continue;
          const ids = v.industryIdentifiers || [];
          if (isbn && !ids.some((x) => x.identifier === isbn)) continue;
          enqueue({
            url,
            title: v.title,
            author: v.authors?.join(', '),
            isbn: isbn || ids.find((x) => x.type === 'ISBN_13')?.identifier,
          });
        }
      }),
  ];
  if (!isbn)
    searches.push(
      fetchItem(
        'https://openlibrary.org/search.json?limit=5&fields=title,cover_i,author_name&q=' +
          encodeURIComponent(term),
        signal,
      )
        .then((r) => r.json())
        .then((j) => {
          for (const v of j.docs || [])
            if (v.cover_i)
              enqueue({
                url: ol('id/' + v.cover_i),
                title: v.title,
                author: v.author_name?.join(', '),
              });
        }),
    );
  await Promise.allSettled(searches);
  await Promise.all(jobs);
  return found.length;
}
