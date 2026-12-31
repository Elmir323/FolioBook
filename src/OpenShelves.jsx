import React, { useRef, useState, useEffect } from 'react';
import Binding from './Binding.jsx';
import { arrange, clamp } from './placement.js';
import { release, follow, finish } from './shelfDrag.js';
import { Rim } from './Seasons.jsx';
import { candlePosition } from './lights.js';
import './lamps.css';

// Android WebView 101 does not understand container-query units. Measure once
// per shelf container, not per book, and track orientation changes.
const units = value => 'calc(var(--shelf-unit) * ' + value + ')';
function Candle({ items, shelf }) {
  const x = candlePosition(items, shelf);
  const size = x === null ? 'votive' : shelf % 2 === 0 ? 'short' : '';
  return <span
    className={'candle ' + size}
    style={{ '--wick': (x ?? 1.2) + '%' }}
    aria-hidden="true"
  />;
}

export default function OpenShelves({
  favoritesOnly,
  season,
  realistic,
  books,
  shelves,
  featured,
  editing,
  onOpen,
  onTurn,
  onView,
  onMove,
  onFeature,
  onAdd,
  onNewShelf,
}) {
  const shelfContainer = useRef(null);
  React.useLayoutEffect(() => {
    if (CSS.supports('width', '1cqw')) return;
    const el = shelfContainer.current;
    const measure = () => el.style.setProperty('--shelf-unit', (el.clientWidth / 100) + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [menu, setMenu] = useState(null);

  const pointer = useRef(null),
    suppress = useRef(false),
    dialog = useRef(null);
  function clear() {
    release(pointer.current);
    pointer.current = null;
  }
  useEffect(() => {
    window.addEventListener('blur', clear);
    window.addEventListener('resize', clear);
    return () => {
      clear();
      window.removeEventListener('blur', clear);
      window.removeEventListener('resize', clear);
    };
  }, [favoritesOnly]);
  useEffect(() => {
    if (!menu) return;
    const d = dialog.current;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, [menu]);
  function begin(e, item) {
    const { book: b, front } = item;
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    clear();
    const bounds = e.currentTarget.parentNode.getBoundingClientRect();
    const p = (pointer.current = {
      book: b,
      item,
      rows,
      bounds,
      grabX: e.clientX - bounds.left,
      grabY: e.clientY - bounds.top,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      el: e.currentTarget,
      pid: e.pointerId,
    });
    p.el.setPointerCapture(p.pid);
    p.timer = setTimeout(() => {
      suppress.current = true;
      p.held = true;
      navigator.vibrate?.(18);
      setMenu({ b, front });
    }, 480);
  }
  function move(e) {
    const p = pointer.current;
    if (!p || p.held || p.pid !== e.pointerId) return;
    if (!p.active) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
      clearTimeout(p.timer);
      suppress.current = true;
      p.active = true;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    follow(p);
  }
  function end(e, cancel = false) {
    const p = pointer.current;
    if (!p || p.pid !== e.pointerId) return;
    if (p.active && !cancel) {
      p.x = e.clientX;
      p.y = e.clientY;
      finish(p, favoritesOnly, onMove);
    }
    clear();
  }
  function item(entry) {
    const { book: b, front, width, height, x } = entry;
    const distance = clamp((x - 50) / 50, -1, 1);
    const starred = featured.includes(b.id);
    return (
      <div
        key={b.id}
        className="volume"
        data-cozy-book={b.id}
        data-x={x}
        style={{
          '--height': units(height),
          '--width': units(width),
          '--center': units(x),
          '--board': b.color || '#693525',
          '--offset': units(distance * 2.9),
          '--skew': -distance * 10 + 'deg',
          '--shine': 50 - distance * 42 + '%',
          '--light': 1.075 - 0.29 * distance ** 2,
          '--depth': units(front ? Math.min(1.2, 0.23 * (+b.d || 3)) : 0.25),
        }}
      >
        <button
          className={'cozy-book ' + (front ? 'face-out' : 'spine')}
          onPointerDown={(e) => begin(e, entry)}
          onPointerMove={move}
          onPointerUp={(e) => end(e)}
          onPointerCancel={(e) => end(e, true)}
          onLostPointerCapture={(e) => end(e, true)}
          onContextMenu={(e) => {
            e.preventDefault();
            if (e.pointerType !== 'touch' && !pointer.current)
              setMenu({ b, front });
          }}
          onKeyDown={(e) => {
            if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
              e.preventDefault();
              setMenu({ b, front });
            }
          }}
          aria-haspopup="dialog"
          onClick={() => {
            if (!suppress.current) onOpen(b);
            suppress.current = false;
          }}
          data-finish={b.material || 'leather'}
          aria-label={b.title}
        >
          <span className="gilding" aria-hidden="true" />
          {b.status === 'Читаю' && <span className="silk" aria-hidden="true" />}
          <Binding book={b} side={front ? 'front' : 'spine'} />
        </button>
        {editing && (
          <button
            className="cozy-star"
            aria-label={'Избранное — ' + b.title}
            aria-pressed={starred}
            onClick={() => onFeature(b.id, !starred)}
          >
            {starred ? '★' : '☆'}
          </button>
        )}
      </div>
    );
  }
  const groups = favoritesOnly
    ? [books.filter((b) => featured.includes(b.id))]
    : Array.from({ length: shelves }, () => []);
  if (!favoritesOnly) for (const b of books) groups[b.shelf]?.push(b);
  const rows = groups.map((list, i) =>
    arrange(list, i, featured, favoritesOnly),
  );
  return (
    <div ref={shelfContainer} className={'cozy-shelves ' + (editing ? 'editing' : '')}>
      {rows.map(({ items, total }, s) => (
        <section
          key={s}
          id={'cozy-shelf-' + s}
          data-cozy-shelf={s}
          aria-label={favoritesOnly ? 'Избранное' : 'Полка ' + (s + 1)}
          className={'cozy-row bay-' + (s % 3) + (items.length ? ' occupied' : '')}
        >
          <div className="lamplight" aria-hidden="true" />
          <div className="cozy-books">
            <div className="rack" style={{ width: units(total) }}>
              {items.map(item)}
            </div>
            {!items.length &&
              (favoritesOnly ? (
                <div className="cozy-empty">
                  Нажмите ☆ в режиме редактирования полок, чтобы выбрать книги.
                </div>
              ) : (
                <button className="cozy-empty" onClick={() => onAdd(s)}>
                  ＋ Добавить книгу
                </button>
              ))}
          </div>
          {realistic && <Candle items={items} shelf={s} />}
          <div className="landing" aria-hidden="true" />
          <Rim season={season} shelf={s} />
          {total > 100.01 && (
            <div className="browse">
              {[-1, 1].map((dir) => (
                <button
                  key={dir}
                  aria-label={
                    dir < 0 ? 'Прокрутить влево' : 'Прокрутить вправо'
                  }
                  onClick={(e) => {
                    const strip = e.currentTarget
                      .closest('section')
                      .querySelector('.cozy-books');
                    strip.scrollBy({
                      left: dir * strip.clientWidth * 0.62,
                      behavior: matchMedia('(prefers-reduced-motion: reduce)')
                        .matches
                        ? 'instant'
                        : 'smooth',
                    });
                  }}
                >
                  {dir < 0 ? '‹' : '›'}
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
      {!favoritesOnly && (
        <button className="cozy-new" onClick={onNewShelf}>
          ＋ Создать полку
        </button>
      )}
      {menu && (
        <dialog
          ref={dialog}
          className="actions"
          onCancel={() => setMenu(null)}
          aria-label="Действия с книгой"
          onPointerDownCapture={() => {
            suppress.current = false;
          }}
          onClickCapture={(e) => {
            if (suppress.current && e.detail) {
              e.stopPropagation();
              e.preventDefault();
              suppress.current = false;
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenu(null);
          }}
        >
          <div>
            <div className="action-title">
              <div className="mini">
                <Binding book={menu.b} />
              </div>
              <div>
                <strong>{menu.b.title}</strong>
                <small>{menu.b.author}</small>
              </div>
            </div>
            <button
              onClick={() => {
                onTurn(menu.b, !menu.front);
                setMenu(null);
              }}
            >
              {menu.front ? 'Повернуть корешком' : 'Повернуть обложкой'}
            </button>
            <button
              onClick={() => {
                setMenu(null);
                onView(menu.b);
              }}
            >
              {realistic ? 'Поднести к свету · 3D' : 'Вращать в 3D'}
            </button>
            <button
              onClick={() => {
                onFeature(menu.b.id, !featured.includes(menu.b.id));
                setMenu(null);
              }}
            >
              {featured.includes(menu.b.id)
                ? 'Убрать из избранного'
                : 'Добавить в избранное'}
            </button>
            <label>
              Переместить на полку
              <select
                value={menu.b.shelf}
                onChange={(e) => {
                  onMove(menu.b.id, +e.target.value);
                  setMenu(null);
                }}
              >
                {Array.from({ length: shelves }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                setMenu(null);
                onOpen(menu.b);
              }}
            >
              Открыть карточку
            </button>
            <button className="dismiss" onClick={() => setMenu(null)}>
              Закрыть
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
