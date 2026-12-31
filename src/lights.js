// Prefer the gap beside a book, clear of the plant, globe and bust. A full
// shelf gets a small votive on the side rail, clear of the scrollable books.
export function candlePosition(items, shelf) {
  const preferred = [29, 67, 27][shelf % 3];
  let left = 2;
  let best = null;
  for (let i = 0; i <= items.length; i++) {
    const item = items[i];
    const right = item ? item.x - item.width / 2 : 98;
    if (right - left >= 10) {
      const x = Math.min(Math.max(preferred, left + 5), right - 5);
      if (best === null || Math.abs(x - preferred) < Math.abs(best - preferred))
        best = x;
    }
    if (item) left = item.x + item.width / 2;
  }
  return best;
}
