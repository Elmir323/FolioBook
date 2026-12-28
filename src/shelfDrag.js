import { clamp, insert } from './placement.js';

// This layer is outside scrolling shelves. Copy the existing raster once;
// only the transform follows the pointer, without rerendering React.
function lift(p) {
  const ghost = p.el.cloneNode(true);
  ghost.tabIndex = -1;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('in-hand');
  for (const name of ['width', 'height'])
    ghost.style[name] = p.bounds[name] + 'px';
  ghost.style.setProperty('--board', p.book.color || '#693525');
  const image = ghost.querySelector('canvas');
  if (image)
    image.getContext('2d').drawImage(p.el.querySelector('canvas'), 0, 0);
  ghost.style.transform =
    'translate3d(' + (p.x - p.grabX) + 'px,' + (p.y - p.grabY) + 'px,0)';
  document.body.appendChild(ghost);
  p.ghost = ghost;
  p.el.parentNode.classList.add('held');
}
function resetPreview(p) {
  if (!p.row) return;
  p.row.classList.remove('receiving');
  for (const el of p.neighbors.values()) el.style.removeProperty('--nudge');
  p.row = null;
}
export function release(p) {
  if (!p) return;
  clearTimeout(p.timer);
  cancelAnimationFrame(p.frame);
  resetPreview(p);
  p.ghost?.remove();
  p.el.parentNode?.classList.remove('held');
}
function aim(p) {
  const { x, y } = p;
  const row = document.elementFromPoint(x, y)?.closest('[data-cozy-shelf]');
  if (row !== p.row) {
    resetPreview(p);
    if (row) {
      p.row = row;
      p.box = row.getBoundingClientRect();
      p.strip = row.querySelector('.cozy-books');
      p.marker = row.querySelector('.landing');
      p.neighbors = new Map(
        Array.from(row.querySelectorAll('.volume'), (v) => [
          v.dataset.cozyBook,
          v,
        ]),
      );
      p.rest = p.rows[Number(row.dataset.cozyShelf)].items.filter(
        (v) => v.book.id !== p.book.id,
      );
      row.classList.add('receiving');
    }
  }
  if (!row) return null;
  const anchor =
    ((x - p.grabX + p.bounds.width / 2 - p.box.left + p.strip.scrollLeft) *
      100) /
    p.box.width;
  const { items, placed } = insert(p.rest, p.item, anchor);
  return { row, items, placed, anchor };
}
function draw(p, now) {
  const dt = clamp(now - p.last, 1, 32);
  p.last = now;
  const { x, y } = p;
  const dx = x - p.prevX;
  p.prevX = x;
  let scrolling = false;
  const speed =
    clamp((y - p.bottom + 18) / 42, 0, 1) - clamp((p.top + 18 - y) / 42, 0, 1);
  if (speed && Math.abs(y - p.startY) > 27) {
    const before = window.scrollY;
    window.scrollBy({ top: speed * dt * 0.33, behavior: 'instant' });
    scrolling = window.scrollY !== before;
  }
  const plan = aim(p);
  if (plan) {
    const { box, strip } = p;
    const side = x - box.left;
    if (
      (side < 22 || side > box.width - 22) &&
      strip.scrollWidth > strip.clientWidth
    ) {
      const before = strip.scrollLeft;
      strip.scrollLeft += (side < 22 ? -1 : 1) * dt * 0.29;
      scrolling ||= strip.scrollLeft !== before;
    }
    const unit = box.width / 100;
    const center = plan.placed.x * unit - strip.scrollLeft;
    p.marker.style.transform =
      'translate3d(' + (center - p.bounds.width / 2) + 'px,0,0)';
    p.marker.style.width = p.bounds.width + 'px';
    for (const next of plan.items) {
      const el = p.neighbors.get(next.book.id);
      if (!el || next.book.id === p.book.id) continue;
      el.style.setProperty(
        '--nudge',
        ((next.x - Number(el.dataset.x)) * unit).toFixed(2) + 'px',
      );
    }
  }
  const tilt = p.reduced ? 0 : clamp(dx * 0.24, -5, 5);
  p.ghost.style.transform =
    'translate3d(' +
    (x - p.grabX) +
    'px,' +
    (y - p.grabY - (p.reduced ? 0 : 5)) +
    'px,0) rotate(' +
    tilt +
    'deg)';
  const u = clamp((x - p.left) / p.width, 0, 1);
  p.ghost.style.setProperty('--shine', 91 - u * 82 + '%');
  p.ghost.style.setProperty('--offset', (u - 0.5) * 26 + 'px');
  p.frame = 0;
  if (scrolling || tilt) follow(p);
}
export function follow(p) {
  if (!p.ghost) {
    const bounds = p.el.closest('.cozy-row').getBoundingClientRect();
    p.width = bounds.width;
    p.left = bounds.left;
    p.top = document.querySelector('.cozy-head').getBoundingClientRect().bottom;
    p.bottom = document.querySelector('nav').getBoundingClientRect().top;
    p.last = performance.now();
    p.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    p.prevX = p.x;
    lift(p);
  }
  if (!p.frame) p.frame = requestAnimationFrame((now) => draw(p, now));
}
export function finish(p, favorites, onMove) {
  const plan = aim(p);
  if (!plan) return;
  const index = Number(plan.row.dataset.cozyShelf);
  const start = p.ghost.getBoundingClientRect();
  const id = p.book.id;
  // Do not run a CSS transition back to zero on top of the new positions.
  // Continue from the actual on-screen positions, even mid-transition.
  const positions = new Map([[id, start]]);
  for (const [key, node] of p.neighbors)
    if (key !== id) positions.set(key, node.getBoundingClientRect());
  for (const node of p.neighbors.values()) node.style.transition = 'none';
  onMove(id, favorites ? p.book.shelf : index, plan.anchor);
  const neighbors = p.neighbors;
  requestAnimationFrame(() => {
    const nodes = Array.from(plan.row.querySelectorAll('.volume'));
    const boxes = nodes.map((el) => el.getBoundingClientRect());
    for (const node of neighbors.values())
      node.style.removeProperty('transition');
    if (p.reduced) return;
    nodes.forEach((el, i) => {
      const before = positions.get(el.dataset.cozyBook);
      if (!before) return;
      const dx = before.left - boxes[i].left,
        dy = before.top - boxes[i].top;
      if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
      el.animate?.(
        [
          { transform: 'translate3d(' + dx + 'px,' + dy + 'px,0)' },
          { transform: 'translate3d(0,0,0)' },
        ],
        { duration: 175, easing: 'cubic-bezier(.2,.75,.2,1)' },
      );
    });
  });
}
