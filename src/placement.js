// Shelf coordinates and book sizes are measured in hundredths of the visible shelf width.
// One unit stays proportional through orientation changes and resizing.
const edge = 2.45,
  gap = 0.68;
export function clamp(n, a, b) {
  return Math.max(a, Math.min(n, b));
}
export function isFaceOut(b, featured, count) {
  return b.faceOut ?? (featured.includes(b.id) || !!b.front || count <= 2);
}
// Preserve the original top-shelf book scale. The three wooden bays have
// different heights, so using a percentage of each bay made the same book
// shrink or grow when moved. This reference also fits the shortest bay.
const bookHeightScale = (548 / 1024) * (1 - 0.063);
function measure(book, front) {
  return {
    book,
    front,
    height: clamp((+book.h || 21) * 3.45, 43, 82) * bookHeightScale,
    width: front
      ? clamp((+book.w || 14) * 1.73, 16, 30)
      : clamp((+book.d || 3) * 2.42, 6.8, 12),
  };
}
function span(items) {
  return Math.max(
    100,
    edge * 2 + items.reduce((w, item) => w + item.width + gap, 0) - gap,
  );
}
function left(item) {
  return item.x - item.width / 2;
}
function right(item) {
  return item.x + item.width / 2;
}

// Project outwards from the held book. Try each possible insertion gap;
// prioritize the requested centre and displace only neighbours in its way.
export function insert(items, held, requested) {
  const total = span([...items, held]);
  let low = edge + held.width / 2;
  let high =
    total -
    edge -
    held.width / 2 -
    items.reduce((n, v) => n + v.width + gap, 0);
  let index = 0,
    score = Infinity,
    x;
  for (let i = 0; i <= items.length; i++) {
    const candidate = clamp(requested, low, high);
    const wrongSide = Math.max(
      0,
      (items[i - 1]?.x ?? 0) - requested,
      requested - (items[i]?.x ?? total),
    );
    const cost = Math.abs(candidate - requested) + wrongSide;
    if (cost < score) {
      score = cost;
      index = i;
      x = candidate;
    }
    if (i < items.length) {
      const step = items[i].width + gap;
      low += step;
      high += step;
    }
  }
  const out = items.map((v) => ({ ...v }));
  out.splice(index, 0, { ...held, x });
  for (let i = index - 1; i >= 0; i--) {
    out[i].x = Math.min(out[i].x, left(out[i + 1]) - gap - out[i].width / 2);
  }
  for (let i = index + 1; i < out.length; i++) {
    out[i].x = Math.max(out[i].x, right(out[i - 1]) + gap + out[i].width / 2);
  }
  return { items: out, placed: out[index], total };
}

export function arrange(list, shelf, featured, favorites = false) {
  const measured = list.map((book) =>
    measure(
      book,
      favorites
        ? book.faceOut !== false
        : isFaceOut(book, featured, list.length),
    ),
  );
  const total = span(measured);
  const field = favorites ? 'favoriteX' : 'shelfX';
  const used = measured.reduce((w, item) => w + item.width + gap, 0) - gap;
  // Bias the initial group away from the decor only for unplaced books.
  let start = clamp(
    [61, 39, 59][shelf % 3] - used / 2,
    edge,
    total - used - edge,
  );
  let items = measured
    .map((v) => {
      const x = v.book[field];
      const position = Number.isFinite(x) ? x : start + v.width / 2;
      start += v.width + gap;
      return { ...v, x: position };
    })
    .sort((a, b) => a.x - b.x);
  let next = edge;
  for (const v of items) {
    v.x = Math.max(v.x, next + v.width / 2);
    next = right(v) + gap;
  }
  next = total - edge;
  for (let i = items.length - 1; i >= 0; i--) {
    const v = items[i];
    v.x = Math.min(v.x, next - v.width / 2);
    next = left(v) - gap;
  }
  return { items, total };
}

// Commit both rows at once so removing a book never recentres its neighbours.
export function place(
  books,
  featured,
  id,
  dest,
  requested,
  { favorites = false, turn, step } = {},
) {
  const book = books.find((b) => b.id === id);
  if (!book) return books;
  const peers = (s) =>
    books.filter(
      (b) =>
        b.cabinet === book.cabinet &&
        (favorites ? featured.includes(b.id) : b.shelf === s),
    );
  const source = arrange(
    peers(book.shelf),
    favorites ? 0 : book.shelf,
    featured,
    favorites,
  );
  const from = source.items.findIndex((v) => v.book.id === id);
  const item = source.items[from];
  if (!item) return books;
  const other = !favorites && dest !== book.shelf;
  const target = other ? arrange(peers(dest), dest, featured) : source;
  const rest = target.items.filter((v) => v.book.id !== id);
  const held = turn === undefined ? item : measure(book, turn);
  let anchor = requested ?? item.x;
  if (step) {
    const neighbor = source.items[from + step];
    anchor = neighbor
      ? neighbor.x + step * (neighbor.width / 2 + held.width / 2 + gap)
      : anchor + step * 5;
  }
  const result = insert(rest, held, anchor);
  const changed = new Map();
  function remember(v, shelf) {
    const b = v.book;
    changed.set(
      b.id,
      favorites
        ? {
            ...b,
            favoriteX: v.x,
            ...(b.id === id && turn !== undefined ? { faceOut: turn } : {}),
          }
        : { ...b, shelf, shelfX: v.x, faceOut: v.front },
    );
  }
  if (other)
    for (const v of source.items) if (v.book.id !== id) remember(v, book.shelf);
  for (const v of result.items) remember(v, dest);
  return books.map((b) => changed.get(b.id) ?? b);
}
